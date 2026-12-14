// Figure coordinates are 200 units tall, anchored at the pitching rubber.
// Throwing direction is toward the viewer; screen left is the pitcher's right.
import { releasePoint as physicalRelease } from './physics.js';

const DEG = Math.PI / 180;
const slotAngle = angle => Math.min(90, Math.max(-30, angle));
export function releasePoint(leftHanded = false, armSlot = 55) {
  const {x,y} = physicalRelease(leftHanded ? 'L' : 'R',armSlot);
  return {x:x/72, y:-(y+30)/72};
}

// Time in seconds relative to release. Pose keys are in projection, so a
// foreshortened arm or leg can pass in front of the body during delivery.
const body = [
  // t      hip       shoulders   tilt  turn    head offset
  [-1,       0,  91,    0, 39,      1, -.10,      0, -39],
  [-.86,    -4,  93,   -4, 41,      1, -.22,     -1, -39],
  [-.62,   -14,  88,  -15, 36,     -1, -.82,     -2, -39],
  [-.46,   -14,  89,  -15, 37,     -2, -.96,     -2, -39],
  [-.30,   -10,  96,  -16, 44,     -5, -.88,     -4, -39],
  [-.18,    -2, 103,  -12, 52,     -4, -.54,     -3, -38],
  [-.105,    3, 105,   -6, 58,     -1, -.25,      1, -38],
  [-.054,    6, 108,    1, 66,      3, -.06,      4, -38],
  [0,        7, 111,    6, 76,      4,  .13,      6, -37],
  [.055,     9, 112,    9, 83,      2,  .49,      7, -34],
  [.16,     11, 110,   15, 93,     -4,  .75,      7, -29],
  [.29,     12, 108,   15, 89,     -3,  .58,      4, -31],
  [.53,      8, 102,    7, 63,     -1,  .25,      1, -38],
  [.86,      2,  95,    1, 44,      0,  .07,      0, -39],
  [1.4,      0,  91,    0, 39,      1, -.10,      0, -39],
];

const legs = [
  // t      drive knee, ankle, roll   lead knee, ankle, roll
  [-1,      -16,140, -18,191,  0,      13,141,  20,192,  0],
  [-.86,    -17,141, -18,191,  0,      12,141,  19,191,  0],
  [-.73,    -19,138, -18,191,  0,     -13,114,   3,165, 34],
  [-.60,    -21,138, -18,191,  0,     -40, 82, -26,131, 59],
  [-.49,    -21,139, -18,191,  0,     -46, 75, -35,124, 66],
  [-.37,    -23,141, -18,191,  0,     -34, 94, -25,143, 57],
  [-.245,   -26,147, -18,191,  0,      -4,121,  -7,167, 34],
  [-.14,    -24,150, -18,191,  0,      12,150,  13,195,  9],
  [-.10,    -22,151, -18,190, -6,      16,156,  17,201,  0],
  [0,       -18,148, -23,180,-44,      18,158,  17,201,  0],
  [.083,    -26,134, -49,147,-61,      18,157,  17,201,  0],
  [.16,     -28,121, -65,110,-28,      17,155,  17,201,  0],
  [.26,     -25,119, -60,101, -2,      17,154,  17,201,  0],
  [.41,     -22,129, -55,136,-31,      16,152,  17,201,  0],
  [.61,     -16,144, -28,185,-36,      14,149,  17,201,  0],
  [.78,     -14,145, -18,191,  0,      14,144,  17,201,  0],
  [1.1,     -14,142, -18,191,  0,      14,141,  18,191,  0],
  [1.4,     -16,140, -18,191,  0,      13,141,  20,192,  0],
];

