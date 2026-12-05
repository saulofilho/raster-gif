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
- Export uses [gifenc](https://github.com/mattdesl/gifenc) with the palette passed straight in: exact colors, no quantizing.

## Run locally

```bash
python3 -m http.server 8911
```

Then open http://localhost:8911. Exporting needs internet (gifenc loads from a CDN).
