// Glove details are drawn at 22 design units per inch. The arm tapers from
// the near sleeve into the projected wrist, independent of barrel length.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const paths = new Map()
function paint(c, d, fill, stroke, width = 1) {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  const path = paths.get(d)
  if (fill) { c.fillStyle = fill; c.fill(path) }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(path) }
}
function shade(c, y0, y1, colors) {
  const gradient = c.createLinearGradient(0, y0, 0, y1)
  for (const [stop, color] of colors) gradient.addColorStop(stop, color)
  return gradient
}

const fabric = [[0,'#050a17'],[.13,'#0b172e'],[.47,'#1c2e4b'],[.79,'#344d73'],
  [.91,'#566783'],[.965,'#33425c'],[1,'#ffc17d']]
const leather = [[0,'#fff3d1'],[.21,'#f9f9fa'],[.55,'#a8b7cf'],[.85,'#71839d'],[1,'#394663']]
const navy = [[0,'#596f94'],[.24,'#263f60'],[.75,'#15253c'],[1,'#0a1226']]
const outline = '#0d1524'

// The upper arm turns at the elbow. Its visible length ends just beyond the
// nearest edge of the view, so a high follow-through still has a bent arm.
function sleeve(c, arm, height) {
  const { x, y, theta, reach, s, trail } = arm
  const ex = x - reach * Math.cos(theta)
  const ey = y + reach * Math.sin(theta)
  const bend = theta + (trail ? -0.37 : 0.34)
  const radius = Math.max(s * 64, reach * 0.18)
  const length = Math.max(radius * 2.6, Math.min(
    (ex + radius * 3) / Math.cos(bend), (height - ey + radius * 3) / Math.sin(bend)
  ))

  c.save()
  c.translate(ex, ey)
  c.rotate(Math.PI - bend)
  c.scale(length / 300, radius / 100)
  paint(c, 'M-42 -40 Q-51 -99 11 -105 C112 -122 201 -224 300 -228 L300 198 C165 196 43 120 5 95 Q-53 69 -42 -40Z',
    shade(c, -199, 177, fabric))
  paint(c, 'M-19 19 Q67 104 246 68 Q125 126 29 96Z M27 -42 Q110 -127 221 -113 Q129 -165 72 -94Z', '#050b1d44')
  paint(c, 'M0 93 C103 127 162 184 300 191', null, '#ffbd7475', 4)
  paint(c, 'M0 82 C130 120 221 106 300 131 M27 -84 Q158 -134 262 -197', null, '#9caecc44', 3)
  paint(c, 'M46 6 Q56 87 98 126 Q57 105 46 6 M65 26 Q102 101 152 123 Q89 102 65 26 M73 -117 Q114 -75 180 -44 Q111 -51 73 -117', '#060c1e5a')
  paint(c, 'M55 25 Q85 95 106 103 M79 43 Q99 70 122 84', null, '#c4d8fe31', 4)
  c.restore()

  c.save()
  c.translate(x, y)
  c.rotate(Math.PI - theta)
  // Distinct wrist and extensor muscle widths. Widen toward the eye.
  const wrist = 30 * s
  const upper = radius * 1.12
  c.beginPath()
  c.moveTo(0, -wrist)
  c.bezierCurveTo(reach*.39, -wrist*.96, reach*.53, -upper*1.19, reach*.95, -upper*.89)
  c.bezierCurveTo(reach*1.13, -upper*.8, reach*1.21, upper*.64, reach*.96, upper*.85)
  c.bezierCurveTo(reach*.71, upper*1.18, reach*.48, wrist*1.31, 0, wrist)
  c.closePath()
  c.fillStyle = shade(c, -upper, upper, fabric)
  c.fill()
  const rim = c.createLinearGradient(0,0,reach,0)
  rim.addColorStop(0,'#e9dbbb21')
  rim.addColorStop(.65,'#ffbc7f96')
  rim.addColorStop(.91,'#d6dbf01d')
  rim.addColorStop(1,'#171a3000')
  c.lineWidth = Math.max(.9, s*2.5)
  c.strokeStyle = rim
  c.stroke()
  c.clip()
  c.scale(reach / 440, upper / 100)
  const cast = c.createLinearGradient(46,0,194,0)
  cast.addColorStop(0,'#0b142aac')
  cast.addColorStop(1,'#07162700')
  c.fillStyle = cast
  c.fillRect(0,-100,200,200)
  paint(c, 'M51 -44 Q151 2 248 -43 Q214 -69 166 -63 Q295 -119 370 -27 Q410 -79 445 -75 L487 -137 H46Z', '#03091b65')
  paint(c, 'M36 38 Q146 29 278 68 Q199 16 36 38 M186 38 Q255 36 387 75 Q307 25 186 38', '#c1d7ff1f')
  // A turned flatlock seam, bunching where fabric meets the wrist and elbow.
  paint(c, 'M53 -11 C170 -19 322 -99 465 -56', null, '#0c182dcc', 4)
  paint(c, 'M55 -9 C170 -17 322 -97 465 -54', null, '#8aa6c74a', 1.7)
  paint(c, 'M333 -92 Q386 -73 412 20 Q374 -59 333 -92 M371 -80 Q434 -63 465 -10 Q422 -39 371 -80 M378 89 Q418 37 454 27 Q408 58 380 96', '#060c21a1')
  paint(c, 'M332 -88 Q386 -50 400 4 M379 84 Q404 52 438 39 M378 -80 Q415 -49 427 -48', null, '#acd0ff4d', 3)
  paint(c, 'M46 40 C211 41 272 118 438 81', null, '#ffc47b91', 5)
  c.restore()

  c.save()
  c.translate(ex, ey)
  c.rotate(Math.PI - theta)
  c.scale(radius, radius)
  const joint = c.createRadialGradient(0, 0, .15, 0, 0, .96)
  joint.addColorStop(0, '#162640')
  joint.addColorStop(1, '#1f325400')
  c.fillStyle = joint
  c.fillRect(-1,-1,2,2)
  paint(c, 'M-.16 .84 Q.31 .61 .65 -.22 Q.56 .49 -.16 .84 M-.16 .46 Q.39 -.15 .32 -.64 Q.42 .1 -.16 .46', '#101c3480')
  paint(c, 'M-.12 .84 Q.32 .61 .64 -.13 M-.22 .43 Q.26 .06 .28 -.32', null, '#b7c5de53', .039)
  c.restore()
}

