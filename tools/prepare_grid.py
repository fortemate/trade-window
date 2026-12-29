"""Build a private, ten-round course from a participant's own GRID checkout.

Python 3.14+, standard library only. Keep both data and output outside this
project. The hackathon data license also applies to the generated script.
"""
import argparse
import csv
import json
import math
import os
import random
import re
import tempfile
from collections import Counter, defaultdict
from compression import zstd
from datetime import UTC, datetime, timedelta
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
EDGES = (1550, 1400, 1250, 1120, 1000, 900, 810, 725, 650, 565, 499)
MS = timedelta(milliseconds=1)
START, KILL, WIN, END = (
    "game-started-round", "player-killed-player", "team-won-round", "game-ended-round"
)


def inside(root, path):
    """Resolve indexed filenames without following links outside the checkout."""
    file = (root / path).resolve(strict=True)
    if not file.is_relative_to(root) or not file.is_file():
        raise ValueError("Invalid path in GRID checkout")
    return file


def revision(root):
    """Read the revision of an ordinary Git clone, including packed branches."""
    head = inside(root, ".git/HEAD").read_text().strip()
    if head.startswith("ref: "):
        ref = head.removeprefix("ref: ")
        if not ref.startswith("refs/") or ".." in ref.split("/"):
            raise ValueError("Invalid Git HEAD")
        try:
            head = inside(root, ".git/" + ref).read_text().strip()
        except FileNotFoundError:
            packed = inside(root, ".git/packed-refs").read_text().splitlines()
            head = next((s.split()[0] for s in packed if s.endswith(" " + ref)), "")
    if not re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", head):
        raise ValueError("Expected a complete local Git clone")
    return head


def index(root, path):
    with inside(root, path).open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def utc(value):
    stamp = datetime.fromisoformat(value)
    if stamp.tzinfo is None:
        raise ValueError("Expected a timestamp with a UTC offset")
    return stamp.astimezone(UTC)


def time_text(stamp):
    return stamp.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def player(person):
    state = person["state"]
    return person["id"], state["teamId"], state.get("game", {}).get("position")