const arms = [
  // t      arm elbow, fingers,  glove elbow, pocket, rotation
  [-1,       -27, 69, -5, 50,       28, 68,   4, 47, -24],
  [-.86,     -31, 71,-10, 53,       22, 70,  -1, 50, -28],
  [-.62,     -39, 64,-32, 42,        0, 60, -24, 39, -34],
  [-.48,     -40, 62,-36, 39,       -2, 60, -28, 36, -36],
  [-.38,     -44, 70,-36, 55,        2, 66, -24, 52, -35],
  [-.30,     -52, 72,-57,100,       13, 67,   3, 62, -18],
  [-.22,     -62, 65,-89, 81,       29, 52,  29, 42,  39],
  [-.15,     -60, 55,-85, 33,       32, 51,  35, 37,  56],
  [-.10,     -57, 51,-69, 16,       34, 64,  29, 51,  23],
  [-.05,     -51, 43,-63, 22,       39, 81,  24, 69, -13],
  [-.02,     -45, 38,-63,  9,       43, 91,  24, 76, -33],
  [0,        -41, 39,-65,  4,       43, 98,  23, 82, -58],
  [.028,     -24, 66,-32, 43,       41,100,  24, 87, -69],
  [.062,       2,100, 18,116,       36,109,  22, 94, -78],
  [.14,       30,118, 53,143,       35,115,  27,100, -74],
  [.235,      28,120, 45,149,       33,118,  29,103, -60],
  [.385,       1,113, 10,149,       37,113,  37,121, -39],
  [.6,       -20, 91,-27,126,       38, 88,  44,117, -57],
  [.91,      -24, 75,-26,110,       30, 76,  32,104, -99],
  [1.18,     -25, 73,-17, 88,       28, 74,  16, 80, -49],
  [1.4,      -27, 69, -5, 50,       28, 68,   4, 47, -24],
];

// Cubic Hermite interpolation, with flat tangents where motion reverses.
function pose(keys, t) {
  let i = 1;
  while (keys[i][0] < t) i++;
  const a = keys[i - 2] || keys[i - 1], b = keys[i - 1], c = keys[i], d = keys[i + 1] || c;
  const dt = c[0] - b[0], u = (t - b[0]) / dt, v = 1 - u;
  return b.slice(1).map((p, j) => {
    j++;
    const delta = c[j] - p;
    const m = delta * (p - a[j]) > 0 ? (c[j] - a[j]) / (c[0] - a[0]) : 0;
    const n = delta * (d[j] - c[j]) > 0 ? (d[j] - p) / (d[0] - b[0]) : 0;
    return p + delta * u * u * (3 - 2 * u) + u * v * dt * (v * m - u * n);
  });
}

const navy = '#0a142c';
const shade = '#16233e';
const warm = '#ffe1aa';
const shirt = ['#ffb469','#fff3ce','#f7f4e8','#c6c9d5','#7f8499','#454f6a'];
const fabric = ['#ffbc6e','#596078','#24334f','#182945','#0c1832','#060b1c'];
const skin = ['#ffb365','#e49557','#b26948','#834537','#542d2f','#39202a'];
const leather = ['#ffbb67','#bb6936','#834127','#532719','#30161c','#1d1016'];

// Reuse the static art across frames. Dynamic outlines pass a Path2D directly.
const paths = new Map();
function ink(c, shape, color, line, weight=1) {
  let p = shape;
  if (typeof shape === 'string') {
    if (!paths.has(shape)) paths.set(shape, new Path2D(shape));
    p = paths.get(shape);
  }
  if (color) { c.fillStyle = color; c.fill(p); }
  if (line) { c.lineWidth = weight; c.strokeStyle = line; c.stroke(p); }
}
function oval(c, x, y, rx, ry, color) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function lit(c, radius, colors, light) {
  const g = c.createLinearGradient(-radius * light, 0, radius * light, 0);
  [0,.09,.34,.64,.87,1].forEach((p,i)=>g.addColorStop(p,colors[i]));
  return g;
}