function wrist(c, arm) {
  c.save()
  c.translate(arm.x, arm.y)
  c.rotate(Math.PI - arm.theta)
  c.scale(arm.s, arm.s)
  const wrap = shade(c, 41, -39, leather)
  // Soft gauntlet: the tab wraps around the heel of the hand.
  paint(c,'M8 -27 Q30 -24 67 -34 L80 -30 Q94 0 77 35 Q57 31 23 34 L-1 17Z',wrap,outline,2)
  paint(c,'M69 -33 Q82 -12 71 33 L30 29 L20 -22Z',shade(c, 33, -33, navy))
  paint(c,'M58 -30 Q74 -21 69 3 L63 23 Q46 31 22 27 L28 -14Z',wrap)
  paint(c,'M53 -24 L63 -18 L58 15 L47 20Z M34 19 L42 -16 L48 -19 L43 17Z','#203c60')
  paint(c,'M79 -29 Q89 -3 77 34 M67 -27 Q76 -6 69 13',null,'#e3eeff99',2)
  paint(c,'M78 -34 Q90 -21 104 2 Q98 -20 78 -34 M88 36 Q110 23 119 3 Q101 24 88 36','#07101e9e')
  paint(c,'M86 30 Q96 21 99 13 M99 29 Q112 24 119 8',null,'#9bb5d563',2)
  c.restore()
}

