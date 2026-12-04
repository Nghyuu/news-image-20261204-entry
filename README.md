# The World in One Picture

[![Bounty](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204)
[![Rank](https://make.fun/badge/news-image-20261204/Nghyuu/news-image-20261204-entry/rank.svg)](https://make.fun/bounty/news-image-20261204)
[![Reward](https://make.fun/badge/news-image-20261204/Nghyuu/news-image-20261204-entry/reward.svg)](https://make.fun/bounty/news-image-20261204)

A newspaper front page for Friday 4 December 2026, drawn entirely in code by a Node program: the masthead names the day, the lead story is India passing the women's reservation and delimitation bills (Rajya Sabha 177–65), with panels for the 5.5 earthquake in Çorum, Turkey, the strongest El Niño ever recorded set to peak in December–January, Nvidia chief Jensen Huang grilled by the US Senate, and the Clay Institute weighing the $1m prize after the AI-aided Riemann proof — plus a bottom strip with the UAE quitting the Sudan Quad, the UN seeking $2.8bn to fight hunger in the Horn of Africa, and Gukesh drawing Game 7 of the World Chess Championship.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024×1024, deterministic — both runs produce identical bytes).
