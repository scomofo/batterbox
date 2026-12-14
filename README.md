# BatterBox

[Play on GitHub Pages](https://scomofo.github.io/batterbox/)

BatterBox runs in a browser. The entire playable release is in [docs/index.html](docs/index.html), including the stadium, game code, fonts, and icons. It needs no backend, API key or player installation.

## Host on GitHub Pages

1. Put the built file from `dist/index.html` at the root of a GitHub Pages publishing branch as `index.html`. If keeping all source files in the same repository, another option is to copy the built file into `docs/index.html` and use `/docs` as the publishing folder.
2. Open the repository’s **Settings → Pages**, choose **Deploy from a branch**, then choose the branch and publishing folder. Save.
3. Use the HTTPS Pages link in a current browser. The file supports a repository subpath. Use the top-level browser tab for controller access.

## Play

Click the field to enable audio. Connect a standard controller and press a button. The green dot beside Controls indicates browser detection.

| Action | Xbox | PlayStation | Keyboard or mouse |
| --- | --- | --- | --- |
| Start or repeat pitch | A | ✕ | Enter |
| Swing | RT | R2 | Space or click the field |
| Switch Simple and Hard | LT | L2 | D |
| Hard mode aim | Left stick | Left stick | Mouse or arrows |
| Hard mode attack angle | Right stick up or down | Right stick up or down | Hold W or S |
| Blind Mix | B | ○ | B |
| Pitch settings | X | □ | P |
| Session stats | Y | △ | Click Session Stats |
| Pitcher profiles | D-pad up | D-pad up | R |
| Pitch recognition guide | D-pad down | D-pad down | G |
| Cycle manual pitch | LB or RB | L1 or R1 | Click the pitch name |
| Practice settings | Menu | Options | Gear icon |

In menus, move between controls with the D-pad, adjust with left or right, select with A or ✕ and exit with B or ○. On a touch screen, use the field to drag the reticle and tap Swing.

**Simple** tracks the pitch for you within reach. Start the swing about 120 ms before contact at normal speed. **Hard** lets you steer the barrel and adjust the swing path through contact. Use Practice settings to switch batting sides, adjust bat speed, reduce pitch playback speed, or turn on auto pitch.

Click **Custom RHP** to choose a profile. Profiles use Blind Mix by default. The simulator prepares a hidden batch of 24 pitches. Each pitch is identified after delivery. Selecting a pitch name switches to manual practice. Choose the custom pitcher to access all 17 pitches. Use the sliders beside the pitch name to adjust speed, RPM, spin axis, arm slot, throwing hand, body size, and location. The mixed location setting includes pitches outside the strike zone.

## Review and save

After each delivery, open **Flight & replay**. The chart shows the pitch or batted ball, with a strike-zone or spray view. Use **Record replay & save video** in a browser that supports canvas recording. The export uses game audio when enabled. It never records a microphone, camera or desktop. Replays are rebuilt from the stored pitch and swing parameters, so the score stays unchanged.

The current pitch log, running count, totals and previous session summaries use local browser storage. Starting a new session archives the totals and clears individual replays. Download any clips you want to keep first. Progress is specific to the browser and website address. When storage is blocked, the game can still run in memory.

## Simulation assumptions

- Gravity, drag, spin-induced lift and low-spin flutter determine the pitch path. The release is 54.5 ft from the plate. The 17 × 24 inch zone is centered 30 inches above the ground.
- Historical pitch mixes are illustrative prime-career estimates. The delivery uses a generic animated pitcher with selectable size, throwing hand and arm slot. The eight fictional Double-A profiles add command and spin variability.
- Contact and fielding outcomes are estimates based on timing, barrel placement, bat speed, attack angle, pitch velocity, projected flight and generic defenders. Carry is measured to first ground contact. The park has 330–398 ft fences. Baserunners and team scoring are outside this batting drill.
- The swing travel budget is 120 ms in simulation time. At half speed that gives you 240 ms of real time. The on-field flight after contact is compressed. Review shows the modeled flight time.

## Source and tests

Use Node.js 22.12 or later. Run `npm ci`, then `npm run dev` for development. Run `npm run pages` to refresh `docs/index.html` for publishing. Run `npm test` for unit tests, `npm run build` to rebuild the standalone file, and `npm run preview` for the production preview. Both servers use port 3000.

For a browser smoke test after building, run `node checks/play.mjs` with a Playwright Chromium installation, or set `CHROMIUM_PATH` to a local Chromium executable. This test uses simulated controller events on a nested project URL.

The build embeds font and icon license notices in the page. The stadium artwork is included in the source package.