// Positive local X always runs from the knob toward the barrel. The palm
// normal determines which side of the shaft the fingertips curl around.
// The two wrists stay opposed through contact, even on a steep swing.
export function gripPose(pose, w, h, side) {
  const { x, y, a, len } = pose
  const units = pose.handScale ? pose.handScale * 23 : len / 33
  const hands = pose.hands ?? [2.5, 6.4].map(d => ({
    x: x + Math.sin(a) * d * len / 33,
    y: y - Math.cos(a) * d * len / 33,
    units
  }))
  const span = Math.hypot(hands[1].x - hands[0].x, hands[1].y - hands[0].y)
  const squeeze = clamp(span / (1.95 * (hands[0].units + hands[1].units)), 0, 1)
  const turn = pose.wristRoll ?? 0
  const angle = Math.atan2(-Math.cos(a), -side * Math.sin(a))
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const arms = hands.map((hand, i) => {
    const trail = i === 1
    const palm = trail ? -1 : 1
    const s = hand.units / 22
    const centerX = side < 0 ? hand.x : w - hand.x
    const centerY = hand.y
    // Forearms run to the heel of each glove, not the shaft center.
    // At extension the hands rotate as a pair about the handle.
    const along = s * (-17 + 7*turn) * squeeze
    const normal = -palm * s * (23 + 8*(1-squeeze)) * Math.cos(turn*1.44)
    const px = centerX + cos*along - sin*normal
    const py = centerY + sin*along + cos*normal
    const room = Math.max(0, Math.min(px, h - py))
    return {
      x:px, y:py, centerX, centerY, s, trail, palm,
      hand: (side < 0) === trail ? 'R' : 'L',
      theta:trail ? 1.01 - turn*.39 : .20 + turn*.62,
      reach:hand.units * 11.4 + room*(trail ? .22 : .24)
    }
  })
  return { arms, angle, squeeze, turn, knobInFront:pose.depth>19 }
}

