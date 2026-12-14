# BatterBox

[Play on GitHub Pages](https://scomofo.github.io/batterbox/)

BatterBox runs in a browser. The entire playable release is in [docs/index.html](docs/index.html), including the stadium, game code, fonts, and icons. It needs no backend, API key or player installation.

## Host on GitHub Pages

1. Put the built file from `dist/index.html` at the root of a GitHub Pages publishing branch as `index.html`. If keeping all source files in the same repository, another option is to copy the built file into `docs/index.html` and use `/docs` as the publishing folder.
2. Open the repository’s **Settings → Pages**, choose **Deploy from a branch**, then choose the branch and publishing folder. Save.
3. Use the HTTPS Pages link in a current browser. The file supports a repository subpath. Use the top-level browser tab for controller access.

## Play

Press **Enter** to start and **Space** to swing. Press **C** to see the controls. For gamepad play, connect a standard controller and press a button. The green dot beside Controls indicates browser detection.

| Action | Xbox | PlayStation | Keyboard or mouse |
| --- | --- | --- | --- |
| Start or repeat pitch | A | ✕ | Enter or Space |
| Swing | RT | R2 | Space or click the field |
| Switch Simple and Hard | LT | L2 | D |
| Hard mode aim | Left stick | Left stick | Mouse or arrows, X to center |
| Hard mode attack angle | Right stick up or down | Right stick up or down | Hold W for up or S for down |
| Blind Mix | B | ○ | B |
| Pitch settings | X | □ | P |
| Session stats | Y | △ | T |
| Pitcher profiles | D-pad up | D-pad up | R |
| Pitch recognition guide | D-pad down | D-pad down | G |
| Cycle manual pitch | LB or RB | L1 or R1 | [ or ] |
| Practice settings | Menu | Options | O |

Press **V** for the latest pitch review, **H** for history, **M** for mute, **F** for fullscreen and **Esc** to stop auto pitch. In menus, use Tab to focus a control, arrows to adjust it, Enter to select and Esc to close. On a controller, move between controls with the D-pad, adjust with left or right, select with A or ✕ and exit with B or ○. On a touch screen, use the field to drag the reticle and tap Swing.

**Simple** tracks the pitch for you within reach. Start the swing about 120 ms before contact at normal speed. **Hard** lets you steer the barrel and adjust the swing path through contact. The windup defaults to 1.6 seconds. Press **O** to adjust time to release from 1 to 2.5 seconds, switch batting sides, adjust bat speed, reduce pitch playback speed, or turn on auto pitch.

Open **Choose pitcher** with **R** or **D-pad ↑**. Select **BP Coach** to practice timing against a 60 mph four-seamer down the middle. Turn on **Blind Mix** to add a 52 mph changeup and a 54 mph curveball at the same target. You can change the location in Pitch settings.

Hall of Fame and Double-A pitchers start in Blind Mix. The simulator prepares a hidden batch of 24 pitches and identifies each after delivery. Select a pitch to repeat it. Choose **Custom pitcher** for all 17 pitches. Use the sliders beside the pitch name to adjust speed, RPM, spin axis, arm slot, throwing hand, body size, and location. The mixed location setting includes pitches outside the strike zone.

Press **G** or **D-pad ↓** to study pitch recognition. After a delivery, the guide opens on your recorded pitch. Use up and down to explore all 17 types. Move right to study a lookalike or select **Repeat** to practice a pitch from the current arsenal. Repeat leaves Blind Mix and keeps the current location settings. Opening the guide alone leaves the hidden sequence intact.

Each lesson gives an early cue, a typical finish, and a practice drill. The chart compares movement against a matching throw under gravity alone. Positive vertical movement means less drop. The table compares release speed, spin and time to the plate. For past pitches, use **H** to select the pitch and open its lesson from the review.

After a catch, the umpire calls balls and strikes, including ball four and strike three. The result shows the count, and a green or yellow ring marks the pitch location. A swing and miss counts as a strike even outside the zone. Use **O → Umpire voice** to silence the [synthesized calls](src/calls/README.md) while keeping the other sounds. Replays use the original call and count.

The default camera is **Behind home plate**. Press **O** and select **Camera** to switch to **Batter’s eyes**. Batting side moves the hitter between boxes. The arms and legs have fixed lengths, the hands share a 33-inch bat, and the rear cleat pivots on the front spike. In first person you can disable **Gloves in first person** to see the bat alone. The same camera selection is used for replays and recordings.

In **Behind home plate**, WebGL 2 draws the hitter, uniform, gloves and maple bat in 3D under stadium lighting. The neck extends inside the collar and the helmet moves with the head. The flight chart fades in after the swing so you can see the footwork. Browsers without WebGL 2 use a 2D drawing of the same pose.

The delivery uses a 360 Hz physics simulation. Ball position, apparent size and seam rotation follow the pitch clock from the fingertips to the plate. Slow motion shortens the simulated camera exposure. On slow WebGL renderers with worker support the game prepares the hitter’s stride during the windup so the pitch can update independently.

The ball leaves the bat on the next live frame. The first 120 ms of a hit run at the simulated exit speed before long flights gradually speed up. Short grounders skip and roll after first touching the dirt. The ball trail follows the simulated height and distance. The camera fits the arc between contact and the catch, landing point or fence. On a caught ball, the chart shows the catch location and the projected carry to the ground. On narrow displays it pans toward the hit and returns to home plate.

**Foul balls** can skip down the line, pop up, deflect sideways or travel back toward the camera. On low shots, follow the shadow to judge whether the ball is inside the chalk. The corner chart tracks the bounce and the direction of travel even after a ball leaves the picture. A foul's projected carry is measured to first ground contact in open space. The simulation does not model a catcher, net or seating collisions.

## Review and save

After each delivery, open **Flight & replay**. The chart shows the pitch or batted ball, with a strike-zone or spray view. The overhead diamond shows direction relative to both foul lines. Foul replays show the first 150 ms off the bat at quarter speed, then smoothly return to real time. Old replays keep the scoring model used when they were saved. Use **Record replay & save video** in a browser that supports canvas recording. The export uses game audio when enabled. It never records a microphone, camera or desktop. Replays are rebuilt from the stored pitch and swing parameters, so the score stays unchanged.

The current pitch log, running count, totals and previous session summaries use local browser storage. Starting a new session archives the totals and clears individual replays. Download any clips you want to keep first. Progress is specific to the browser and website address. When storage is blocked, the game can still run in memory.

## Simulation assumptions

- Gravity, drag, spin-induced lift and low-spin flutter determine the pitch path. The release is 54.5 ft from the plate. The 17 × 24 inch zone is centered 30 inches above the ground.
- Historical pitch mixes are illustrative prime-career estimates. The delivery uses a generic animated pitcher with selectable size, throwing hand and arm slot. The eight fictional Double-A profiles add command and spin variability.
- Contact and fielding outcomes are estimates based on timing, barrel placement, bat speed, attack angle, pitch velocity, projected flight and generic defenders. An uncaught drive in the gap can earn a triple if an estimated runner beats the outfield relay to third. The foul lines at 45° either side of center are fair.
- The park has 330–398 ft fences. A home run requires the entire ball to cross above the 8 ft fence in fair territory. Carry measures projected distance to first ground contact. Drives that strike the wall show distance to the fence instead. Baserunners and team scoring are outside this batting drill.
- The swing travel budget is 120 ms in simulation time. At half speed that gives you 240 ms of real time. Long flights are compressed in live play. Replays slow down the incoming pitch, hold the impact briefly and show the full flight. Fence clearance is shown at the crossing.

## Source and tests

Use Node.js 22.12 or later. Run `npm ci`, then `npm run dev` for development. Run `npm run pages` to refresh `docs/index.html` for publishing. Run `npm test` for unit tests, `npm run build` to rebuild the standalone file, and `npm run preview` for the production preview. Both servers use port 3000.

For a browser smoke test after building, run `node checks/play.mjs` with a Playwright Chromium installation, or set `CHROMIUM_PATH` to a local Chromium executable. This test uses simulated controller events on a nested project URL. Set `PAGES_URL` to the served build and run `node checks/hitter.mjs` to check 3D rendering, left and right batter placement and the Canvas fallback. Run `node checks/fouls.mjs` to verify live foul travel, the count and slow replay. Run `node checks/recognition.mjs` to check pitch comparisons, controller navigation and Blind Mix. Run `node checks/keyboard.mjs`, `node checks/profiles.mjs`, `node checks/pages.mjs` and `node checks/umpire.mjs` for keyboard play, pitcher selection, layouts, spoken calls and replay counts.

The build embeds font and icon license notices in the page. The stadium artwork is included in the source package.
