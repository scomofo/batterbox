// Eight Statcast pitches from 2024-09-03, MLB game 746185.
// https://statsapi.mlb.com/api/v1.1/game/746185/feed/live
// Find playId under liveData.plays.allPlays[].playEvents[]. pitchData supplies
// speeds, extension, plateTime, breaks and the trajectory fit. Plate is pX/pZ,
// origin, velocity and acceleration are in MLB's x/y/z order (ft, ft/s, ft/s²).
// armSlot and stature are approximate rig settings fitted to the release
// location. They do not drive the trajectory or identify a specific player.
const measurements = [
  {
    key: 'r-ff', id: 'four-seam', hand: 'R', playId: 'e4a75789-fdcf-43ce-b203-4b299f8f25e4',
    mph: 105.5, plateMph: 95.2, extension: 6.747049030912374, plateTime: 0.3596120149217459,
    rpm: 2432, spinDirection: 228, breakHorizontal: 12.2, breakVerticalInduced: 13.7,
    plate: [0.5594376505672285, 1.654467338425236], origin: [-1.630630148, 50.000661986, 5.085927935],
    velocity: [9.677411537, -153.078880202, -8.284026996], acceleration: [-18.60479347, 42.387453061, -12.200531172],
    armSlot: 52, stature: 0.912,
  },
  {
    key: 'l-ff', id: 'four-seam', hand: 'L', playId: '57451a9c-fd51-47a3-b2f3-50bc49a240a5',
    mph: 93.7, plateMph: 85.9, extension: 6.393867201363763, plateTime: 0.40136537164472763,
    rpm: 2192, spinDirection: 152, breakHorizontal: -10.1, breakVerticalInduced: 19.1,
    plate: [-0.018862467646050825, 2.6043260329458686], origin: [1.10877558, 50.004787561, 5.9508604],
    velocity: [-5.194705645, -136.321456973, -6.974247994], acceleration: [11.622918336, 29.177038019, -11.005486857],
    armSlot: 72, stature: 0.991,
  },
  {
    key: 'r-si', id: 'sinker', hand: 'R', playId: '815bffbe-5921-4282-8a3d-e8eeba932940',
    mph: 95.1, plateMph: 87.3, extension: 6.489745481994744, plateTime: 0.3962396865031881,
    rpm: 2155, spinDirection: 224, breakHorizontal: 16.3, breakVerticalInduced: 3.6,
    plate: [0.08225531576082035, 1.7671203079170854], origin: [-2.376612984, 50.004749822, 5.210534087],
    velocity: [10.321257516, -138.081796099, -4.348034999], acceleration: [-19.712806509, 29.940123807, -27.561745153],
    armSlot: 32, stature: 1.029,
  },
  {
    key: 'r-fc', id: 'cutter', hand: 'R', playId: 'ad2ebd18-7df5-47ac-ab0e-a0922bcfd780',
    mph: 90.0, plateMph: 84.0, extension: 6.65541307281869, plateTime: 0.4146153687891432,
    rpm: 2289, spinDirection: 166, breakHorizontal: -6.5, breakVerticalInduced: 5.6,
    plate: [0.4055315898507183, 2.5819122162207764], origin: [-1.008065389, 50.004163657, 5.519806602],
    velocity: [2.57143082, -131.195546209, -2.602943404], acceleration: [5.832405608, 22.984610866, -26.430708933],
    armSlot: 74, stature: 0.9,
  },
  {
    key: 'l-sl', id: 'slider', hand: 'L', playId: 'c8be76bc-2e7c-4fa1-8436-e3dda4c54f04',
    mph: 85.4, plateMph: 79.3, extension: 6.4286164422650875, plateTime: 0.4388634854757272,
    rpm: 2447, spinDirection: 317, breakHorizontal: 3.5, breakVerticalInduced: -5.0,
    plate: [-0.3099662069328454, 2.1798747447235227], origin: [1.228771315, 50.001056405, 6.076961862],
    velocity: [-3.300289508, -124.478551101, -2.232111243], acceleration: [-2.42473325, 23.378789433, -36.339045495],
    armSlot: 70, stature: 0.991,
  },
  {
    key: 'r-st', id: 'sweeper', hand: 'R', playId: '6be946b4-d68f-498d-900d-e96c501e805d',
    mph: 84.7, plateMph: 77.7, extension: 6.212281555436473, plateTime: 0.4450737534283493,
    rpm: 2402, spinDirection: 54, breakHorizontal: -15.8, breakVerticalInduced: -0.7,
    plate: [-1.1863253912057452, 1.5535354330583304], origin: [-2.718104168, 50.005976384, 5.223698356],
    velocity: [0.994220729, -123.368808064, -2.221802653], acceleration: [13.245896589, 26.013952783, -32.516520435],
    armSlot: 31, stature: 1.035,
  },
  {
    key: 'l-cu', id: 'curveball', hand: 'L', playId: 'ede65b9f-957c-47dc-a9a2-cbab460a84b0',
    mph: 76.0, plateMph: 70.3, extension: 6.2883159867715674, plateTime: 0.49661691987020395,
    rpm: 2340, spinDirection: 330, breakHorizontal: 7.1, breakVerticalInduced: -16.9,
    plate: [0.470250369600468, 1.2872636486072702], origin: [1.256464209, 50.002489508, 6.250911828],
    velocity: [-0.631424679, -110.637472357, -0.759148502], acceleration: [-4.701659039, 21.252513242, -43.734001673],
    armSlot: 72, stature: 1.006,
  },
  {
    key: 'l-ch', id: 'changeup', hand: 'L', playId: 'b729d340-31bc-42da-a961-8120e4fb0664',
    mph: 85.3, plateMph: 79.0, extension: 6.308806852572945, plateTime: 0.43880431764133077,
    rpm: 1779, spinDirection: 147, breakHorizontal: -12.8, breakVerticalInduced: 9.1,
    plate: [0.670640974789309, 3.2366005344937268], origin: [1.226019429, 50.002927204, 5.971784346],
    velocity: [-3.77050102, -124.233573289, -1.866382412], acceleration: [11.841052815, 21.979363691, -24.04427006],
    armSlot: 69, stature: 0.976,
  },
]

