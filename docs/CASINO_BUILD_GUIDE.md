# Pop-Up Casino build guide (for Antigravity or any coding agent)

> **Standalone Repo Note:** The Pop-Up Casino was extracted from `2026-F1-Nimble-Car/casino/` to `https://github.com/SREphoto/F1-PopUp-Casino` (where all casino files live at the repo root instead of inside `casino/`).

Owner: Samuel Erwin (SREdesigns.com). Repo: https://github.com/SREphoto/2026-F1-Nimble-Car
Live site: https://formula-1-apex.web.app/casino/
Preview site: https://formula-1-apex--preview-3uprr3e1.web.app/casino/

## Ground rules (read first)

1. Never push to `main`. Every push to main goes live right away (the workflow `.github/workflows/deploy.yml` deploys to Firebase project `formula-1-apex`). Work on a branch, put it on the preview, and wait for Samuel to say yes.
2. To show the preview, run the GitHub workflow "Deploy Preview Channel to Firebase Hosting" (`.github/workflows/preview.yml`) on your branch with "Run workflow", or open a pull request. There is only one preview site, so the last deploy wins.
3. Back up often. Push your branch to GitHub so nothing is lost if a computer resets.
4. Play credits only. No dollar signs, no real money, no buying credits.
5. Never touch anything to do with ChemMate. It is a separate project.
6. Copyright: Ghostbusters, Care Bears, Smurfs and Sleep Token are real brands. Use the art already in the repo. Do not redraw, generate or animate those real characters or logos. New art should be original.
7. Writing style for anything Samuel reads: plain English, commas instead of em dashes, no jargon.
8. Check your own work honestly against the finished machines (Sleep Token, Care Bears, Mushroom Hollow). Take phone and desktop screenshots before calling it done.

## What we were working on

These are live now: the High Roller Floor lobby (a marble hall with a gold vault door), the full-screen vault (pocket and vault balances, piggy bank, 7-day streak, hourly chest), the shared credit balance, and new controls on every machine. The controls are Auto Test, Pick Bonus, line bets 1, 2, 3, 5, 10, 20, 25, 50, 100, and Auto Spin for 10, 25, 50, 100, 250 or until stopped. Also live: a taller top bar for iPhones that keeps buttons out from under the island when the casino is installed on the home screen, a fix that stops the page zooming, and full-size signs on phones.

Ghostbusters upgrade (unfinished): branch `feat/ghostbusters-upgrade`, commit `7390afc`. It has new upper-screen loops (`casino/assets/ghostbusters/stage-loop-1..4.mp4`), one bonus clip per bonus (`stage-bonus-trap`, `-rooftop`, `-containment`, `-boss`), and large rewrites of `ghostbusters.js`, `ghostbusters.css` and the math file. It has NOT been tested or put on the preview. Next steps: run the math tests, open it in a browser, fix whatever breaks, check all 4 bonuses with Pick Bonus, check iPhone sizes, then deploy the preview.

Queued after that: the Christmas Plinko video cabinet, then the Christmas Extravaganza slot on a 10x6 board, and Samuel's new idea, an Advent calendar.

## How the casino is laid out

```
casino/
  index.html, casino.css, lobby-hall.css   lobby (High Roller Floor)
  vault.css, js/vault-ui.mjs               vault room
  js/bank.mjs                              shared credit balance used by every machine
  js/play-controls.mjs                     shared Auto Test, Pick Bonus, bets, Auto Spin
  machine-controls.css                     shared look for those controls and the iPhone top bar
  iphone-shell.css, manifest.webmanifest   home-screen app setup
  smurfs/      Mushroom Hollow (best example to copy)
  carebears/   Care-a-Lot Slots
  sleeptoken/  Sleep Token
  ghostbusters/
  js/slots.js  Pit Lane Slots (F1)
  assets/<machine>/  images (.webp) and videos (.mp4) for each machine
```

Each machine folder has `index.html`, `<name>.css`, and `js/<name>.js` (the game), `js/<name>-math.mjs` (the odds and payouts), and `js/<name>-math.test.mjs` (tests that check the payout rate).

## The casino standard every machine must meet

1. A sign on top, an upper video screen, then a lower cabinet with the reels, meters and buttons. It should look like a real casino video cabinet.
2. The upper video screen plays looping clips and moves smoothly from one to the next. Each bonus has its own clip.
3. 4 unique bonus rounds. Each one must look and play differently, not 4 versions of free spins.
4. Every prompt, bonus intro and win shows inside the cabinet (on the upper screen or over the reels). No floating pop-up windows.
5. Works with the shared controls: Auto Test runs every bonus in turn, and Pick Bonus starts one by name.
6. Payout rate between 95% and 97%, checked by the math test with at least 200,000 test spins.
7. Fits phones: the top bar clears the iPhone island, the sign, video and reels stay full size, and the page scrolls to reach Spin. No sideways scrolling.
8. Uses `bank.mjs` so credits are shared with the lobby and the other machines.

## How to build a new slot machine, step by step

1. Copy `casino/smurfs/` to a new folder, for example `casino/christmas/`, and rename the files. Mushroom Hollow is the cleanest example of every part of the standard.
2. Make a new assets folder, `casino/assets/christmas/`.
3. Edit `index.html`: page title, sign, colors and fonts. Keep the shared CSS links (`iphone-shell.css`, `vault.css`, `machine-controls.css`), the top bar layout, and the viewport line exactly as they are, because they carry the iPhone fixes.
4. Edit the math file: board size, symbols, paylines, the pay table, how often each symbol appears, and what triggers each bonus. Then update the test file and run it with `node casino/christmas/js/christmas-math.test.mjs`. Adjust symbol weights and pays until the payout rate is 95% to 97%.
5. Edit the game file: the symbol art list (`ART`), the upper video clip list (`MEDIA`), the 4 bonus functions, and `BONUS_LIST` plus the `decks` test boards that Pick Bonus and Auto Test use to force each bonus.
6. Change `ASSET_V` at the top of the game file every time you replace art or video, so phones load the new files instead of old ones they saved.
7. Add the machine to the lobby in `casino/index.html` (a new gold card with a picture and a link).
8. Test (see below), push the branch, deploy the preview and send Samuel screenshots.

