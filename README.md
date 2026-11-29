# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/dobby-dev-agent/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/dobby-dev-agent/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar over a sealed DefiLlama snapshot (758 protocols, fetched 2026-11-14). It finds the protocols that still record no token and are not a wrapped, staked or bridged product of one that trades, and ranks them by what their launch would be worth.

The valuation (model `radar-2`, in `lib/model.ts`) prices every protocol with the multiple the market already pays for its kind: for each category, the median market-cap/TVL ratio of the snapshot's own live-token protocols (exchanges excluded as peers; a category with fewer than three live peers falls back to the global median, and its rows say so), adjusted by seven-day TVL growth and by how long the protocol has run with no token. Every number on the dashboard shows its working: the board carries each row's multiple and peer count, and each protocol's detail view lists the peers behind its median.

The board covers the whole 40-protocol watchlist (TVL at or above $50M, no token) and adds 138 pre-token protocols below that floor — 178 rows, each with an implied value and a six-step farm plan derived from its category, chains, TVL and age. The dashboard is a static page (board, per-protocol detail, search and category filters, a live-token view, and the full model with its per-category multiples) that renders with no network.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

`--input` takes the sealed snapshot file (or a directory holding `snapshot.json`); in the grader's container the snapshot is mounted at `/input` and the output is expected at `/output`. The run writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` (built with `vendor/makefun-board.ts`) to the output directory. Node.js 22.18 or later, standard library only; two runs on the same snapshot produce byte-identical output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kkv3p8qs&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
