// Start batting practice with a repeatable center-cut fastball. Other
// pitches are available for a change of pace or an optional blind drill.
export const BP_COACH = {
  id: 'bp-coach', name: 'BP Coach', hand: 'R', armSlot: 55,
  pitches: [
    { id: 'four-seam', mph: 60, rpm: 1350, weight: 75 },
    { id: 'changeup', mph: 52, rpm: 1000, weight: 15 },
    { id: 'curveball', mph: 54, rpm: 1550, weight: 10 },
  ],
}

// Illustrative prime-career training profiles. Speeds, spin rates, arm slots
// and usage weights are estimates. Most of these careers predate pitch tracking.
// Listed heights are in inches. The optional 2008 PITCHf/x estimates
// are inches from center toward the throwing side and above plate level.
// See scripts/release_estimates.py for the sample and assumptions.
export const ROSTER = [
  {
    id: 'nolan-ryan', name: 'Nolan Ryan', hand: 'R', armSlot: 68, height: 74, motion: 'ryan',
    cue: 'Watch the glove go overhead. The high leg kick flows into a deep fold over the front knee.',
    pitches: [
      { id: 'four-seam', mph: 99, rpm: 2500, weight: 70 },
      { id: 'curveball', mph: 82, rpm: 2750, weight: 25 },
      { id: 'changeup', mph: 86, rpm: 1750, weight: 5 },
    ],
    note: 'A blazing four-seamer sets up a hard, sharply dropping curve.',
  },
  {
    id: 'pedro-martinez', name: 'Pedro Martínez', hand: 'R', armSlot: 42, height: 71, motion: 'martinez',
    cue: 'Watch the shoulder turn under the raised glove, then follow the back foot as it sweeps across.',
    releaseFit: { lateral: 26.2, height: 61.2, count: 1843 },
    pitches: [
      { id: 'four-seam', mph: 96, rpm: 2450, weight: 39 },
      { id: 'circle-change', mph: 79, rpm: 1550, weight: 28 },
      { id: 'curveball', mph: 77, rpm: 2600, weight: 18 },
      { id: 'two-seam', mph: 94, rpm: 2250, weight: 15 },
    ],
    note: 'A fading circle change comes in 17 mph slower than the four-seamer.',
  },
  {
    id: 'greg-maddux', name: 'Greg Maddux', hand: 'R', armSlot: 43, height: 72, motion: 'maddux',
    cue: 'His hands drop from the cap as the front knee rises. Watch the toe-up stride, low glove and quick return to a fielding stance.',
    releaseFit: { lateral: 32.3, height: 71.4, count: 2494 },
    pitches: [
      { id: 'two-seam', mph: 89, rpm: 2100, weight: 45 },
      { id: 'changeup', mph: 78, rpm: 1600, weight: 25 },
      { id: 'cutter', mph: 86, rpm: 2300, weight: 18 },
      { id: 'curveball', mph: 75, rpm: 2450, weight: 12 },
    ],
    note: 'The two-seamer and cutter break in opposite directions at similar speeds.',
  },
  {
    id: 'mariano-rivera', name: 'Mariano Rivera', hand: 'R', armSlot: 54, height: 74, motion: 'rivera',
    cue: 'From the stretch, the hands separate at the waist. The back foot lands early in a balanced fielding stance.',
    releaseFit: { lateral: 31.9, height: 73.4, count: 969 },
    pitches: [
      { id: 'cutter', mph: 94, rpm: 2550, weight: 88 },
      { id: 'two-seam', mph: 95, rpm: 2200, weight: 12 },
    ],
    note: 'The signature cutter breaks in on lefties, with an occasional two-seamer.',
  },
  {
    id: 'randy-johnson', name: 'Randy Johnson', hand: 'L', armSlot: 27, height: 82, motion: 'johnson',
    cue: 'The hands drop with the lead knee. Look wide for the low left-handed release and the sweeping back foot.',
    releaseFit: { lateral: 27.2, height: 74.5, count: 2538 },
    pitches: [
      { id: 'four-seam', mph: 98, rpm: 2450, weight: 57 },
      { id: 'slider', mph: 88, rpm: 2650, weight: 38 },
      { id: 'splitter', mph: 89, rpm: 1350, weight: 5 },
    ],
    note: 'A low left-handed slot pairs high velocity with a sweeping, hard slider.',
  },
  {
    id: 'sandy-koufax', name: 'Sandy Koufax', hand: 'L', armSlot: 78, height: 74, motion: 'koufax',
    cue: 'Follow the high leg kick into a long glove reach. The arm comes over the top as the back toe stays low.',
    pitches: [
      { id: 'four-seam', mph: 97, rpm: 2500, weight: 63 },
      { id: 'twelve-six', mph: 79, rpm: 2850, weight: 37 },
    ],
    note: 'An overhand fastball and a steep 12–6 curve stretch the zone vertically.',
  },
  {
    id: 'tom-glavine', name: 'Tom Glavine', hand: 'L', armSlot: 48, height: 72, motion: 'glavine',
    cue: 'Notice the knee lift and the straightening front leg. The glove reaches out as the throwing hand trails behind the hip.',
    releaseFit: { lateral: 14.8, height: 79.2, count: 1080 },
    pitches: [
      { id: 'two-seam', mph: 88, rpm: 2050, weight: 37 },
      { id: 'changeup', mph: 77, rpm: 1500, weight: 33 },
      { id: 'four-seam', mph: 90, rpm: 2200, weight: 15 },
      { id: 'slider', mph: 82, rpm: 2350, weight: 10 },
      { id: 'curveball', mph: 73, rpm: 2300, weight: 5 },
    ],
    note: 'Frequent changeups fade away from righties off the two-seam fastball.',
  },
  {
    id: 'roy-halladay', name: 'Roy Halladay', hand: 'R', armSlot: 37, height: 78, motion: 'halladay',
    cue: 'The hands come down as the knee rises. Watch the front foot skim the mound, then sweep forward again.',
    releaseFit: { lateral: 25.9, height: 74.1, count: 3399 },
    pitches: [
      { id: 'sinker', mph: 93, rpm: 2150, weight: 38 },
      { id: 'cutter', mph: 91, rpm: 2450, weight: 32 },
      { id: 'curveball', mph: 79, rpm: 2650, weight: 18 },
      { id: 'splitter', mph: 85, rpm: 1250, weight: 12 },
    ],
    note: 'A sinker and cutter set up a slower curve and a diving splitter.',
  },
  {
    id: 'phil-niekro', name: 'Phil Niekro', hand: 'R', armSlot: 60, height: 73, motion: 'niekro',
    cue: 'Look for hands above the cap, then a toe-up stride. The glove stays low through release before the arms spread wide.',
    pitches: [
      { id: 'knuckleball', mph: 67, rpm: 55, weight: 86 },
      { id: 'four-seam', mph: 81, rpm: 1900, weight: 10 },
      { id: 'curveball', mph: 69, rpm: 2150, weight: 4 },
    ],
    note: 'An unpredictable knuckleball makes even a modest fastball look quick.',
  },
  {
    id: 'bob-gibson', name: 'Bob Gibson', hand: 'R', armSlot: 47, height: 74, motion: 'gibson',
    cue: 'Follow the overhead windup and straightening lead leg. After release the back leg swings across and plants far to the side.',
    pitches: [
      { id: 'four-seam', mph: 96, rpm: 2400, weight: 56 },
      { id: 'slider', mph: 88, rpm: 2550, weight: 34 },
      { id: 'curveball', mph: 81, rpm: 2500, weight: 10 },
    ],
    note: 'A hard slider breaks across the plate 8 mph below the fastball.',
  },
  {
    id: 'bruce-sutter', name: 'Bruce Sutter', hand: 'R', armSlot: 51, height: 74, motion: 'sutter',
    cue: 'Watch the glove rise to his chin, then drop to the belt. A short knee lift gives way to a long, low stride and a fast arm circle.',
    pitches: [
      { id: 'splitter', mph: 84, rpm: 1100, weight: 64 },
      { id: 'four-seam', mph: 90, rpm: 2200, weight: 36 },
    ],
    note: 'A low-spin splitter dips beneath the path of the four-seamer.',
  },
  {
    id: 'carl-hubbell', name: 'Carl Hubbell', hand: 'L', armSlot: 50, height: 72, motion: 'hubbell',
    cue: 'Watch the hands go overhead, then separate below the belt. Follow the long sweep of his left arm across the body.',
    pitches: [
      { id: 'screwball', mph: 76, rpm: 2100, weight: 44 },
      { id: 'four-seam', mph: 87, rpm: 2050, weight: 36 },
      { id: 'curveball', mph: 72, rpm: 2250, weight: 20 },
    ],
    note: 'The left-handed screwball breaks away from righties as the curve bends in.',
  },
  {
    id: 'trevor-hoffman', name: 'Trevor Hoffman', hand: 'R', armSlot: 71, height: 72, motion: 'hoffman',
    cue: 'Watch the glove rise beside his ear. The hands drop and separate late, then the back leg kicks up behind him.',
    releaseFit: { lateral: 9.5, height: 78.1, count: 597 },
    // Feature the changeup in Delivery study. Blind Mix uses the relative
    // frequencies from the 2008 sample, independent of this ordering.
    pitches: [
      { id: 'changeup', mph: 75, rpm: 1610, weight: 26 },
      { id: 'four-seam', mph: 87, rpm: 2350, weight: 49 },
      { id: 'cutter', mph: 85, rpm: 2340, weight: 15 },
      { id: 'slider', mph: 81, rpm: 2190, weight: 9 },
      { id: 'curveball', mph: 73, rpm: 2280, weight: 1 },
    ],
    note: 'Same quick arm, 12 mph off the fastball. Let the changeup travel before committing.',
  },
]