// Rotate the local y-axis along a segment while keeping the sunset rim
// on the world-space lit side. Segment length is expressed in local units.
function segment(c, x, y, endX, endY, light, draw) {
  const dx = endX - x, dy = endY - y;
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(-dx,dy));
  draw(Math.max(1, Math.hypot(dx,dy)), light * dy - .55 * dx >= 0 ? 1 : -1);
  c.restore();
}

function shoe(c, x, y, roll, side, light) {
  c.save();
  c.translate(x, y);
  c.rotate(roll * DEG);
  c.scale(side < 0 ? -1 : .81 + .19 * Math.abs(roll)/66, 1);
  ink(c,'M-5 -4 Q0 -6 5 -3 L9 0 Q17 1 16 6 Q15 9 3 9 L-6 8 Q-8 3 -5 -4Z',lit(c,10,fabric,light * side),navy,.9);
  ink(c,'M-6 5 Q7 8 16 4 L16 6 Q11 9 -6 7Z M2 -2 Q6 2 12 1 L6 3Z','#dbd9d4');
  ink(c,'M-4 8 L-4 9 M6 8 L6 9 M12 8 L12 9',null,navy,1.8);
  ink(c,'M3 0 L6 -1 M5 1.8 L8 .8',null,'#e6e6ed',.8);
  c.restore();
}

function leg(c, px, py, kneeX, kneeY, ankleX, ankleY, roll, side, light) {
  segment(c,kneeX,kneeY,ankleX,ankleY,light,(h,l) => {
    c.scale(1,h/50);
    ink(c,'M-7 -3 Q-9 8 -7 17 Q-5 35 -5 50 Q0 53 5 50 Q5 37 7 23 Q9 10 7 -3Z',lit(c,8,fabric,l),navy,.6);
    ink(c,'M-7 20 Q0 22 7 20 M-7 24 Q0 26 7 24',null,'#eee2d5',1.4);
    ink(c,'M-8 -2 Q-10 1 -8 8 L-9 11 L-8 15 Q0 19 8 15 L9 9 L8 0 Q0 -11 -8 -2Z',lit(c,9,shirt,l));
    ink(c,'M-9 6 Q-4 9 6 5 L-7 11 L0 10 L-8 14Z M-8 14 Q-4 17 8 14 L8 17 Q0 19 -8 16Z','#16234155');
    c.scale(side,1);
    ink(c,'M6 -3 Q8 2 6 8 L6 15',null,shade,1);
  });
  shoe(c,ankleX,ankleY,roll,side,light);
  segment(c,px,py,kneeX,kneeY,light,(h,l) => {
    c.scale(1,h/50);
    ink(c,'M-10 0 Q-11 -10 0 -10 Q10 -10 11 0 Q13 14 10 28 L10 36 L9 43 Q12 46 8 52 Q0 57 -8 52 L-10 48 L-9 43 Q-12 39 -10 35 L-12 16Z',lit(c,12,shirt,l));
    c.scale(side,1);
    ink(c,'M9 -3 Q13 14 9 33 L9 39 L7 44 L8 49',null,'#25304a',1.5);
    ink(c,'M-9 4 L6 12 L-5 11 L4 16 L-10 12Z M-10 35 L3 39 L-6 38 L-10 41Z M10 33 L-3 41 L9 37Z M9 42 Q5 46 -5 46 L8 47 L2 51 L10 48Z','#22304b50');
    ink(c,'M-8 32 L1 37 M-8 44 Q-3 46 1 44',null,'#fffcebaa',1.4);
  });
}