// Dorsal glove padding is above the lead hand. The four bent fingertips
// reappear below the handle, shortest at the pinky beside the knob.
function glove(c, arm, {angle, squeeze, turn}) {
  const {s,palm,trail} = arm
  c.save()
  c.translate(arm.centerX,arm.centerY)
  c.rotate(angle)
  c.scale(s*(.54+.46*squeeze),s*palm)
  const exposure = (trail ? 1 : -1) * (.25 - .53*turn)
  const fold = 7*exposure
  const tone = (low,high,shades) => shade(c,trail ? high : low,trail ? low : high,shades)
  const hide = tone(-41,37,[[0,'#ffdda3'],[.09,'#fff8e7'],[.31,'#ececec'],
    [.48,'#c6d1df'],[.73,'#8798ac'],[.93,'#48596f'],[1,'#1b2540']])
  const pads = tone(-38,8,[[0,'#f8d59f'],[.05,'#8597ac'],[.28,'#33496a'],[.65,'#15263f'],[1,'#0b1121']])
  // The web between index finger and thumb cups the barrel. Anchor the
  // heel under the gauntlet even when perspective foreshortens the shaft.
  c.translate(0,-7*(1-squeeze))
  paint(c,'M-41 -4 Q-51 -27 -30 -43 Q-9 -50 18 -43 Q39 -40 43 -23 Q49 -13 41 10 C27 23 -30 28 -41 -4Z',hide,outline,2.1)
  const fingers = [
    [-32, -4, .87, .14], [-12, 2, 1, .06], [10, 4, 1.05, -.025], [32, 1, 1, -.11]
  ]
  for (const [at,extra,size,tilt] of fingers) {
    c.save()
    c.translate(at,extra-fold)
    c.rotate(tilt)
    c.scale(size,1+exposure*.55)
    const pad=tone(-9,34,[[0,'#49546a'],[.18,'#939caf'],[.52,'#e6e9e9'],
      [.70,'#f1f1e8'],[.86,'#a3abb4'],[1,'#47546b']])
    paint(c,'M-10 0 Q-8 -8 2 -8 Q10 -7 11 2 L11 17 Q13 30 5 33 Q-3 36 -9 29 Q-13 23 -10 0Z',pad,'#1f2c42',1.6)
    paint(c,'M-10 12 Q-2 17 10 11 L10 16 Q1 22 -10 16Z','#414e658f')
    paint(c,'M-8 19 Q-2 24 7 19 M-7 27 Q-3 31 5 28',null,'#fffaf1b8',1.2)
    paint(c,'M-10 18 Q-6 28 -10 29 M7 1 Q13 17 8 25 L6 10Z','#13284a60')
    c.restore()
  }
  // Light from the sky follows the top of the bat, not the glove flip.
  c.save()
  c.translate(0,-fold)
  paint(c,'M-43 -7 Q-44 -36 -25 -41 Q-6 -48 23 -40 Q39 -34 43 -18 Q39 -9 25 -6 L-12 2 Q-36 3 -43 -7Z',hide)
  paint(c,'M-40 -17 Q-39 -35 -18 -41 L-7 -40 Q13 -45 34 -29 L26 -17 Q10 -7 -18 -4 Q-31 -2 -40 -17Z',pads,'#233452',1.1)
  paint(c,'M-37 -23 Q-25 -40 4 -39 L20 -35 Q-7 -39 -37 -23Z M-28 -10 Q0 -9 20 -23 Q1 -7 -28 -10Z','#e0edff66')
  paint(c,'M-20 -15 L-8 -30 L2 -30 L-10 -16Z M-5 -17 L6 -31 L15 -30 L4 -18Z','#f6f6ed')
  paint(c,'M-43 -5 Q-31 7 -11 4 L6 -1 Q0 7 -22 12 Q-37 12 -43 -5Z','#2a3b52aa')
  c.setLineDash([1.5,3])
  paint(c,'M-40 -12 Q-27 5 9 -9 M-35 -29 Q-11 -47 19 -36',null,'#faf5e5c9',1.2)
  c.setLineDash([])
  c.restore()

  // The thumb crosses the near-side index and middle fingers. Its root
  // stays on the barrel end of each glove, including for lefties.
  c.save()
  c.translate(0,fold*.7)
  c.rotate(.18*turn)
  paint(c,'M38 -21 Q53 -4 39 12 Q29 22 12 25 Q-5 29 -6 17 Q-5 11 4 7Z','#0a142c80')
  const thumb=tone(-21,23,[[0,'#62768f'],[.27,'#b4bfd1'],[.47,'#f9f7ea'],[.65,'#d4dae1'],[.92,'#697991'],[1,'#35435d']])
  paint(c,'M25 -26 Q38 -29 44 -17 Q51 0 34 12 Q26 17 9 21 Q-6 22 -7 12 Q-8 4 5 0 L17 -4 Q29 -12 25 -26Z',thumb,'#23314b',1.9)
  paint(c,'M30 -22 Q42 -21 42 -6 C40 4 25 11 14 14 L11 7 Q33 1 30 -22Z',pads)
  paint(c,'M11 2 Q17 8 16 17 M21 -3 Q24 0 25 6',null,'#495773cb',1.5)
  paint(c,'M-3 10 Q-1 5 8 4 M29 -24 Q38 -24 41 -17 M20 -5 L24 -10',null,'#fff4d9',2)
  c.restore()
  c.restore()
}

export function grip(c, frame, w, h, side, front) {
  const {arms} = frame
  if (arms.every(arm => arm.centerX < -62*arm.s || arm.centerY > h+62*arm.s)) return
  c.save()
  if (side > 0) { c.translate(w,0); c.scale(-1,1) }
  c.lineJoin = c.lineCap = 'round'
  if (front) {
    // Keep the trailing thumb in front through contact. The knob only
    // occludes the top hand as the barrel turns away toward the mound.
    for (const arm of frame.knobInFront ? [arms[1], arms[0]] : arms) glove(c,arm,frame)
  } else {
    for (const arm of arms) {
      sleeve(c,arm,h)
      wrist(c,arm)
    }
  }
  c.restore()
}
