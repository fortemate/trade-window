# Trade Window

**One button. Ten rounds. Wait for orange.** [Play Arcade](https://trade.fortemate.com/)

A drone has just hit your wingmate. Press **Space**, tap or click to return fire before the ring runs out. Fire early and you miss. Each round gives you less time, but the flash comes at a different moment on every run.

Trade Window is a browser game by [Fortemate](https://github.com/fortemate) for the [Cloud9 × JetBrains hackathon](https://cloud9.devpost.com/). It runs on Canvas and Web Audio. No accounts, external services or dependency installation are needed for Arcade.

## Play Arcade

Use Node.js 24 or newer. CI uses Node.js 26.

```sh
npm start
```

Open [the local game](http://127.0.0.1:4190/). Space starts a run, fires and plays again. Escape pauses the game. Losing focus pauses it too. Resuming restarts the current attempt with a fresh cue.

For an offline booth, run `npm run build` and open `dist/index.html` in a browser. This single file includes the arena, fonts, music and effects. The **Arcade Course** has ten fictional sectors. Windows shrink from 1,500 to 600 milliseconds in 100 ms steps.

## Scoring

A hit earns the fraction of the window remaining, scaled to 1,000 points and rounded, with a minimum of one point. A 250 ms response in a 1,000 ms window earns 750 points. A false start or timeout earns zero.

The live rank compares your first *n* rounds with the same rounds from earlier runs on this device. Points come first, followed by hit count and then lower total response time on hits. Exact ties share a rank. Open a row in the flight log to review that round.

## Optional local match mode

A trade happens when a teammate eliminates the opponent who just eliminated an ally. In this mode, the gap between the two events sets your deadline. That gap includes movement, decisions and positioning. It cannot tell us an individual player's reaction time.

Only participants authorized under the [hackathon data license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md) should use this mode, for the permitted purposes and period. Obtain the [official starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) separately as a normal Git clone. Keep it outside this project. Use Python 3.14 or newer with standard library Zstandard support.

```sh
python3 -B tools/prepare_grid.py /path/to/official-clone --output "$HOME/.trade-window/episodes.js"
npm run play:grid -- "$HOME/.trade-window/episodes.js"
```

Open [the local match game](http://127.0.0.1:4191/). Stop it with Ctrl+C. The importer streams VALORANT events, checks round boundaries and map scores, and selects ten trades from different series in progressively shorter time bands. The relative positions of the shooter and victim inform the drone's approach. Use the same checkout and seed to reproduce a course.

The server reads a local extract as data, builds the page in memory and binds to loopback. The page contains match details. Keep it private. Do not tunnel it, redistribute a saved copy, or put extracts in shared repositories, CI, issues, recordings or release assets. Stop using the data and its extracts when the license ends.

## Build and test

```sh
npm run check
python3 -B -m unittest discover -s tools -p 'test_*.py'
```

The public build takes no options or private inputs. It uses only the course in [tools/arcade.mjs](tools/arcade.mjs) and named game assets. CI checks the resulting file against the fictional course and runs the importer tests with invented fixtures.

To run the mobile checks after building, use `npm ci --ignore-scripts`, `npx playwright install --only-shell chromium webkit` and `npm run test:mobile`. The tests use touch input on the standalone page.

## Publishing

[GitHub Actions](https://github.com/fortemate/trade-window/actions/workflows/ci.yml) tests pull requests. After a successful check on `main`, a separate job deploys just the tested `dist/index.html` to Cloudflare Workers Static Assets. It compares the live HTTPS response byte for byte with that file. A manual run on `main` repeats the same checks and deployment.

The deployment uses the GitHub Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. The workflow never fetches the match data or runs the private server.

## Credits and license

Fortemate's code and original game assets are available under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). The drone and effects are drawn in Canvas. The background was created with ImageGen and the original audio with Sound.

[Anton](assets/fonts/Anton-LICENSE) and [DM Sans](assets/fonts/DM-LICENSE) are distributed under the SIL Open Font License 1.1. The hackathon data belongs to its respective rights holders and is excluded from this repository and its license. Trade Window is independent of Riot Games.