function head(c, x, y, turn, light, nod) {
  c.save();
  c.translate(x,y);
  c.scale(1.04,1.07);
  c.rotate(turn * .06);
  ink(c,'M-9 9 Q-11 20 -7 24 L-2 28 L3 28 L8 24 L10 12Z',lit(c,10,skin,light), '#34232b',.65);
  ink(c,'M-9 15 L-11 14 L-11 18 L-9 20 L-8 20 M9 16 L11 14 L11 18 L9 20 L8 20',lit(c,11,skin,light));
  ink(c,'M-10 10 L-8 20 L-7 15 L6 15 L8 19 L10 12Z M-8 18 L-6 22 L-3 24 L3 24 L7 21 L8 17 L7 24 L3 28 L-2 28 L-7 24Z','#231b25aa');
  c.translate(0,nod);
  ink(c,'M-9 12 L9 12 L8 18 L2 20 L0 17 L-2 20 L-9 17Z','#26101cbd');
  ink(c,'M-6 16 L-2 17 M2 17 L6 16 M-2 24 L3 24',null,'#291522',1.2);
  ink(c,'M-6 17 L-3 17.5 M2.8 17.5 L6 17',null,'#ffe2b863',.85);
  oval(c,-4,17.5,.72,.72,navy);
  oval(c,4,17.5,.72,.72,navy);
  ink(c,'M-8 17 L-6 20 L-4 19 L-6 22Z M-1 17 L-2 21 L1 21Z M-2 25 L1 25 L0 26Z','#ffad73a8');
  ink(c,'M-10.5 13 Q-12 4 -6 2 Q-2 -.7 6 2 Q12 5 10.5 13 Q2 16 -10.5 13Z',lit(c,11,fabric,light),navy,.85);
  ink(c,'M-10 8 Q-8 -1 1 1 Q-7 2 -10 8Z',warm);
  ink(c,'M-10 12 Q0 8 10 12 L9 15 Q0 13 -10 15Z',navy,'#151829',.75);
  ink(c,'M-9 14 Q0 12 8 14',null,'#b6a294',.65);
  ink(c,'M-2 4 L1 4 L-1 9 L-3.5 9Z M2 4 L3 4 L1 9 L0 9Z','#e5e4dc');
  c.restore();
}

function torso(c, x, y, px, py, tilt, turn, light) {
  const flatten = Math.abs(turn);
  const half = 20 - flatten * 10;
  // Keep the belt at the pelvis as the shoulders rotate over the front leg.
  c.save();
  c.transform(half/20, tilt/20, (px-x)/52, (py-y)/52, x, y);
  c.scale(1+flatten*.5,1);
  ink(c,'M-16 45 Q-20 54 -18 63 L-7 69 L-2 65 L4 69 L18 64 Q20 54 16 45Z',lit(c,18,shirt,light));
  ink(c,'M-17 47 L-17 53 Q0 57 17 53 L17 47Z',lit(c,17,fabric,light));
  ink(c,'M-11 47 L-11 54 M11 47 L11 54',null,'#cbcddd',2);
  ink(c,'M-8 -9 L-20 -5 L-22 4 L-19 24 Q-16 36 -19 41 L-17 43 L-18 47 Q1 52 18 47 L17 43 L19 39 L17 36 L20 17 L22 5 L20 -5 L8 -9Z',lit(c,21,shirt,light));
  ink(c,'M-20 5 L-16 18 L-5 28 L-15 23 L-8 31 L-18 27Z M20 9 L15 22 L4 28 L17 24 L12 33 L18 29Z M-17 31 L4 40 L-14 36 L-6 42 L-18 40Z M18 28 L4 38 L17 33 L9 40 L18 38Z M-17 44 Q-11 47 14 41 L6 46 L17 43 L17 48 Q7 51 -16 48Z','#22304b61');
  ink(c,'M-16 6 L-5 11 L-15 10 L-9 21 L-16 15Z M-11 31 L2 35 L-7 30Z M-17 42 L-7 46 L-15 45Z','#fff8e980');
  c.save();
  c.translate(turn*10,0);
  c.scale(1-.65*flatten,1);
  ink(c,'M-10 -8 Q-10 1 0 9 Q10 1 10 -8Z',navy);
  ink(c,'M-10 -8 Q-10 1 0 9 Q10 1 10 -8 M0 9 L0 47',null,'#414a64',1.1);
  ink(c,'M-3 50 L3 50 L3 54 L-3 54Z',shade,'#a9a7a4',.85);
  for(let i=11; i<49; i+=7) oval(c,0,i,.8,.8,'#f0e6d4');
  // Slashed jersey crest, matching the cap.
  ink(c,'M8 8 L13 8 L8 20 L3 20Z M15 8 L17 8 L12 20 L10 20Z','#16284a');
  c.restore();
  c.restore();
}

