"""Entirely fictional fixtures for the local-only course builder."""
import csv
import json
import tempfile
import unittest
from compression import zstd
from datetime import datetime, timedelta
from pathlib import Path

if __package__:
    from . import prepare_grid as grid
else:
    import prepare_grid as grid


def write_index(path, rows):
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def pilot(name, team, x, y):
    position = {"x": x, "y": y}
    return {"id": name, "state": {"teamId": team, "game": {"position": position}}}


def fictional_series(number, delay):
    """Two imaginary squads play a single round on a rectangular map."""
    series = f"dream-{number}"
    game = f"scenario-{number}"
    file = f"val/{number}.zst"
    moment = datetime.fromisoformat("2098-04-02T03:04:05+00:00")
    meta = dict(title="val", series_id=series, session=1, session_valid=True,
                game_id=game, game_number=1, finished=True, started_at=moment.isoformat(),
                map=f"Garden {number}", winner_team_id="cyan",
                team1_id="rose", team1_name="Snow <Wolves>", team1_score=0,
                team2_id="cyan", team2_name="Tin Owls", team2_score=1)
    bounds = {"min": {"x": 0, "y": 0}, "max": {"x": 100, "y": 200}}
    segment = {"sequenceNumber": 1, "teams": [{"id": "cyan", "won": True}]}
    state = {"id": game, "map": {"bounds": bounds}, "segments": [segment]}
    shooter = pilot("red-drone", "rose", 50, 90)
    ally = pilot("blue-drone", "cyan", 50, 50)
    reply = pilot("green-drone", "cyan", 30, 60)
    feed = []

    def event(offset, kind, **fields):
        data = dict(type=kind, includesFullState=True, seriesState={"games": [state]}, **fields)
        stamp = moment + timedelta(milliseconds=offset)
        feed.append(dict(seriesId=series, occurredAt=stamp.isoformat(), events=[data]))

    event(0, "grid-started-feed")
    event(1, "game-started-round")
    event(200, "player-killed-player", actor=shooter, target=ally)
    event(200 + delay, "player-killed-player", actor=reply, target=shooter)
    event(2000, "team-won-round", actor={"id": "cyan"})
    event(2100, "game-ended-round")
    return dict(series_id=series, file=file), meta, feed


class PrepareGridTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "fiction"
        self.output = Path(tmp.name) / "private" / "course.js"
        for folder in (".git", "meta", "val"):
            (self.root / folder).mkdir(parents=True)
        (self.root / ".git/HEAD").write_text("a" * 40 + "\n")

    def install(self, delay_list, modify=None):
        files, meta = [], []
        for n, delay in enumerate(delay_list):
            entry, row, feed = fictional_series(n, delay)
            if modify and not n:
                modify(row, feed)
            files.append(entry)
            meta.append(row)
            with zstd.open(self.root / entry["file"], "wt", encoding="utf-8") as stream:
                for message in feed:
                    stream.write(json.dumps(message) + "\n")
        write_index(self.root / "val/series.csv", files)
        write_index(self.root / "meta/games.csv", meta)

    def test_round_trip(self):
        windows = list(grid.EDGES[:-1])
        windows[-1] = 500
        self.install(windows)
        grid.prepare(self.root, self.output)
        script = self.output.read_text()
        self.assertTrue(script.startswith("const twLocalData="))
        self.assertTrue(script.endswith(";\n"))
        for token in ("dream-", "scenario-", "-drone", "<"):
            self.assertNotIn(token, script)
        result = json.loads(script.removeprefix("const twLocalData=")[:-2])
        self.assertEqual(result["mode"], "grid")
        self.assertEqual(result["seed"], 286)
        self.assertEqual(result["rev"], "a" * 40)
        self.assertEqual([len(result[k]) for k in ("games", "events", "source")], [10] * 3)
        for index, ms in enumerate(windows):
            self.assertEqual(result["games"][index], [
                index, "02.04.2098", "Snow <Wolves>", "Tin Owls", f"Garden {index}", 1])
            self.assertEqual(result["events"][index], [ms, -1.570796, 0.2, index, 1])
            src = result["source"][index]
            self.assertEqual(src["attacker"], "Snow <Wolves>")
            self.assertEqual(src["defender"], "Tin Owls")
            self.assertTrue(src["start"].endswith("Z") and src["finish"].endswith("Z"))
            self.assertEqual(grid.utc(src["finish"]) - grid.utc(src["start"]),
                             timedelta(milliseconds=ms))

    def test_seed_reproducibility(self):
        self.install(grid.EDGES[:-1] * 3)
        grid.prepare(self.root, self.output, 0)
        original = self.output.read_bytes()
        grid.prepare(self.root, self.output, 0)
        self.assertEqual(self.output.read_bytes(), original)
        grid.prepare(self.root, self.output, 900)
        self.assertNotEqual(self.output.read_bytes(), original)

    def test_invalid_series_must_not_fill_a_band(self):
        def incorrect_target(_, feed):
            feed[3]["events"][0]["target"] = pilot("other-drone", "rose", 80, 90)

        def correction(_, feed):
            feed[4]["events"].append(dict(feed[4]["events"][0], type="team-!won-round"))

        def backwards(_, feed):
            feed[4]["occurredAt"] = feed[0]["occurredAt"]

        def missing_end(_, feed):
            feed.pop()

        for change in (incorrect_target, correction, backwards, missing_end,
                       lambda m, _: m.update(session_valid=False),
                       lambda m, _: m.update(finished=False),
                       lambda m, _: m.update(team2_score=2)):
            with self.subTest(change=change):
                self.install(grid.EDGES[:-1], change)
                with self.assertRaisesRegex(ValueError, "Insufficient"):
                    grid.prepare(self.root, self.output)
                self.assertFalse(self.output.exists())

    def test_reassigns_series_to_free_a_constrained_slot(self):
        chosen = {}
        flexible = {0: "left", 1: "right"}
        fixed = {0: "left"}
        self.assertTrue(grid.assign(flexible, chosen, set()))
        self.assertTrue(grid.assign(fixed, chosen, set()))
        self.assertEqual(chosen, {0: fixed, 1: flexible})
        self.assertFalse(grid.assign({0: "left"}, chosen, set()))

    def test_file_boundaries(self):
        with self.assertRaisesRegex(ValueError, "outside the project"):
            grid.prepare(grid.PROJECT, self.output)
        with self.assertRaisesRegex(ValueError, "outside the project"):
            grid.prepare(self.root, grid.PROJECT / "forbidden.js")
        with self.assertRaisesRegex(ValueError, "outside the GRID"):
            grid.prepare(self.root, self.root / "forbidden.js")
        with self.assertRaisesRegex(ValueError, "regular .js"):
            grid.prepare(self.root, self.output.with_suffix(".json"))
        with self.assertRaisesRegex(ValueError, "Invalid path"):
            grid.inside(self.root, Path(__file__).resolve())

    def test_bounds_and_missing_positions(self):
        bounds = {"min": {"x": 0, "y": 0}, "max": {"x": 100, "y": 100}}
        origin = {"x": 0, "y": 0}
        for distance in (7, 66, -1, 120):
            self.assertIsNone(grid.geometry(origin, {"x": distance, "y": 0}, bounds))
        self.assertIsNone(grid.geometry(origin, None, bounds))
        for distance in (8, 65):
            self.assertIsNotNone(grid.geometry(origin, {"x": distance, "y": 0}, bounds))


if __name__ == "__main__":
    unittest.main()