## How the upper video screen works

There is one video player that stays on the page the whole time, and a canvas behind it. When it is time to switch clips, the code copies the last frame onto the canvas, swaps the video file, and fades the new clip in once it is playing. That is why there's no black flash between clips. Videos must be muted and set to play inline, or iPhones refuse to autoplay them. Each clip also has a still `.webp` poster with the same name to show while it loads. A quiet preloader downloads the next clips in the background. See the "Upper Video Deck" section in `smurfs.js` and copy it.

## How to make the videos and animations

Samuel's workflow: make stills in Midjourney, animate them in Grok, then trim in CapCut if needed.

1. Make the still at 16:9 (the upper screen shape). For bonus clips, use the same setting as the idle loops so the switch looks natural.
2. Animate it in Grok for 5 to 6 seconds with gentle, looping motion (lights flicker, snow falls, a camera slowly drifts). Ask for the first and last frames to match so the loop doesn't jump.
3. Shrink it for the web. Every clip in the casino is 768x432, 24 frames per second, H.264, no sound, about 6 seconds long and under about 600 KB. Use this command:

```
ffmpeg -i input.mp4 -t 6 -vf "scale=768:432:force_original_aspect_ratio=increase,crop=768:432,fps=24" -c:v libx264 -profile:v main -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart -an stage-loop-1.mp4
ffmpeg -i stage-loop-1.mp4 -frames:v 1 -q:v 80 stage-loop-1.webp
```

4. Name the files `stage-loop-1.mp4` through `stage-loop-5.mp4` for the idle loops and `stage-bonus-<name>.mp4` for the bonuses, each with a matching `.webp`.
5. Tall column wilds (a character that fills a whole reel) are 320x576. Mushroom Hollow shows how to add them in its `COL_CLIPS` list.
6. Small movement like glowing symbols, coins flying, snow, and reels stopping one by one should be done in CSS or canvas code, not video. That keeps the pages light.

## How bonuses are built

Every bonus follows the same pattern:

1. Trigger: the math file decides when it starts, for example 3 scatter symbols.
2. Intro: the upper screen switches to that bonus's clip and shows the bonus name, and a beam or flash points down at the reels.
3. Play: the bonus runs inside the cabinet. Common types are free spins with a growing multiplier, hold and spin (coins lock and respins reset), a pick game (tap gifts or doors to reveal prizes), a wheel, and growing wilds.
4. Payout: the total counts up inside the cabinet, then the screen goes back to the idle loops.
5. Test hooks: add the bonus to `BONUS_LIST` and add a forced board to `decks` so Pick Bonus and Auto Test can start it on demand.

Mushroom Hollow's 4 bonuses are good references: Grimwold's Cage Escape (a ladder you climb), Potion Lab Free Spins (a multiplier that grows), Berry Harvest (hold and spin with jackpots) and Jinx's Present Pick (a pick game).

## Christmas plans

### Christmas Plinko video cabinet
A tall cabinet with an upper video screen of a snowy village. The player picks a bet and a risk level (low, medium, high), then drops ornaments from the top. Pegs are candy canes. Prize slots at the bottom pay multipliers. Build it with simple 2D physics on a canvas (use a fixed random seed per drop so results come from the math, not the physics). Bonus ideas: Golden Ornament (one drop where every slot is doubled), Sleigh Run (a sleigh flies across and drops 10 free balls), Gift Bag slots (landing in one opens a pick game), and North Pole Jackpot (3 star slots in a row light a jackpot). Payout rate 95% to 97%, checked by test.

### Christmas Extravaganza slot (10x6 board)
A huge board, 10 reels across and 6 rows high. On a board this size, use "cluster pays" (5 or more matching symbols touching each other win, the winners disappear and new ones fall in) instead of paylines. That is how real big-board slots work. The upper screen shows a grand Christmas hall. Four bonuses: Santa's Workshop free spins (a multiplier grows with each fall), Snow Globe hold and spin, Reindeer Race (pick a reindeer), and Christmas Morning gift pick. On phones the symbols will be small, about 34 px, so make the symbols bold and simple.

### Advent calendar (Samuel's idea)
A calendar in the lobby (or inside the vault) with 25 doors, December 1 to 25. Each day the player can open that day's door for a free gift of play credits, a free bonus spin on one machine, a cosmetic item, or a token. Doors for future days stay locked. Missed days can be opened later but give a smaller gift. Opening all 25 gives a big Christmas Day prize. Save which doors are open in the same browser storage that `bank.mjs` uses. Base it on the device's date, and let the code fake a date so it can be tested before December.

## How to test before showing Samuel

1. Run the math test for the machine, and confirm the payout rate is 95% to 97% and every test passes.
2. Start a local server from the repo root (`npx serve .` or `python3 -m http.server`) and open `/casino/`.
3. Check every bonus with Pick Bonus, then let Auto Test run through all of them.
4. Check the browser console has no errors.
5. Take screenshots at 1280x960 (desktop), 390x844 (iPhone), 375x667 (iPhone SE), and the home-screen app view. Make sure the top buttons clear the island, nothing is cut off, and you can scroll to reach Spin.
6. Push the branch, run the preview workflow, and send Samuel the preview link and screenshots. Wait for his yes before anything goes to main.