function arm(c, sx, sy, ex, ey, hx, hy, light) {
  segment(c,sx,sy,ex,ey,light,(h,l) => {
    ink(c,new Path2D(`M-7 0 H7 L6 ${h} Q0 ${h+9} -6 ${h}Z`),lit(c,7,fabric,l),navy,.5);
    c.scale(1,Math.max(.55,h/34));
    ink(c,'M-9 22 L-10 12 Q-11 -5 -2 -6 Q8 -7 9 8 L10 13 L8 22 Q1 26 -9 22Z',lit(c,10,shirt,l));
    ink(c,'M-10 10 L2 16 L-6 15 L-9 19Z M10 11 L1 17 L8 15 L4 20 L9 18Z M-7 0 L0 9 L-5 6 L0 14 L-8 5Z','#26334c44');
    ink(c,'M-9 19 Q0 23 9 19 M-9 22 Q0 26 8 22',null,shade,1.6);
  });
  segment(c,ex,ey,hx,hy,light,(h,l)=>{
    c.scale(1,h/35);
    ink(c,'M-6 -1 Q0 -9 6 -1 Q8 8 4 22 L4 30 L-4 30 Q-4 21 -6 16 Q-8 6 -6 -1Z',lit(c,7,fabric,l),navy,.6);
    ink(c,'M-6 2 L6 0 M-6 5 L5 3 M-4 25 L4 25',null,'#6e7a9466',1);
  });
}

function glove(c, x, y, angle, light) {
  c.save();
  c.translate(x,y);
  c.rotate(angle*DEG);
  ink(c,'M-6 13 Q-13 9 -13 1 L-13 -7 Q-11 -12 -8 -8 Q-8 -15 -4 -13 Q0 -18 3 -14 Q7 -15 8 -10 L8 -4 Q14 -11 15 -4 Q14 6 9 11 L6 14Z',lit(c,14,leather,light),'#27131b',1.4);
  ink(c,'M-10 -6 Q-9 6 -6 8 M-6 -10 Q-5 2 -3 7 M-2 -13 L1 6 M3 -12 Q9 1 4 9 M7 8 L12 -5',null,'#210d17',1.7);
  ink(c,'M-11 -6 L-9 2 M-7 -9 L-5 3 M-3 -12 L0 3 M2 -12 L4 -4 M8 -4 L11 -6 M7 -1 L11 -3',null,'#f1af6b99',1.2);
  ink(c,'M-6 7 Q0 5 8 7 L6 13 Q1 15 -6 12Z','#30161a','#b07241',.9);
  ink(c,'M-3 9 L4 9 M-2 11 L2 11',null,'#f5c781',1);
  c.restore();
}

function throwingHand(c,x,y,ex,ey,light,t) {
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(x-ex,ey-y));
  ink(c,'M-4 8 Q-8 3 -6 -3 Q-6 -6 -4 -5 L-2 -6 L1 -6 Q6 -6 6 -2 L7 1 L4 8Z',lit(c,6,skin,light),'#4b2729',.65);
  if (t < 0) {
    oval(c,0,0,4.2,4.2,'#fff7df');
    ink(c,'M-5 1 L-3 -4 L-1 -5 M4 2 L5 -1 L4 -4',null,'#c78555',1.6);
  } else {
    ink(c,'M-4 -2 L-3 -8 M-.7 -3 L-.4 -9 M2 -3 L2 -8 M4 -2 L5 -6',null,'#b9724d',1.9);
  }
  c.restore();
}

const ease = x => {
  const u = Math.max(0,Math.min(1,x));
  return u*u*(3-2*u);
};

