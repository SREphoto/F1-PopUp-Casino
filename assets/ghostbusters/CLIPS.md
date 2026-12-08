# Ghostbusters Upper Stage Video Clips

The upper monitor in `ghostbusters/js/ghostbusters.js` runs a persistent `<video>` + `<canvas class="uv-hold">` deck (`stageVideo`) with zero dropped frames across clip transitions.

When the generated MP4 files are added to `assets/ghostbusters/`, set the corresponding flag in `STAGE_CLIPS` inside `ghostbusters/js/ghostbusters.js` to `true` (keeping `0` HTTP 404 requests when clips are not yet present).

## Encoding Spec
- **Resolution:** `768x432` (16:9 widescreen top-box fit, `object-fit: cover`)
- **Frame rate:** `24 fps`
- **Codec:** `H.264` (`libx264`, `-pix_fmt yuv420p`, `-movflags +faststart`, muted)
- **Target size:** `< 600 KB` per clip (4 to 6 second seamless loop)
- **Matching poster:** Keep the matching `.webp` still in `assets/ghostbusters/` for instant first-frame display

## Expected Clips
| Key in `STAGE_CLIPS` | Filename | Poster / Fallback Still | Scene |
| :--- | :--- | :--- | :--- |
| `loop1` | `stage-loop-1.mp4` | `stage-firehouse.webp` | Hook & Ladder 8 NYC Firehouse patrol night exterior |
| `loop2` | `stage-loop-2.mp4` | `stage-ecto1.webp` | Ecto-1 siren lights sweeping down a misty Manhattan street |
| `loop3` | `stage-loop-3.mp4` | `stage-slimer.webp` | Slimer glowing and hovering outside containment |
| `loop4` | `stage-loop-4.mp4` | `stage-staypuft.webp` | Stay Puft looming over Columbus Circle skyline |
| `boss` | `stage-bonus-boss.mp4` | `stage-staypuft.webp` | Stay Puft Boss Battle rooftop proton stream chaos |
| `trap` | `stage-bonus-trap.mp4` | `stage-trap-beam.webp` | Ghost Trap Hold & Spin smoky blue/green containment beam |
| `rooftop` | `stage-bonus-rooftop.mp4` | `stage-ghost-electro.webp` | Gozer Rooftop Temple crackling lightning portals |
| `containment` | `stage-bonus-containment.mp4` | `stage-trap.webp` | Containment Unit Overdrive red/green ectoplasm alarm |
