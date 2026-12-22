# BatterBox

[Play on GitHub Pages](https://scomofo.github.io/batterbox/) · [Open the Pitch lab](https://scomofo.github.io/batterbox/#pitch-lab)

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
| Batter’s box | Click left stick | L3 | J or Stance |
| Pitch lab | Click right stick | R3 | K |
| Cycle manual pitch | LB or RB | L1 or R1 | [ or ] |
| Practice settings | Menu | Options | O |

Press **V** for the latest pitch review, **H** for history, **M** for mute, **F** for fullscreen and **Esc** to stop auto pitch. In menus, use Tab to focus a control, arrows to adjust it, Enter to select and Esc to close. On a controller, move between controls with the D-pad, adjust with left or right, select with A or ✕ and exit with B or ○. On a touch screen, use the field to drag the reticle and tap Swing.

**Simple** tracks the pitch for you within reach. Start the swing about 120 ms before contact at normal speed. **Hard** lets you steer the barrel and adjust the swing path through contact. The windup defaults to 1.6 seconds. Press **O** to adjust time to release from 1 to 2.5 seconds, switch batting sides, adjust bat speed, reduce pitch playback speed, or turn on auto pitch.

Between pitches, open **Stance** with **J** or click the left stick. Drag the cleats or use the arrow keys or D-pad to move one inch at a time. Up moves toward the pitcher and down moves toward the catcher. Left and right follow the picture for either batting side. You can move up to 8 inches toward or away from the plate, 8 inches forward or 12 inches back. Press **X** on the keyboard, **X** on Xbox or **□** on PlayStation to reset. Press **Enter**, **A** or **✕** to finish.

Stepping closer improves outside reach but can jam you on an inside pitch. Moving up means the barrel meets the ball earlier, before it breaks as far. Moving back gives you a little more time. The strike zone stays fixed. Your browser saves the stance, and each replay uses the position you had for that pitch. Changing stance keeps the next hidden pitch intact.

Open **Choose pitcher** with **R** or **D-pad ↑**. Select **BP Coach** to practice timing against a 60 mph four-seamer down the middle. Turn on **Blind Mix** to add a 52 mph changeup and a 54 mph curveball at the same target. You can change the location in Pitch settings.

Hall of Fame and Double-A pitchers start in Blind Mix. The simulator prepares a hidden batch of 24 pitches and identifies each after delivery. Select a pitch to repeat it. Choose **Custom pitcher** for all 17 pitches. Use the sliders beside the pitch name to adjust speed, RPM, spin axis, arm slot, throwing hand, body size, and location. The mixed location setting includes pitches outside the strike zone.

Press **G** or **D-pad ↓** to study pitch recognition. After a delivery, the guide opens on your recorded pitch. Use up and down to explore all 17 types. Move right to study a lookalike or select **Repeat** to practice a pitch from the current arsenal. Repeat leaves Blind Mix and keeps the current location settings. Opening the guide alone leaves the hidden sequence intact.

Each lesson gives an early cue, a typical finish, and a practice drill. The chart compares movement against a matching throw under gravity alone. Positive vertical movement means less drop. The table compares release speed, spin and time to the plate. For past pitches, use **H** to select the pitch and open its lesson from the review.

After a catch, the umpire calls balls and strikes. On strike three, a called strike gets the full punchout and a swinging miss gets a shorter “You're out!” The result shows the count, and a green or yellow ring marks the pitch location. A swing and miss counts as a strike even outside the zone. Use **O → Umpire voice** to silence the calls while keeping the other sounds. Replays use the original call and count.

Listen for a full crack on the barrel, a dull knock near the hands, and a thinner sound off the end. The mix uses contact quality, the ball’s change in velocity and where it met the bat. Even a fast foul straight back can sound like a light tick. The [audio credits and licenses](src/calls/README.md) are also in **O → Audio credits**. All recordings are embedded in the game.

The default camera is **Behind home plate**. Press **O** and select **Camera** to switch to **Batter’s eyes** or **Calibrated**. Batting side moves the hitter between boxes. The arms and legs have fixed lengths, the hands share a 33-inch bat, and the rear cleat pivots on the front spike. In **Batter’s eyes**, both gloves wrap around the handle in 3D. The lead hand stays closest to the knob as the wrists turn through the swing. You can disable **Gloves in first person** to see the bat alone. New replays and recordings remember the original camera and use your current display measurements.

## Hall of Fame releases

Choose a Hall of Fame pitcher with **R** or **D-pad ↑**, then open **Pitch settings** with **P** or **X / □**. The green dot shows the estimated release in a front view from behind the plate. Switching hands mirrors the dot. The diagram uses a single scale for release height and distance from center. It leaves out depth.

All 13 profiles start at their [MLB-listed height and throwing hand](https://statsapi.mlb.com/api/v1/people?personIds=121597,118377,118120,121250,116615,117277,114849,136880,119786,114756,123004,116249,116034&fields=people,id,fullName,height,pitchHand,code). The profiles use estimated arm slots. The pitch mixes represent each pitcher's prime, except for Hoffman’s 2008 mix. The release estimates below use 2008, the last regular season common to all seven pitchers with PITCHf/x data. Several were late in their careers that year.

| Pitcher | Pitches used | From center, catcher's view | Above plate level |
| --- | ---: | ---: | ---: |
| Pedro Martínez | 1,843 | 26.2″ left | 61.2″ |
| Greg Maddux | 2,494 | 32.3″ left | 71.4″ |
| Mariano Rivera | 969 | 31.9″ left | 73.4″ |
| Randy Johnson | 2,538 | 27.2″ right | 74.5″ |
| Tom Glavine | 1,080 | 14.8″ right | 79.2″ |
| Roy Halladay | 3,399 | 25.9″ left | 74.1″ |
| Trevor Hoffman | 597 | 9.5″ left | 78.1″ |

Hoffman’s [2008 game log](https://statsapi.mlb.com/api/v1/people/116034/stats?stats=gameLog&group=pitching&season=2008) covers 48 appearances. The usable pitches include 294 four-seamers, 152 changeups, 91 cutters, 55 sliders and 5 curves. His profile uses rounded median starting speeds and approximate usage from that sample. Spin rates are illustrative. The changeup comes first for study and has a 26% weight in Blind Mix.

MLB's fitted flight paths provide coordinates at 50 ft from the back point of home plate. The [calculation script](scripts/release_estimates.py) excludes incomplete tracks, intentional balls and pitchouts, then projects each fit backward to 54.1 ft using an assumed 6.4 ft extension. The table gives the medians of the projected coordinates. These estimates describe where the ball starts. They cannot establish a pitcher's body motion or actual extension. Run `python3 scripts/release_estimates.py` with internet access to reproduce the table. The game uses bundled values and plays offline.

Every pitch in one mix shares the same origin. Adjusting extension changes depth while keeping the lateral offset and height fixed. Moving the slot slider blends the estimate into the generic arm model. Choosing **Short**, **Regular** or **Tall** switches to the height and slot model. Choose **Restore pitch defaults** to return to the listed height, hand and original slot. The six pitchers who predate tracking use the height and slot model throughout.

## Game pitches

Press **K** or click the right stick, choose **Game pitches**, then select a season. You can also find the same tab in **R**. A generic pitcher throws the recorded pitches at 1× in your current camera. For a physically scaled ball, set up the calibrated view in **Pitch lab** first.

* **Blind Mix** starts at a random point, follows the order of the included pitches across games and loops at season’s end. Your count and swing results belong to your own session. The next pitch stays hidden until the play ends.
* **P** or **X / □** lets you drill a single pitch type at the different recorded speeds and locations. The menu shows its median speed. **B / ○** switches back to a new blind sequence.
* Choose **Start with a tunnel pair** in **P** for two consecutive pitches from the same at-bat. The 376 pairs cover two different pitch types, at least one strike, at most 4 inches of separation with 24 ft left, and at least 9 inches of separation at the plate. Blind Mix continues in game order after the pair.
* **V** opens review. Select **Face this exact pitch again** to keep the same release, speed and path. You can still move in the batter’s box. After two pitches from the same season, drag the **Pitch tunnel** slider to compare the ball centers and milliseconds remaining at the same distance from the plate. The chart uses the catcher’s view. Try **24 ft** and then **0 ft** to see which pitches separate late.

The offline library contains 17,502 regular-season pitches from [Baseball Savant](https://baseballsavant.mlb.com/statcast_search). These are the seasons as recorded, including late-career performances. The adjustable Hall of Fame profiles remain available separately.

| Tracking | Pitchers | Playable pitches |
| --- | --- | ---: |
| 2008 PITCHf/x | Randy Johnson, Pedro Martínez, Greg Maddux, Mariano Rivera, Tom Glavine, Roy Halladay, Trevor Hoffman | 12,669 |
| 2024 Statcast | Paul Skenes, Tarik Skubal | 4,833 |

The [CSV importer](scripts/savant_seasons.py) keeps the release coordinates, fitted velocity and acceleration, plate coordinates, movement and available spin, extension, effective speed and arm angle for each pitch. It skips incomplete or unclassified records, pitchouts, intentional balls and throws that would hit the ground before the mitt. The simulator extrapolates the fit from the front edge of home plate to the catcher. It models the swing, call and outcome independently.

The 2024 data uses velocity at 50 ft as described in the [CSV documentation](https://baseballsavant.mlb.com/csv-docs). For the 2008 exports the velocity fits the recorded plate position when applied at the supplied release plane, 54.5 ft from the back point of home. Those records assume 6 ft of extension and lack measured spin and arm angle. Missing spin uses an illustrative preset for seams and sound only. The trajectory always follows the fitted acceleration. Review distinguishes Savant’s effective speed from the speed at release, speed at the plate and elapsed flight time.

The importer checks each raw fit against the reported release speed and plate location. The largest plate discrepancy in this library is 0.152 inches. The game distributes that rounding correction over the flight so each ball reaches its published location. This checks consistency with the exported model. It cannot establish the tracking system’s real-world accuracy.

## Pitch lab

1. Choose your window size first. **F** toggles fullscreen. Press **K** or click the right stick.
2. Set **Game width** to the visible width of the game in centimeters, or adjust it until the green line measures 5 cm. Set **Eyes to screen** to your viewing distance. Both start at 60 cm. Recheck the line after changing zoom, window size or display.
3. Choose a **Statcast** delivery to face it at 1×, or choose **Use calibrated view** to keep practicing against your current pitcher. Start each pitch normally. The bumpers or **[** and **]** cycle through the eight tracked deliveries. **P** shows the selected pitch and lets you return to custom pitching. Custom and roster pitches in calibrated view have adjustable extension from 3 to 9 ft.
4. Press **V** after a pitch in any camera. Check the release speed, speed at the plate, flight time, number of frames drawn and longest interval between updates. Long gaps can make a correctly timed pitch look choppy. For smoother playback on a slow computer, try turning off **Show hitter and bat** in **O**.

The calibrated camera looks out from 112 inches behind the front of the plate, 39 inches above the ground. The pitcher’s release, ball, zone and contact point share a perspective projection. A 2.9-inch baseball grows in proportion to inverse depth without a minimum size. With a 1280-pixel-wide view and equal screen width and viewing distance, the 105.5 mph pitch grows from 5.0 to 33.1 pixels across. The grid dims before release and the pitch trail starts off. Adjust both in **O**. A flat screen cannot reproduce binocular depth, a batter’s moving viewpoint, or the time between display refreshes. A narrow field of view can crop the hitter or part of the zone.

The [eight recorded pitches](src/statcast.js) come from the [MLB game feed for September 3, 2024](https://statsapi.mlb.com/api/v1.1/game/746185/feed/live). Each uses its fitted velocity and acceleration, recorded extension and plate coordinates. The 105.5 mph four-seamer left 6.75 ft in front of the rubber and traveled 52.34 ft to the front of the plate in about 357 ms, arriving at 95.2 mph. MLB’s plateTime field for that pitch rounds to 360 ms. Across these eight fits, that field appears to use a common starting distance near 52.72 ft. The game starts its clock at the reconstructed release. The generic pitcher’s build and arm slot are estimates. Seam orientation and spin efficiency are illustrative.

## Ball flight and rendering

In **Behind home plate**, WebGL 2 draws the hitter, uniform, gloves and maple bat in 3D under stadium lighting. The neck extends inside the collar and the helmet moves with the head. The flight chart fades in after the swing so you can see the footwork. Browsers without WebGL 2 use a 2D drawing of the same pose.

All three cameras use a 3D pitcher. Watch the hips open while the shoulders stay closed, the front foot plant, and the throwing elbow lead the hand. The arm slot affects the gather, trunk tilt and arm path. The BP coach uses a smaller lift, shorter stride and lower kick. These are hand-animated delivery styles informed by pitching footage. The tracked data controls ball flight and release location. The pitcher’s individual joint motion is an approximation.

During the windup a browser worker can prepare the first part of the follow-through at 120 poses per second. The game always draws the release and the moving ball directly. If a prepared pose is unavailable, the game draws the pitcher directly as well.

Custom and roster deliveries use a 360 Hz physics simulation. Ball position, apparent size and seam rotation follow the pitch clock from the fingertips to the mitt. A take or miss travels 42 inches beyond the front edge of the plate before the catch sound. A ring then marks the plate crossing. The simulated shutter samples the rotating seams over six milliseconds at game speed. Slow motion shortens the exposure so the stitches become clearer. Keep **Fade guides during pitches** on for a clear view of the approaching ball. Hard mode keeps the aiming reticle visible. On slow WebGL renderers with worker support the game prepares the hitter’s stride during the windup so the pitch can update independently.

The ball leaves the bat on the next live frame. The first 120 ms of a hit run at the simulated exit speed before long flights gradually speed up. Short grounders skip and roll after first touching the dirt. The ball trail follows the simulated height and distance. The camera fits the arc between contact and the catch, landing point or fence. On a caught ball, the chart shows the catch location and the projected carry to the ground. On narrow displays it pans toward the hit and returns to home plate.

**Foul balls** can skip down the line, pop up, deflect sideways or travel back toward the camera. On low shots, follow the shadow to judge whether the ball is inside the chalk. The corner chart tracks the bounce and the direction of travel even after a ball leaves the picture. A foul's projected carry is measured to first ground contact in open space. The simulation does not model a catcher, net or seating collisions.

## Review and save

After each delivery, open **Flight & replay**. The chart shows the pitch or batted ball, with a strike-zone or spray view. The overhead diamond shows direction relative to both foul lines. Foul replays show the first 150 ms off the bat at quarter speed, then smoothly return to real time. Old replays keep the scoring model used when they were saved. Use **Record replay & save video** in a browser that supports canvas recording. The export uses game audio when enabled. It never records a microphone, camera or desktop. Replays are rebuilt from the stored pitch and swing parameters, so the score stays unchanged.

The current pitch log, running count, totals and previous session summaries use local browser storage. Starting a new session archives the totals and clears individual replays. Download any clips you want to keep first. Progress is specific to the browser and website address. When storage is blocked, the game can still run in memory.

## Delivery study

Press **R** or **D-pad ↑** and open **Delivery study**. The first frame shows the ball at the fingertips. **Play** runs the full delivery at quarter speed. Use the speed button for half speed or real time. Pause and move the slider in 5 ms steps. **Release** jumps to zero. Change pitchers to compare poses at the same time relative to release.

Choose **Side view** and press **Plant** to pause as the front cleat settles on the mound. The green dot marks the landing ankle and the blue dot tracks the back ankle. **Stride** measures from the rubber to the front ankle at plant. **Ankle gap** shows the changing distance between the ankles along the line toward home plate. Both measurements come from the animation. Switch to **Home plate** to see the same instant from behind the hitter.

The study uses the listed height, throwing hand, default slot and first pitch in each arsenal. It follows your windup setting. It leaves the batting drill and the next hidden pitch alone until you choose **Face**. The same delivery plays in practice, with your pitch settings and camera. New saved pitches keep their delivery for replay.

Choose **Phil Niekro** and **View knuckleball grip** to inspect the curled fingertips and supporting thumb. Drag the hand or rotate it with the slider. The grip is based on Dan Blewett’s technique demonstration. Niekro’s game footage does not establish his exact finger placement.

Choose **Mariano Rivera** and **View cutter grip** to see the off-center finger placement from his demonstration. The far side of the ball and the finger motion at release are inferred. Both grip views preserve the delivery clock when you return.

Each motion in the study was keyed by hand from supplied game footage. For example, watch the overhead pump in Ryan’s Houston windup, the wide release and low back foot in Johnson’s delivery, and the much earlier return to a fielding stance in Rivera’s stretch. The simulator uses a common 3D player model. Depth, obscured joints, portions before a broadcast cut and the return to the rubber are estimates. The original video is outside the game. The 5 ms steps describe the simulation clock. The source videos have coarser frame intervals.

## Simulation assumptions

- Gravity, drag, spin-induced lift and low-spin flutter determine the simulated pitch path. Standard cameras keep the original 54.5 ft simulated distance. Calibrated simulation and tracked pitches use 60.5 ft minus 17 inches of plate depth and the release extension. The 17 × 24 inch zone is centered 30 inches above the ground.
- Historical pitch mixes are illustrative prime-career estimates. The pitcher model supports selectable size, throwing hand and arm slot. The eight fictional Double-A profiles add command and spin variability.
- Contact and fielding outcomes are estimates based on timing, barrel placement, bat speed, attack angle, pitch velocity, projected flight and generic defenders. An uncaught drive in the gap can earn a triple if an estimated runner beats the outfield relay to third. The foul lines at 45° either side of center are fair.
- The park has 330–398 ft fences. A home run requires the entire ball to cross above the 8 ft fence in fair territory. Carry measures projected distance to first ground contact. Drives that strike the wall show distance to the fence instead. Baserunners and team scoring are outside this batting drill.
- The swing travel budget is 120 ms in simulation time. At half speed that gives you 240 ms of real time. Long flights are compressed in live play. Replays slow down the incoming pitch, hold the impact briefly and show the full flight. Fence clearance is shown at the crossing.

## Source and tests

Use Node.js 22.12 or later. Run `npm ci`, then `npm run dev` for development. Run `npm run pages` to refresh `docs/index.html` for publishing. Run `npm test` for unit tests, `npm run build` to rebuild the standalone file, and `npm run preview` for the production preview. Both servers use port 3000.

For a browser smoke test after building, run `node checks/play.mjs` with a Playwright Chromium installation, or set `CHROMIUM_PATH` to a local Chromium executable. This test uses simulated controller events on a nested project URL. Set `PAGES_URL` to the served build and run `node checks/hitter.mjs` to check 3D rendering, left and right batter placement and the Canvas fallback. Run `node checks/eyes.mjs` to check both first-person grips and the bat-only setting during a swing. Run `node checks/fouls.mjs` to verify live foul travel, the count and slow replay. Run `node checks/recognition.mjs` to check pitch comparisons, controller navigation and Blind Mix. Run `node checks/keyboard.mjs`, `node checks/profiles.mjs`, `node checks/pages.mjs` and `node checks/umpire.mjs` for keyboard play, pitcher selection, layouts, spoken calls and replay counts.

Run `node checks/box.mjs` to check batter positioning and saved replays. Run `node checks/study.mjs` to exercise the delivery viewer and roster controls. Run `node checks/delivery.mjs` to compare the pitcher’s motion with and without a worker. Run `node checks/calibration.mjs` against the served build to compare canvas positions and radii with the tracking fit on the browser clock. It also checks the calibrated contact frame, recorded timings, controller input and replay persistence.

Run `node checks/seasons.mjs` with `PAGES_URL` set to a served build to check offline practice, hidden pitches, single-type drills, the tunnel and exact repeats. To regenerate [the embedded season data](src/seasons.json), run `python3 scripts/savant_seasons.py --cache /tmp/batterbox-csv`. This reuses local files named `<pitcher ID>-<year>.csv` and downloads missing exports with curl. The normal build already includes the data.

The build embeds font and icon license notices in the page. The stadium artwork is included in the source package.
