# Christmas Extravaganza sounds

Every sound in this cabinet is original and made in the browser with the Web Audio API. There are no sampled files and no third-party recordings.

The code is in `js/christmas.js` (`tone`, `makeBed`, `sfx`). Nothing plays until the first tap or click. The speaker button mutes and unmutes the background, the bonus bed, the reel loop, and the one-shot notes together. The choice is stored in `localStorage` under `f1casino.muted`, the same key Sleep Token uses.

- Background loop: a soft three-note pad with sleigh-bell hits.
- Bonus music: a brighter pad and a quicker bell pattern, played while a bonus is open.
- Reel loop: a filtered noise whoosh while the strips are moving.
- Spin start, each reel stop, scatter land, tumble, cluster win, big win, bonus fanfare, and button click are short synthesized notes.
