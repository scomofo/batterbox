import { PITCHES, ZONE } from './physics.js'

// Short reads fit on the field. The longer lessons describe the usual
// signatures at preset settings. Changing arm slot or spin can shift them.
export const TIPS = {
  'four-seam': 'Set your timing here. The ball gets big quickly and drops less than a two-seamer.',
  'two-seam': 'Look for fastball pace with a bend toward the throwing arm. Watch the edge it runs toward.',
  sinker: 'Think fastball until you see the arm-side run carry the ball down toward the knees.',
  cutter: 'Stay on fastball time. A short turn toward the glove side can move it off the barrel.',
  slider: 'Look for a firm pitch that bends down and glove side. Check whether it will clear the corner.',
  sweeper: 'Watch the glove-side edge. A wide break can carry a middle strike well off the plate.',
  curveball: 'Read the slower arc, then track the drop and glove-side bend all the way to the zone.',
  'twelve-six': 'Watch how high the ball starts. A steep drop can bring it back into the zone.',
  slurve: 'Follow the long diagonal bend. It sweeps glove side while dropping toward the bottom corner.',
  'knuckle-curve': 'Look for a firm curve with a steep drop. Its arc can closely match a regular curve.',
  changeup: 'Expect fastball timing. If the ball is slow to reach you, wait for the arm-side fade.',
  'circle-change': 'Watch for a delayed arrival with a pronounced arm-side bend and a low finish.',
  splitter: 'Read the bottom of the zone. A firm pitch with little sideways run can dive below it.',
  forkball: 'Look for a slower, deeper dive than a splitter with little sideways movement.',
  screwball: 'Read the direction of the curve. A screwball breaks down toward the throwing arm.',
  knuckleball: 'Watch for slow seam rotation and uneven drift. The next one may flutter a different way.',
  eephus: 'Let the high lob reach its peak. Judge the strike on the way down.',
}

