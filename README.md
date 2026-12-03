# RASTER GIF

Make looping glitch-raster GIFs in the browser: vertical moiré stripes, a tiny palette, black sync bars, torn lines.

**Live:** https://saulofilho.github.io/raster-gif/

![RASTER GIF](og.png)

## How it works

- The pattern is drawn at low resolution (32–192 px) and scaled up with nearest-neighbor.
- Each pixel is the sum of two sine waves with close frequencies (the moiré) plus a checkerboard dither, quantized to a few palette colors.
- The image is split into 3 bands, each with its own frequency and palette subset, separated by black bars.
- Phase advances by `2π / frames` per frame, and all glitch randomness is seeded by `(seed, frame)`, so the last frame wraps into the first with no jump.
- Export uses [gifenc](https://github.com/mattdesl/gifenc) with the palette passed straight in: exact colors, no quantizing.

## Run locally

```bash
python3 -m http.server 8911
```

Then open http://localhost:8911. Exporting needs internet (gifenc loads from a CDN).
