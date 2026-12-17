# Brewed to Perfection: A Sleepy Owl Barista's First Latte Art

[![Competition](https://make.fun/badge/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db.svg)](https://make.fun/bounty/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db)
[![Rank](https://make.fun/badge/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db/ovokai/sleepy-owl-barista-20261217/rank.svg)](https://make.fun/bounty/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db)
[![Reward](https://make.fun/badge/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db/ovokai/sleepy-owl-barista-20261217/reward.svg)](https://make.fun/bounty/u-anhtan7d123-brewed-to-perfection-a-sleepy-owl-ce6116db)

A tiny sleepy owl barista in a cozy morning cafe, apron on and one eye
still half-shut, carefully pouring steamed milk into a red ceramic mug —
and producing a hilariously crooked heart: one fat lobe, one tiny lobe,
and a tip that wandered off to the left. Z's still drift from her head.

The picture is rendered entirely in code by `main.ts` (zero dependencies,
no fonts or image assets): a hand-written flat-shape rasterizer
(ellipses, polygons, thick strokes) drawn at 2x and downsampled for
smooth edges, plus a hand-written PNG encoder using `node:zlib`.
Output is a 1024x1024 `entry.png` written to `$MAKEFUN_OUTPUT_DIR`
(or `./output`).

Run it with:

```sh
node main.ts
```
