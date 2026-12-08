# Mushroom Hollow (Bay 08) art guide

Character and symbol art is Samuel's own. To replace any file, drop in a new file with the SAME name,
then bump `ASSET_V` in `casino/smurfs/js/smurfs.js` so phones drop the cached copy.

## Samuel's art in use
Reel symbols (384x384 webp): elder, girl, strong, clever, grumpy, house, pie, leaf, cap-flute, crown-wild (wild),
moon, basket, gift, wizard-cat. Bonus art: jokester (present-pick header), helper-baker (Hold & Spin collector),
berry-emblem (locked berries), gift-alt (the 12 presents and the Mega Present), cauldron-gold (Potion Lab ladder),
elixir-cap-l / elixir-glass / elixir-cap-r (the elixir meter, cut from elixir-tube).
Tall portraits (320x576 webp): tall-elder, tall-girl, tall-strong, tall-clever (column wild stills),
tall-wizard-cat, tall-potion, tall-baker, tall-jokester (bonus host cards on the upper screen).

## Animated column wilds (optional, later)
Column wilds are elder, girl, strong and clever. They show tall-<name>.webp as a still until a clip exists.
To animate one: add col-<name>.mp4 (320x576, H.264 Main L3.1, yuv420p, 24fps, +faststart, no audio, seamless loop),
add the name to `COL_CLIPS` at the top of smurfs.js, and bump ASSET_V. Keep the character in the middle ~80% of
the width; the reel column crops the sides.

## Generated to match Samuel's style (Samuel asked for these to be made; 384x384 webp, original designs)
hide-oak, hide-toadstool, hide-bush, hide-well, hide-barrow (Cage Escape hiding spots),
helper-farmer (Hold & Spin booster, objects only), helper-stork (Hold & Spin mystery, original stork).
No labeled placeholders remain.

## Final art (not placeholders)
cabinet-topper.webp, stage-loop-1..5.mp4/.webp, stage-bonus.mp4/.webp