def read_series(path, series, games):
    """Stream one feed. Retain only compact round markers, never raw envelopes."""
    rounds = defaultdict(lambda: defaultdict(list))
    bounds = {}
    invalid = set()
    session = 0
    with zstd.open(path, "rb") as stream:
        for line in stream:
            envelope = json.loads(line)
            if str(envelope["seriesId"]) != series:
                raise ValueError("Feed does not match the series index")
            for event in envelope["events"]:
                kind = event["type"]
                if kind == "grid-started-feed":
                    session += 1
                states = event.get("seriesState", {}).get("games")
                if not states:
                    continue
                game = states[-1]
                key = session, game["id"]
                if key not in games or key in invalid:
                    continue
                if "-!" in kind:
                    invalid.add(key)  # Do not replay a corrected map.
                    continue
                limits = (game.get("map") or {}).get("bounds")
                if limits and event.get("includesFullState"):
                    bounds[key] = limits
                if kind not in (START, KILL, WIN, END):
                    continue
                segment = game["segments"][-1]
                stamp = utc(envelope["occurredAt"])
                stamp = stamp.replace(microsecond=stamp.microsecond // 1000 * 1000)
                detail = None
                if kind == KILL:
                    detail = player(event["actor"]), player(event["target"])
                elif kind == WIN:
                    detail = event["actor"]["id"]
                elif kind == END:
                    detail = [team["id"] for team in segment["teams"] if team.get("won")]
                rounds[key][segment["sequenceNumber"]].append((kind, stamp, detail))

    for key, groups in rounds.items():
        if key in invalid or key not in bounds:
            continue
        meta = games[key]
        score = {meta[f"team{i}_id"]: int(meta[f"team{i}_score"]) for i in (1, 2)}
        wins = Counter(d for rows in groups.values() for k, _, d in rows if k == WIN)
        if wins == Counter(score):
            yield meta, groups, bounds[key]


def geometry(origin, victim, limits):
    if not origin or not victim:
        return None
    delta, relative = [], []
    for axis in ("x", "y"):
        low, high = limits["min"][axis], limits["max"][axis]
        if not (low < high and low <= origin[axis] <= high and low <= victim[axis] <= high):
            return None
        delta.append(origin[axis] - victim[axis])
        relative.append(delta[-1] / (high - low))
    gap = math.hypot(*relative)
    if 0.08 <= gap <= 0.65:
        # Screen Y increases downwards. Bearing points from victim to shooter.
        return round(math.atan2(-delta[1], delta[0]), 6), round(gap, 6)
    return None


def trades(meta, groups, limits):
    names = {meta[f"team{i}_id"]: meta[f"team{i}_name"].strip() for i in (1, 2)}
    date = utc(meta["started_at"]).strftime("%d.%m.%Y")
    game = [date, *names.values(), meta["map"], int(meta["game_number"])]
    for number, rows in groups.items():
        if not isinstance(number, int) or number < 1:
            continue
        if any(a[1] > b[1] for a, b in zip(rows, rows[1:])):
            continue
        marks = [(k, d) for k, _, d in rows if k != KILL]
        if [k for k, _ in marks] != [START, WIN, END] or marks[2][1] != [marks[1][1]]:
            continue
        kills = []
        for kind, stamp, detail in rows[1:]:
            if kind == WIN:
                break
            kills.append((stamp, *detail))
        for first, second in zip(kills, kills[1:]):
            t1, (shooter, attack, origin), (ally, defense, victim) = first
            t2, (responder, responding_team, _), (target, target_team, _) = second
            if {attack, defense} != names.keys() or (responding_team, target_team) != (defense, attack):
                continue
            if target != shooter or len({shooter, ally, responder}) != 3:
                continue
            ms = (t2 - t1) // MS
            if not EDGES[-1] < ms <= EDGES[0]:
                continue
            position = geometry(origin, victim, limits)
            if position is None:
                continue
            band = next(i for i, lower in enumerate(EDGES[1:]) if ms > lower)
            source = dict(attacker=names[attack], defender=names[defense],
                          start=time_text(t1), finish=time_text(t2))
            yield band, (game, [ms, *position, number], source)


def assign(options, chosen, seen):
    """Fit one more series, moving earlier picks if their bands overlap."""
    for band in options:
        if band in seen:
            continue
        seen.add(band)
        if band not in chosen or assign(chosen[band], chosen, seen):
            chosen[band] = options
            return True
    return False


def select(root, seed):
    by_series = defaultdict(dict)
    for m in index(root, "meta/games.csv"):
        if (m["title"] == "val" and m["session_valid"] == m["finished"] == "True"
                and m["winner_team_id"]):
            by_series[m["series_id"]][int(m["session"]), m["game_id"]] = m
    files = {s["series_id"]: s["file"] for s in index(root, "val/series.csv")
             if s["series_id"] in by_series}
    rng = random.Random(seed)
    order = list(files)
    rng.shuffle(order)
    chosen = {}
    for series in order:
        options = {}
        for game in read_series(inside(root, files[series]), series, by_series[series]):
            for band, trade in trades(*game):
                options.setdefault(band, trade)
        assign(options, chosen, set())
        if len(chosen) == len(EDGES) - 1:
            return [chosen[i][i] for i in range(len(chosen))]
    raise ValueError("Insufficient independent trades to fill all ten windows")


def prepare(checkout, output, seed=286):
    root = Path(checkout).resolve(strict=True)
    output = Path(output)
    if output.is_symlink() or output.suffix != ".js":
        raise ValueError("Expected a regular .js output path")
    output = output.resolve()
    for path in (root, output):
        if any(p.exists() and p.samefile(PROJECT) for p in (path, *path.parents)):
            raise ValueError("Store the checkout and output outside the project")
    if output.is_relative_to(root):
        raise ValueError("Output must be outside the GRID checkout")
    if not 0 <= seed <= 0xFFFFFFFF:
        raise ValueError("Seed must be an unsigned 32-bit integer")
    rev = revision(root)
    data = dict(mode="grid", seed=seed, rev=rev, games=[], events=[], source=[])
    for i, (game, event, source) in enumerate(select(root, seed)):
        # Use local course slots only. No person, game or series IDs leave the reader.
        data["games"].append([i, *game])
        data["events"].append([*event[:3], i, event[3]])
        data["source"].append(source)
    payload = json.dumps(data, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    output.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        staging.write_text("const twLocalData=" + payload.replace("<", r"\u003c") + ";\n",
                           encoding="utf-8")
        os.replace(staging, output)
    finally:
        staging.unlink(missing_ok=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("checkout", type=Path, help="Local hackathon data repository")
    cli.add_argument("--output", type=Path, required=True, help="Private .js file outside both repositories")
    cli.add_argument("--seed", type=int, default=286)
    args = cli.parse_args()
    try:
        prepare(args.checkout, args.output, args.seed)
    except (OSError, ValueError, KeyError, TypeError, IndexError, EOFError, zstd.ZstdError) as error:
        cli.error(str(error))
    print("Prepared 10 local rounds. Keep the output private and outside version control.")