function shadow(c, driveX, driveY, frontX, frontY, light) {
  const g = c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#251326ba');
  g.addColorStop(.58,'#26142b82');
  g.addColorStop(1,'#21102800');
  c.save();
  c.translate(32*light,200);
  c.transform(85,2*light,0,7,0,0);
  c.fillStyle = g;
  c.fillRect(-1,-1,2,2);
  c.restore();
  if (driveY > 182) oval(c,driveX-4,200,18,2.5,'#1a0b1c7f');
  if (frontY > 182) oval(c,frontX+4,frontY+9,18,2.5,'#1a0b1c7f');
}

export function drawPitcher(c, x, groundY, height, t = -1, leftHanded = false, armSlot = 55) {
  t = Math.max(-1, Math.min(1.4,t));
  const light = leftHanded ? -1 : 1;
  const [px,py,sx,sy,tilt,turn,hx,hy] = pose(body,t);
  const [rkx,rky,rax,ray,rroll,lkx,lky,lax,lay,lroll] = pose(legs,t);
  const [ex,ey,fx,fy,gex,gey,gx,gy,gr] = pose(arms,t);

  // Rotate the throwing chain about the shoulder. A submarine delivery
  // drops the shoulder itself as well as changing the arm angle.
  const slot = slotAngle(armSlot);
  const load = ease(1 - Math.abs(t) / (t < 0 ? .22 : .091));
  const drop = -Math.min(0, slot)*load / 30;
  const angle = (slot-55)*DEG*load;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const half = 20-10*Math.abs(turn);
  const chestX = sx-5*drop, chestY = sy+13*drop;
  const shoulderTilt = tilt-12*drop;
  const armX = chestX-half, armY = chestY-shoulderTilt;
  const offsetX = sx-half, offsetY = sy-tilt;
  const armPoint = (x,y) => [
    armX + dx*(x-offsetX)-dy*(y-offsetY),
    armY + dy*(x-offsetX)+dx*(y-offsetY)
  ];
  const elbow = armPoint(ex,ey);
  const hand = armPoint(fx,fy);
  // Match physical release coordinates exactly even with foreshortening.
  const release = releasePoint(false,slot);
  const snap = ease(1-Math.abs(t)/.017);
  hand[0] += snap*(release.x*200-hand[0]);
  hand[1] += snap*(200+release.y*200-hand[1]);

  c.save();
  c.translate(x,groundY-height);
  c.scale(light*height/200,height/200);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  shadow(c,rax,ray,lax,lay,light);

  leg(c,px-8,py+5,rkx,rky,rax,ray,rroll,-1,light);
  const leadLeg = () => leg(c,px+8,py+5,lkx,lky,lax,lay,lroll,1,light);
  const kneeRaised = lky < py+24;
  if (!kneeRaised) leadLeg();
  torso(c,chestX,chestY,px,py,shoulderTilt,turn,light);
  if (kneeRaised) leadLeg();
  const headX = chestX+hx-7*drop, headY = chestY+hy;
  segment(c,chestX,chestY-4,headX,headY+21,light,(h,l)=>{
    ink(c,new Path2D(`M-7 0 Q0 -9 7 0 L6 ${h} L-6 ${h}Z`),lit(c,8,skin,l));
    ink(c,new Path2D(`M-6 ${h} L-7 0 L6 ${h}Z`),'#180e1b96');
  });
  head(c,headX,headY,turn,light,Math.max(0,sy-68)*.08);
  const throwArm = () => {
    arm(c,armX,armY,...elbow,...hand,light);
    throwingHand(c,...hand,...elbow,light,t);
  };
  const acrossBody = t >= .025 && t < .75;
  if(!acrossBody) throwArm();
  arm(c,chestX+half,chestY+shoulderTilt,gex,gey,gx,gy,light);
  glove(c,gx,gy,gr,light);
  if(acrossBody) throwArm();
  c.restore();
}