const FRONT = 17 / 12 // feet from the back point of the plate
const wrap = angle => (angle % 360 + 360) % 360

function flightFit(release,target,duration,ax,ay,az){
  // Express the quadratic through both endpoints with the fitted acceleration.
  // This pins the plate location exactly despite rounding in the source without
  // snapping the last frame. Continue the same curve to the catcher's mitt.
  function position(t) {
    if (t <= 0) return { ...release }
    const u = t / duration
    const bend = t * (t - duration) / 2
    return {
      x: (1 - u) * release.x + u * target.x + 12 * ax * bend,
      y: (1 - u) * release.y + u * target.y + 12 * az * bend,
      z: (1 - u) * release.z + ay * bend,
    }
  }
  const across = (target.x - release.x) / (12 * duration) + ax * duration / 2
  const up = (target.y - release.y) / (12 * duration) + az * duration / 2
  const depth = -release.z / duration + ay * duration / 2
  const approachAngle = Math.atan2(-up, Math.hypot(across, depth)) * 180 / Math.PI
  const plateMph = Math.hypot(across,up,depth) * 3600 / 5280
  return { position, approachAngle, plateMph }
}

function reconstruct(row) {
  const { key, id, playId, hand, mph, plateMph, rpm, extension, plateTime, armSlot, stature } = row
  const [x, y, z] = row.origin
  const [vx, vy, vz] = row.velocity
  const [ax, ay, az] = row.acceleration
  // MLB y decreases toward home. Solve the incoming root of
  // y + vy*t + ay*t²/2 = depth from the tracking origin near 50 feet.
  function timeAt(depth) {
    const d = depth - y
    return 2 * d / (vy - Math.sqrt(vy * vy + 2 * ay * d))
  }
  const handDepth = 60.5 - extension
  const start = timeAt(handDepth)
  // For this feed plateTime corresponds to a common start ~52.72 ft from
  // the front. Use the pitch's actual extension for the playable interval.
  const duration = timeAt(FRONT) - start
  const release = {
    x: 12 * (x + start * (vx + start * ax / 2)),
    y: 12 * (z + start * (vz + start * az / 2)) - 30,
    z: handDepth - FRONT,
  }
  const target = { x: row.plate[0] * 12, y: row.plate[1] * 12 - 30 }

  const {position,approachAngle}=flightFit(release,target,duration,ax,ay,az)
  // Convert MLB's spin angle (180° backspin) and horizontal break sign to
  // the game's clockwise-from-up, catcher-looking-out convention.
  const effectiveAxis = wrap(180 - row.spinDirection)
  const axis = wrap((hand === 'L' ? -1 : 1) * effectiveAxis + 55 - armSlot)
  const metadata = {
    key, trackId: key, playId, id, hand, mph, plateMph, rpm, extension, plateTime, duration,
    armSlot, stature, axis, effectiveAxis, release, target, approachAngle,
    breakX: -row.breakHorizontal, breakY: row.breakVerticalInduced,
  }
  return { metadata, position }
}

