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

function glove(c, arm, angle, squeeze) {
  c.save()
  c.translate(arm.x, arm.y)
  c.rotate(angle)
  // Even when viewed down the shaft, the fist retains thickness. Offset
  // the palms to opposite sides of the handle as their projections overlap.
  c.scale(arm.s * (0.68 + 0.32 * squeeze), arm.s)
  c.translate(0, (arm.trail ? 1 : -1) * 15 * (1 - squeeze))
  const back = shade(c, -39, 39, leather)
  const deep = shade(c, -25, 43, navy)
  paint(c,'M-43 12 Q-50 -8 -41 -22 Q-37 -35 -24 -30 Q-18 -41 -6 -35 Q1 -43 13 -38 Q25 -45 36 -35 Q45 -30 45 -13 L39 11 Q34 34 13 37 L-12 39 Q-33 39 -43 12Z',back,outline,2.4)

  // Four articulated knuckles. The trailing hand curls its fingers toward
  // the eye; the lead hand shows the backs of the fingers and metacarpals.
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(-32 + 21*i, i === 0 ? 7 : i === 1 ? 2 : 0)
    c.rotate((i - 1.5) * .045)
    const pad = shade(c, -40, 15, leather)
    paint(c,'M-10 7 Q-14 -15 -9 -32 Q-4 -42 6 -36 Q14 -30 10 -11 L9 6 Q0 16 -10 7Z',pad,'#253958',1.6)
    paint(c,'M-8 -32 Q-12 -18 -10 5 L-5 5 Q-8 -12 -8 -32 M7 -35 Q13 -26 10 8 L6 7 Q9 -16 7 -35','#2439576e')
    paint(c,'M-8 -23 Q1 -30 9 -23 L8 -13 Q3 -20 -9 -14Z',deep)
    paint(c,'M-8 -28 Q1 -35 8 -28 M-6 -9 Q2 -12 7 -7',null,'#fffbe5c7',2)
    if (arm.trail) {
      paint(c,'M-9 -2 Q-1 -7 9 -2 L8 15 Q0 24 -9 13Z',back,'#485675',1.5)
      paint(c,'M-7 8 Q0 6 6 10',null,'#435774',1.4)
    }
    c.restore()
  }
  if (arm.trail) {
    paint(c,'M42 -9 Q52 -1 42 16 L25 32 L-1 37 Q-16 30 -9 19 Q8 16 17 4 Q21 0 28 2Z',back,outline,2)
    paint(c,'M-6 23 Q8 22 23 7 L32 9 L21 20 Q1 33 -5 30Z',deep)
    paint(c,'M40 -5 Q46 6 40 10 M13 18 L18 26',null,'#ffdfae',2)
  } else {
    paint(c,'M-43 -6 Q-14 -15 2 -10 L29 -14 Q47 -10 41 10 L21 32 Q-19 47 -41 18Z',back)
    paint(c,'M-40 4 Q-28 8 -9 5 L18 -3 L37 -6 Q30 12 10 21 L-21 33 Q-40 29 -40 4Z',deep)
    paint(c,'M-24 22 L-7 6 L5 3 L-10 20Z M-5 17 L8 4 L19 1 L5 14Z','#ecf3f9')
    paint(c,'M-41 -3 Q-15 -1 26 -9 M-19 35 Q14 25 25 15',null,'#5a6b83',1.6)
    paint(c,'M33 -17 Q49 -19 49 -5 Q41 16 28 21 L21 17 Q35 1 33 -17Z',back,'#19273b',1.5)
  }
  paint(c,'M-43 6 Q-49 -8 -39 -23 Q-33 -29 -25 -28 M-18 -33 L-10 -35 M0 -36 L7 -37 M26 -37 L32 -35',null,'#ffc277',2.8)
  c.restore()
}

export function grip(c, pose, w, h, side, front) {
  const { x, y, a, len } = pose
  const units = pose.handScale ? pose.handScale * 23 : len / 33
  const hands = pose.hands ?? [2.5, 6.4].map(inches => ({
    x: x + Math.sin(a) * inches * len / 33,
    y: y - Math.cos(a) * inches * len / 33,
    units
  }))
  const span = Math.hypot(hands[1].x - hands[0].x, hands[1].y - hands[0].y)
  const squeeze = clamp(span / (1.95 * (hands[0].units + hands[1].units)), 0, 1)
  const turn = pose.turn ?? 0
  const angle = Math.atan2(-Math.cos(a), -side * Math.sin(a))
  const arms = hands.map((hand, i) => {
    const px = side < 0 ? hand.x : w - hand.x
    const room = Math.max(0, Math.min(px, h - hand.y))
    return {
      x: px, y: hand.y, s: hand.units / 22, trail: i === 1,
      theta: i === 1 ? 1.18 - turn * .32 : .29 + turn * .29,
      reach: hand.units * 10.7 + room * (i === 1 ? .30 : .27)
    }
  })
  if (arms.every(arm => arm.x < -58*arm.s || arm.y > h + 58*arm.s)) return
  c.save()
  if (side > 0) { c.translate(w, 0); c.scale(-1, 1) }
  c.lineJoin = c.lineCap = 'round'
  if (front) {
    // The batsman's top hand is nearer during the load. The lower hand
    // occludes it after the wrists turn over in the follow-through.
    if (pose.depth >= 0) arms.reverse()
    for (const arm of arms) glove(c, arm, angle, squeeze)
  } else {
    for (const arm of arms.reverse()) {
      sleeve(c, arm, h)
      wrist(c, arm)
    }
  }
  c.restore()
}
