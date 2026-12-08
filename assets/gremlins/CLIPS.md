# Gremlins Upper-Screen Video Clips

The upper screen currently shows the still scene `stage-loop-1.webp` (Mr. Wing's Chinatown shop) until AI-generated video clips are added.

## Specifications
- Format: MP4 (H.264, `yuv420p`, `-movflags +faststart`, no audio)
- Resolution: `768x432` (16:9), `24` frames per second
- Duration & size: ~6 seconds, under 600 KB, matching first and last frames for smooth looping
- Still poster: matching `.webp` file for every clip

## Reserved Clip Names
Idle loops:
- `stage-loop-1.mp4` (and `stage-loop-1.webp`) - Chinatown antique shop, lantern glowing
- `stage-loop-2.mp4` (and `stage-loop-2.webp`) - Kingston Falls snowy street at night
- `stage-loop-3.mp4` (and `stage-loop-3.webp`) - Peltzer kitchen with blender humming
- `stage-loop-4.mp4` (and `stage-loop-4.webp`) - Kingston Cinema theater marquee
- `stage-loop-5.mp4` (and `stage-loop-5.webp`) - Clamp Tower snowy lobby

Bonus clips:
- `stage-bonus-showdown.mp4` (and `stage-bonus-showdown.webp`) - Department Store Showdown
- `stage-bonus-portal.mp4` (and `stage-bonus-portal.webp`) - Chinatown Portal Free Spins
- `stage-bonus-midnight.mp4` (and `stage-bonus-midnight.webp`) - After Midnight Hold & Spin
- `stage-bonus-chaos.mp4` (and `stage-bonus-chaos.webp`) - Clamp Tower Chaos Pick

## How to Enable
Once a `.mp4` clip and matching `.webp` poster are placed in `assets/gremlins/`, add its key to `STAGE_CLIPS` and bump `ASSET_V` in `gremlins/js/gremlins.js`.
