# BatterBox roadmap

The first six phases build toward a chance to win the World Series in one half-inning. Phases 7–12 refine how the players, ballparks and replays look in motion. Phases 13–16 add graphics tuning, a customizable hitter, stadium tours and broadcast highlights.

## Phase 3 · Fielding · Complete

Follow an outfielder through the catch or pickup, including rebounds off the wall. The live diamond shows the batter’s progress against a direct throw or relay. Pitch review explains the margin at the bag. The [browser check](checks/outfield.mjs) compares the live play, review and saved replay.

## Phase 4 · Hitting development · Complete

Press **5** after a pitch to [practice the same delivery](README.md#five-swing-drill). Compare your first swing with the next four using contact rate, median timing error and barrel aim at hitting depth. Return to the hidden sequence with your matchup stats intact. The [recorded-pitch check](checks/drill.mjs) and [controller check](checks/drillControls.mjs) cover repeat attempts, interruptions and resuming play.

## Phase 5 · Situational play · Complete

Press **9** to play [four bottom-of-the-ninth situations](README.md#situational-play). Start with a runner on third and one out. Follow each runner and throw on the diamond, then open the pitch log to see why a run counted or why the final out erased it. The [browser check](checks/situations.mjs) covers close plays at home, a double play, a walk, a walk-off grand slam and a pitch in the dirt.

## Phase 6 · Major Moments · First challenge complete

### First challenge — Win Game 7 in the bottom of the 10th

Toronto hosts Los Angeles at Rogers Centre on November 1, 2025. The World Series is tied 3–3. Start the half-inning **tied 4–4, bases empty, nobody out, 0–0 count**. Postseason extra innings have no automatic runner.

Press **7** to open [Major Moments](README.md#major-moments). Lead off left-handed for Toronto against a right-hander who opens with a 91.5 mph cutter. The next two hitters bat right-handed. The game uses original, generic player models and keeps pitch types hidden until review. Your swings and takes determine the count, and the defense reacts to your contact.

- **Recorded pitches** come from the [MLB Game 7 play-by-play](https://statsapi.mlb.com/api/v1/game/813024/playByPlay). The three plate appearances contain 3, 7 and 3 pitches. [Tracking tests](tests/gameSeven.test.js) check all 13 paths, including the low 91.8 mph splitter in the second matchup.
- **Your inning** follows the recorded sequence while the game state matches. Once the count, outs or runners diverge, the game labels subsequent pitches as simulated and draws from the pitcher’s repertoire. Your latest attempt is saved locally for replay.
- **Score the winning run** to take the Series. Three outs with the score tied send the game to the 11th and end the attempt. Retry from the original state at the end of the inning.

The recap compares **What happened in 2025** with **Your result**. Toronto went down in order on a groundout, a strikeout and a flyout. Los Angeles won 5–4 in 11 innings. The [browser check](checks/moments.mjs) plays that inning, wins on a first-pitch home run and resumes an alternate sequence after a reload.

<details>
<summary>Recorded sequence for testing and postgame review</summary>

The count is shown before each pitch. Keep this sequence hidden during play.

| Out count | Pitch | Count | Type | mph | Recorded result |
| --- | --- | --- | --- | ---: | --- |
| 0 | 1 | 0–0 | Cutter | 91.5 | Called strike |
| 0 | 2 | 0–1 | Splitter | 91.3 | Swinging strike |
| 0 | 3 | 0–2 | Splitter | 92.1 | Groundout |
| 1 | 4 | 0–0 | Splitter | 90.4 | Ball |
| 1 | 5 | 1–0 | Splitter | 91.8 | Ball |
| 1 | 6 | 2–0 | Curveball | 78.8 | Ball |
| 1 | 7 | 3–0 | Cutter | 90.7 | Called strike |
| 1 | 8 | 3–1 | Splitter | 90.6 | Called strike |
| 1 | 9 | 3–2 | Splitter | 91.0 | Foul |
| 1 | 10 | 3–2 | Splitter | 92.2 | Swinging strikeout, blocked |
| 2 | 11 | 0–0 | Four-seam fastball | 97.2 | Foul |
| 2 | 12 | 0–1 | Splitter | 92.1 | Ball |
| 2 | 13 | 1–1 | Four-seam fastball | 97.1 | Flyout |

</details>

## Phase 7 · Uniforms and equipment · Complete

Both player renderers use cleaner fabric shading, moving folds, leather and helmet highlights. WebGL filters stitching and bat lettering as the player turns. [Material tests](tests/materials.test.js) cover sampling and surface detail.

## Phase 8 · Player models · Complete

The generic players have more detailed facial contours, a shaped neck and jaw, and changes in forearm and leg muscle definition as they move.

## Phase 9 · Lighting and shadows · Complete

The ground shadows soften with height. The WebGL hitter picks up light from the park on the helmet and equipment, with deeper shadows near overlapping joints. **O → Graphics → Detail** adds extra samples. Auto and Performance keep a lower rendering cost.

## Phase 10 · Player movement · Complete

Press **J** to try the three [batting stances](README.md#batting-stance-and-camera). The hitter gathers over the back leg and steps through the swing. The pitcher settles over the rubber and follows the throw down the slope. [Stance tests](tests/battingStances.test.js) check the poses and contact point.

## Phase 11 · Ballparks · Complete

Switch between Classic, Harbor and Toronto in **O → Ballpark**. Outdoor weather, reacting crowds and live boards are covered by the [ballpark check](checks/ballparks.mjs).

## Phase 12 · Broadcast presentation · Complete

[Replay cameras](README.md#replay-cameras) track a fair ball from either baseline. A walk-off celebration leads into the recap. The [browser check](checks/presentation.mjs) verifies the win is saved before the celebration and repeated viewings leave the score intact.

## Phase 13 · Graphics optimization · Complete

High-density displays use a pixel budget for each graphics mode. The game reduces idle drawing and filters fine uniform trim as it moves. The [graphics check](checks/graphicsBudget.mjs) measures render sizes and compares idle and live frames.

## Phase 14 · Hitter customization · Complete

Press **L** to visit the [locker room](README.md#locker-room). Preview your build, jersey number, skin tone, routine and equipment in two poses. [Player tests](tests/playerStyle.test.js) check equipment and the saved look.

## Phase 15 · Living ballparks · Complete

**O → Stadium flyover** tours all four venues, including Canyon Park. Clouds and moving shadows respond to outdoor conditions. [Park tests](tests/livingParks.test.js) cover the sky, lighting and tour.

## Phase 16 · Broadcast highlights · Complete

Press **I** after contact for a slow-motion highlight. Matchup graphics, crowd reactions and stadium calls follow the play. The [broadcast check](checks/broadcast.mjs) replays a walk-off and the [recording check](checks/highlightRecording.mjs) saves a video with sound and verifies the score.

## Phase 17 · Historical Moments · Complete

Press **7** for [four World Series moments](README.md#major-moments). The 2024 and 2020 challenges add five recorded pitches. The 1993 challenge uses simulated deliveries with the historical count. Each matchup has a separate save and an end-of-inning comparison. The [browser check](checks/history.mjs) plays the new endings and verifies their scorebooks after reload and replay.

## Phase 18 · Career mode · Complete

Press **8** to start [Career](README.md#career). Play nine games with three plate appearances each. Meet tougher pitching with every promotion and collect eight badges. [Season tests](tests/career.test.js) cover scoring, saves and progression. The [browser check](checks/career.mjs) follows a custom hitter from the locker room through the end of the season and into the next.