const fits = measurements.map(reconstruct)
export const TRACKED = fits.map(fit => fit.metadata)

// Keep the measured trajectory independent of manual tuning and restore it
// from just trackId in a replay. Only the unreported spin efficiency used
// to illustrate seam rotation comes from the matching pitch preset.
export function trackedPitch(key, presets) {
  const fit = fits.find(entry => entry.metadata.key === key)
  if (!fit) return null
  const { metadata, position } = fit
  const preset = presets.find(p => p.id === metadata.id)
  return {
    ...preset, ...metadata, release: { ...metadata.release }, target: { ...metadata.target },
    seed: .5, contactModel: 3, position,
  }
}

// Savant exports use feet from the back point of home plate. The tested
// 2008 PITCHf/x rows use v0 at the supplied release plane. Statcast rows
// use v0 at 50 ft. The importer validates both against the published plate
// coordinates before we apply the small rounding correction in flightFit.
export function savantPitch(row,presets){
  const {id,hand,mph,x,y,z,px,pz,vy,ax,ay,az,moveX,moveZ,spin,spinAxis,arm,stature,rubber}=row
  const preset=presets.find(p=>p.id===id)
  const origin=row.reference==='50ft'?50:y
  const timeAt=depth=>2*(depth-origin)/(vy-Math.sqrt(vy*vy+2*ay*(depth-origin)))
  const duration=timeAt(FRONT)-timeAt(y)
  const release={x:12*x,y:12*z-30,z:y-FRONT}
  const target={x:12*px,y:12*pz-30}
  const fit=flightFit(release,target,duration,ax,ay,az)
  // Spin and the thrower’s slot affect appearance only. A missing
  // spin observation is never used to infer movement or shown as measured.
  const slot=Math.atan2(12*z-10-46*stature,Math.max(1,Math.abs(x*12)-rubber-6*stature))
  const estimated=slot*180/Math.PI
  const base=row.slotEstimate??estimated
  // Center the variation on this season's typical release. Changing
  // the stance on the rubber should not bias every estimated slot.
  const offset=estimated-(row.slotCenter??base)
  const armSlot=arm??Math.max(-30,Math.round(base+6*Math.tanh(offset/22)))
  const effectiveAxis=wrap(spinAxis==null?Math.atan2(moveX,moveZ)*180/Math.PI:180-spinAxis)
  const axis=wrap((hand==='L'?-1:1)*effectiveAxis+55-armSlot)
  return {
    ...preset,...fit,hand,mph,armSlot,stature,release,target,duration,
    extension:row.extension,breakX:12*moveX,breakY:12*moveZ,
    rpm:spin??preset.rpm,effectiveAxis,axis,savant:row,motion:row.motion,
    seed:((row.game*13+row.ab*17+row.no*71)%997)/997,contactModel:3,
  }
}