// Fictional Double-A pitchers. Scatter is measured in inches at the plate.
export const AA = [
  {
    id: 'jace-weller', name: 'Jace Weller', hand: 'R', armSlot: 50, size: 'Tall', scatter: 5,
    pitches: [
      { id: 'four-seam', mph: 94, rpm: 2150, weight: 65 },
      { id: 'slider', mph: 83, rpm: 2250, weight: 28 },
      { id: 'changeup', mph: 87, rpm: 1850, weight: 7 },
    ],
    note: 'A lively fastball often misses its spot, and the slider can hang.',
  },
  {
    id: 'kit-navarro', name: 'Kit Navarro', hand: 'L', armSlot: 41, size: 'Short', scatter: 2,
    pitches: [
      { id: 'two-seam', mph: 87, rpm: 1850, weight: 48 },
      { id: 'circle-change', mph: 78, rpm: 1650, weight: 34 },
      { id: 'curveball', mph: 72, rpm: 2050, weight: 18 },
    ],
    note: 'This lefty relies on location and a fading change to get ahead of hitters.',
  },
  {
    id: 'ren-ito', name: 'Ren Ito', hand: 'R', armSlot: 59, size: 'Regular', scatter: 4,
    pitches: [
      { id: 'four-seam', mph: 91, rpm: 2050, weight: 45 },
      { id: 'splitter', mph: 83, rpm: 1150, weight: 37 },
      { id: 'cutter', mph: 86, rpm: 2050, weight: 18 },
    ],
    note: 'Watch for a diving splitter that can finish well below the knees.',
  },
  {
    id: 'emmett-rusk', name: 'Emmett Rusk', hand: 'L', armSlot: 24, size: 'Tall', scatter: 4,
    pitches: [
      { id: 'sinker', mph: 90, rpm: 2000, weight: 56 },
      { id: 'sweeper', mph: 77, rpm: 2350, weight: 44 },
    ],
    note: 'A low release gives the sweeper a wide arc opposite the sinker.',
  },
  {
    id: 'arden-pike', name: 'Arden Pike', hand: 'R', armSlot: 74, size: 'Tall', scatter: 3,
    pitches: [
      { id: 'four-seam', mph: 90, rpm: 2100, weight: 52 },
      { id: 'twelve-six', mph: 73, rpm: 2350, weight: 29 },
      { id: 'changeup', mph: 82, rpm: 1750, weight: 19 },
    ],
    note: 'A slow overhand curve drops 17 mph off an otherwise modest fastball.',
  },
  {
    id: 'dom-valera', name: 'Dom Valera', hand: 'R', armSlot: 5, size: 'Short', scatter: 4,
    pitches: [
      { id: 'sinker', mph: 86, rpm: 1850, weight: 60 },
      { id: 'slider', mph: 76, rpm: 2200, weight: 27 },
      { id: 'changeup', mph: 79, rpm: 1450, weight: 13 },
    ],
    note: 'A sidearm sinker runs in on righties and sets up a slower slider.',
  },
  {
    id: 'leo-bellamy', name: 'Leo Bellamy', hand: 'L', armSlot: 53, size: 'Regular', scatter: 3,
    pitches: [
      { id: 'cutter', mph: 85, rpm: 2150, weight: 39 },
      { id: 'two-seam', mph: 89, rpm: 1950, weight: 32 },
      { id: 'slurve', mph: 76, rpm: 2250, weight: 19 },
      { id: 'changeup', mph: 81, rpm: 1800, weight: 10 },
    ],
    note: 'Two fastballs with subtle movement set up a looping slurve.',
  },
  {
    id: 'nico-aldana', name: 'Nico Aldana', hand: 'R', armSlot: 63, size: 'Regular', scatter: 5,
    pitches: [
      { id: 'four-seam', mph: 93, rpm: 2200, weight: 59 },
      { id: 'knuckle-curve', mph: 79, rpm: 2450, weight: 41 },
    ],
    note: 'An erratic knuckle curve is the only change of pace from the fastball.',
  },
]
