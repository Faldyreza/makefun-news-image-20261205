# THE WORLD — Saturday, 5 December 2026

[![make.fun](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![rank](https://make.fun/badge/news-image-20261205/Faldyreza/makefun-news-image-20261205/rank.svg)](https://make.fun/bounty/news-image-20261205/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![reward](https://make.fun/badge/news-image-20261205/Faldyreza/makefun-news-image-20261205/reward.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)

Entry for the [make.fun bounty "Sum up 5 December's world news in one image"](https://make.fun/bounty/news-image-20261205) ($100, top 50 share the prize).

## The image

A one-page newspaper front page, **THE WORLD**, for Saturday, 5 December 2026 — drawn entirely in code, no borrowed assets:

- **Lead — GULF ON EDGE.** A U.S. F-16 went down near the Strait of Hormuz; its pilot was rescued off Oman on Saturday. Iran says another U.S. jet shot it down; the cause is still under inquiry. A tanker was hit off Fujairah; its crew are all safe. Saudi Arabia's coalition launched a "decisive military response" against the Houthis.
- **UKRAINE — Missiles hit Kyiv and a Dnipro dam.** At least 12 killed in Russian strikes; the Kaniv dam was hit.
- **SPACE — China samples a tiny asteroid.** Tianwen-2 takes its first samples from Kamo'oalewa at 03:59 UTC; the rock is just 18 metres wide.
- **UNITED STATES — Firing squad at Fort Hood.** Nidal Hasan executed, the first U.S. military execution since 1961; 13 died in his 2009 attack.
- **Also today:** Bitcoin slides 13.8% to $41,399 · Gambia votes for president · MI6 chief warns of "catastrophic" AI risks · 26 killed in a Fujian tunnel truck fire · England and Iceland reach the Women's World Cup.

Every fact was verified against reporting from 5 December 2026 (Reuters, AP/CNN, CNSA via SpaceNews/Xinhua, UKMTO) before the image was drawn. Claims are attributed; nothing is invented.

## Run it

Node 22, standard library only, no network:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/entry.png` (1024×1024 PNG, deterministic — two runs produce byte-identical output) and `out/dossier.json` (the stories and their sources).

## How it is drawn

`main.ts` renders the whole page into a framebuffer with its own 5×7 bitmap font and a hand-written PNG encoder (zlib + CRC32, no dependencies): masthead, the Hormuz sea scene with tanker, jet and rescue boat, three small scene illustrations (Kyiv under fire, the Tianwen-2 sampling run, Fort Hood), and the briefs strip.

## License

MIT — see [LICENSE](LICENSE).
