# RASTER GIF

Make looping glitch-raster GIFs in the browser: vertical moiré stripes, a tiny palette, black sync bars, torn lines.

**Live:** https://saulofilho.github.io/raster-gif/

![RASTER GIF](og.png)

## How it works

- The pattern is drawn at low resolution (32–192 px) and scaled up with nearest-neighbor.
- Each pixel is the sum of two sine waves with close frequencies (the moiré) plus a checkerboard dither, quantized to a few palette colors.
- The image is split into 3 bands, each with its own frequency and palette subset, separated by black bars.
- Phase advances by `2π / frames` per frame, and all glitch randomness is seeded by `(seed, frame)`, so the last frame wraps into the first with no jump.
- **Coral pixels look** (STYLE → look): recolors the pattern like a subpixel-rendered screen, after the [Coral Pixels](https://fonts.google.com/specimen/Coral+Pixels) font by Tanukizamurai. The upper part of each band's ramp (set by *ink level*) counts as lit ink on a near-black background. Each horizontal run of ink gets a warm color on its left end and the matching cool color on its right end (orange/blue, rust/sky, mustard/teal), with a dark purple/black core between; runs with nothing lit above or below stay dim brown; the background next to ink gets a faint warm halo on the left and a cool one on the right. The 20 colors were measured from the font itself, and picks use an integer hash of the pixel position, so loops still wrap.
- Export uses [gifenc](https://github.com/mattdesl/gifenc) (MIT, kept in `vendor/`) with the palette passed straight in: exact colors, no quantizing.

## Patterns

Pick one from the **Pattern** menu. Each has its own palette (editable), and all share resolution, frames, seed and scanlines.

| Pattern | What it is |
|---|---|
| raster | Moiré stripes in three bands split by black sync bars (the original, with the Coral Pixels look) |
| dither blocks | 1-bit teletext screen: boxes of checker, Bayer, lines, bars and snow |
| tape snow | Dead VHS channel: black with gray streaks dragged sideways |
| rgb static | Dark analog static in red, green and blue |
| tile mosaic | One small tile of pastel cells repeated, rows sliding past each other |
| phosphor smear | RGB phosphor capsules wobbling sideways in horizontal bands |
| datamosh | Nested rectangles, each with its own swirl of pink and green |
| chunky pixels | Big black, pink, yellow and white pixels clumping into shapes |
| cell blobs | Neon cells over big color zones, with cyan fringes |
| 8-color static | The eight digital primaries in flickering clumps |
| color snow | Fine colored TV snow |
| prism tear | Blue scanline field torn at a horizon, rainbow streaks smeared into the black |
| ghost signal | Dotted scanlines over dim navy, purple and pink glows |
| warp moiré | Two warped line screens beating into psychedelic contours, with an eye |

Texture patterns live in `patterns.js` and take three knobs: **cell size**, **density** and **drift**. **Scanlines** (GIF scale 2 and up) darken the last rows of every source row; the darkened colors are added to the GIF color table, so colors stay exact.

## The interface

- **Top bar:** pattern menu with ‹ › to step through, Random, Reset, Export GIF, the light/dark toggle.
- **Output:** the loop at full size, with a transport under it: play/pause, step a frame, scrub, and what the export will be (source size → GIF size, frames, fps).
- **Pattern rack:** every pattern as a thumbnail; the active one plays live.
- **Panel:** the controls for the current pattern, plus its palette.

Keys: **Space** play/pause · **← →** step a frame · **[ ]** previous / next pattern · **R** random · **E** export · double-click a slider to reset it.

The previous look (a blue folder card with a serif hero) is kept, working, in [`looks/folder-card/`](looks/folder-card/).

## Install it

RASTER GIF is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run locally

```bash
python3 -m http.server 8911
```

Then open http://localhost:8911.