export const LESSONS = {
  'four-seam': {
    early: 'Pick up the ball as it leaves the hand. Learn how quickly it grows against the background.',
    finish: 'Backspin limits the drop. A high pitch can stay above the top rail longer than you expect.',
    compare: 'two-seam',
    difference: 'Both arrive fast. The four-seamer holds its height better and usually runs less toward the throwing arm.',
    drill: 'Take three down the middle. Say “now” as each crosses the plate, then try to match that beat.',
  },
  'two-seam': {
    early: 'Start on fastball time. Picture a straight line from release to the spot you expect it to cross.',
    finish: 'Look for the ball to bend toward the throwing arm as it approaches that spot.',
    compare: 'cutter',
    difference: 'The speeds can overlap. The two-seamer runs arm side and the cutter usually breaks glove side.',
    drill: 'Alternate the two fastballs at half speed. Say “arm” or “glove” as soon as the bend becomes clear.',
  },
  sinker: {
    early: 'Watch for a hard pitch that starts along the same path as a two-seamer.',
    finish: 'Track the bottom rail. The pitch can keep running arm side as it drops below the knees.',
    compare: 'two-seam',
    difference: 'The two can share a speed and direction. A steeper approach to the plate suggests a sinker.',
    drill: 'Set the location to Low. Take two of each and compare the angle at which they enter the zone.',
  },
  cutter: {
    early: 'Expect a fast arrival. Keep your eyes on the ball even if it looks straight halfway home.',
    finish: 'Watch for a small glove-side bend that can turn solid contact into a foul.',
    compare: 'slider',
    difference: 'A cutter usually arrives earlier, stays higher and moves a shorter distance toward the glove.',
    drill: 'Watch three cutters at half speed. Switch to sliders at the same location and compare the drop.',
  },
  slider: {
    early: 'Look for a pitch just off fastball pace, with a lower arc than a big curve.',
    finish: 'Project the diagonal break down and glove side. A pitch aimed at the corner can finish outside.',
    compare: 'curveball',
    difference: 'A slider generally reaches the plate sooner. The curve has a rounder arc and a steeper descent.',
    drill: 'Try Mixed locations. Take five sliders and call “strike” or “ball” before each reaches the plate.',
  },
  sweeper: {
    early: 'Allow a little extra time after release. Watch which side of the zone the ball appears to favor.',
    finish: 'Follow the broad glove-side bend. Even a pitch that starts over the middle can miss wide.',
    compare: 'slider',
    difference: 'The two can drop at a similar angle. The sweeper covers more ground sideways.',
    drill: 'Alternate sweepers and sliders at Center. Compare how far each curves sideways to reach the same spot.',
  },
  curveball: {
    early: 'Look for a slower pitch that seems to hang near release height before turning downward.',
    finish: 'Follow the bend down and glove side. A high start can still lead to a strike.',
    compare: 'twelve-six',
    difference: 'Both drop sharply. Look for the regular curve to move farther toward the glove on the way down.',
    drill: 'Alternate High and Low targets. Take three at each and learn how high a curve can start and still catch the zone.',
  },
  'twelve-six': {
    early: 'Look for a slow arc above the fastball path. Give the ball time to start falling.',
    finish: 'Watch for a steep descent with very little sideways bend, like tracing a clock from twelve to six.',
    compare: 'curveball',
    difference: 'The twelve-six tends to break almost straight down. A conventional curve adds a diagonal turn toward the glove.',
    drill: 'Take three at Low, then three at Below zone. Find the point where the second group starts looking too low.',
  },
  slurve: {
    early: 'Look for a breaking ball that starts on a rounder arc than a slider.',
    finish: 'Track both edges of the zone. The ball sweeps glove side and falls sharply toward the bottom rail.',
    compare: 'sweeper',
    difference: 'The speeds can be close. More downward break during the sideways sweep points to a slurve.',
    drill: 'Use the same target for both pitches. Call “down” or “across” for the movement that catches your eye first.',
  },
  'knuckle-curve': {
    early: 'Read it as a curve first. Look for an early arc even if the pace feels firm.',
    finish: 'Watch for a steep, smooth drop with a little glove-side bend. The ball still spins rapidly.',
    compare: 'curveball',
    difference: 'A knuckle curve can arrive a little sooner with less sweep. The two shapes often overlap.',
    drill: 'Take two of each at Center. Try to call the arrival time, then check the speed after each pitch.',
  },
  changeup: {
    early: 'Use the pitcher’s fastball as a clock. The ball can look familiar yet stay small a beat longer.',
    finish: 'Wait for the slower arrival. The ball tends to fade arm side and finish below the fastball path.',
    compare: 'four-seam',
    difference: 'The time gap is the strongest clue. A four-seamer reaches you sooner and usually has less arm-side bend.',
    drill: 'Time three fastballs, then take three changeups. Say “now” on the fastball beat and watch how much flight remains.',
  },
  'circle-change': {
    early: 'Watch for the same delay you see on a changeup. Start tracking the arm-side edge early.',
    finish: 'As the ball fades toward the throwing arm, follow its descent to see if it stays above the knees.',
    compare: 'changeup',
    difference: 'Speeds often overlap. A larger arm-side bend with a steeper finish suggests the circle change.',
    drill: 'Take two of each at Low. Review the horizontal movement to see which one faded farther.',
  },
  splitter: {
    early: 'Look for a firm pitch on a fairly straight path. Judge its pace against the fastball.',
    finish: 'Watch the gap between the ball and the bottom rail close quickly as the pitch dives.',
    compare: 'changeup',
    difference: 'Both can fool your timing. The splitter usually shows less arm-side fade and a more vertical finish.',
    drill: 'Alternate Low and Below zone. Swing only when you expect the splitter to clear the bottom rail.',
  },
  forkball: {
    early: 'Expect a slower arrival than a splitter. Watch for a higher arc on the way to the same target.',
    finish: 'Follow the deep drop with little sideways bend. A low start makes this one easy to chase.',
    compare: 'splitter',
    difference: 'The forkball gives you longer to wait and typically arrives at a steeper downward angle.',
    drill: 'Take three splitters and three forkballs at Center. Count how often your predicted arrival comes early.',
  },
  screwball: {
    early: 'Look for a slow, rounded arc. Pick out the pitcher’s throwing side before the ball begins to turn.',
    finish: 'Follow the break down and toward the throwing arm. Watch for a strike that bends back over the edge.',
    compare: 'curveball',
    difference: 'Both can drop at a similar angle. The screwball bends arm side and the curve bends glove side.',
    drill: 'Alternate screwballs and curves. Call the direction of break early, then switch pitching hands and repeat.',
  },
  knuckleball: {
    early: 'Expect a slower pace. If you can see the seams, look for very little rotation.',
    finish: 'Keep tracking to the plate. The drift may change direction, and some pitches barely flutter at all.',
    compare: 'curveball',
    difference: 'A slow curve usually follows a smooth bend. Knuckleball movement can vary from one throw to the next.',
    drill: 'Set Center and half speed. Take five knuckleballs and compare the paths to the same spot.',
  },
  eephus: {
    early: 'Look for a lob that climbs well above the usual release path and takes an unusually long time to peak.',
    finish: 'Wait through the top of the arc. The ball drops very steeply as it approaches the plate.',
    compare: 'twelve-six',
    difference: 'Both can fall nearly straight down. The eephus climbs higher and takes much longer to get home.',
    drill: 'Take two lobs at full speed. Say “peak” at the top and “plate” at arrival before trying a swing.',
  },
}

// Measured movement takes precedence over typical cues on a tuned pitch.
export function movementRead(p){
  const side=Math.abs(p.breakX)<.5?'little side break':
    Math.abs(p.breakX).toFixed(1)+'″ break '+(p.breakX<0?'left':'right')
  return Math.round(p.duration*1000)+' ms to plate · '+side
}

export function pitchCue(p,r){
  if(r.swung&&!r.inZone&&!r.contact){
    const {x,y}=p.target
    const edge=Math.abs(y)-ZONE.height/2>Math.abs(x)-ZONE.width/2?(y<0?'bottom':'top'):(x<0?'left':'right')
    return 'That one missed the '+edge+' edge. Take the next one and call ball or strike before it crosses.'
  }
  const preset=PITCHES.find(entry=>entry.id===p.id)
  const rotation=(p.axis-preset.axis+p.armSlot-55+540)%360-180
  if(Math.abs(rotation)>14||Math.abs(p.mph-preset.mph)>7||
      Math.abs(p.rpm-preset.rpm)>500||p.efficiency!==preset.efficiency){
    const vertical=Math.abs(p.breakY)<1?'dropped about as much as gravity alone':
      (p.breakY>0?'dropped less':'dropped more')+' than gravity alone'
    return 'This pitch '+vertical+'. Track its height against the top and bottom of the zone.'
  }
  return TIPS[p.id]
}
