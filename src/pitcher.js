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
  // The pelvis starts down the mound while the shoulders stay closed.
  // The chest only turns over the front leg after the foot is braced.
  [-.62,   -16,  88,  -18, 36,     -2, -.84,      0, -39],
  [-.47,   -17,  91,  -19, 39,     -3, -.98,      0, -39],
  [-.32,   -11,  99,  -19, 47,     -6, -.92,     -2, -39],
  [-.20,    -2, 106,  -15, 54,     -7, -.71,     -1, -38],
  [-.134,    3, 109,  -10, 58,     -5, -.53,      2, -38],
  [-.081,    6, 110,   -5, 62,     -1, -.21,      6, -38],
  [-.041,    7, 111,    1, 68,      3,  .02,      8, -38],
  [0,        7, 111,    6, 76,      4,  .13,      7, -37],
  [.055,    10, 110,   13, 85,      1,  .56,      8, -33],
  [.158,    13, 107,   22, 94,     -6,  .86,      8, -26],
  [.235,    14, 106,   24, 91,     -6,  .83,      6, -28],
  [.36,     14, 103,   18, 78,     -4,  .61,      3, -33],
  [.53,      9, 100,    8, 61,     -3,  .33,      0, -38],
  [.71,      1, 101,   -3, 55,      0,  .10,     -1, -38],
  [.95,     -2,  94,   -4, 43,      2, -.03,      1, -39],
  [1.4,      0,  91,    0, 39,      1, -.10,      0, -39],
];

const legs = [
  // t      drive knee, ankle, roll   lead knee, ankle, roll
  [-1,      -16,140, -18,191,  0,      13,141,  20,192,  0],
  [-.86,    -17,141, -18,191,  0,      12,141,  19,191,  0],
  [-.73,    -19,138, -18,191,  0,     -10,111,   4,161, 31],
  [-.60,    -20,138, -18,191,  0,     -41, 78, -26,126, 62],
  [-.505,   -20,139, -18,191,  0,     -48, 68, -34,116, 71],
  [-.40,    -22,142, -18,191,  0,     -37, 80, -29,130, 63],
  [-.30,    -25,145, -18,191,  0,     -13,110, -12,154, 46],
  [-.22,    -26,148, -18,191,  0,       7,133,  11,172, 27],
  [-.141,   -24,151, -18,191,  0,      15,151,  17,198,  5],
  [-.122,   -23,152, -18,189, -8,      17,155,  17,201,  0],
  [-.06,    -20,153, -19,185,-26,      17,159,  17,201,  0],
  [0,       -17,147, -24,177,-48,      17,157,  17,201,  0],
  [.083,    -23,129, -52,137,-67,      17,155,  17,201,  0],
  [.16,     -24,116, -66,103,-49,      17,153,  17,201,  0],
  [.22,     -23,117, -62, 94,-36,      17,152,  17,201,  0],
  [.33,     -20,123, -57,111,-41,      16,151,  17,201,  0],
  [.46,     -15,136, -47,151,-56,      15,150,  17,201,  0],
  [.57,     -15,146, -27,186,-28,      14,150,  17,201,  0],
  [.66,     -19,148, -20,191,  0,      14,151,  17,201,  0],
  [.83,     -19,144, -20,191,  0,      14,145,  17,201,  0],
  [.99,     -18,142, -20,191,  0,      15,141,  20,185, 21],
  [1.14,    -17,142, -19,191,  0,      14,141,  20,192,  0],
  [1.4,     -16,140, -18,191,  0,      13,141,  20,192,  0],
];

// A batting coach rocks into a small step, with the back foot skimming
// the dirt on the follow-through. Both motions plant before the release.
const coachLegs = [
  legs[0],legs[1],
  [-.68,    -21,139, -18,191,  0,       2,137,  14,185, 13],
  [-.48,    -22,139, -18,191,  0,      -7,122,   1,169, 24],
  [-.30,    -23,144, -18,191,  0,      -1,130,   4,177, 21],
  [-.15,    -23,150, -18,191,  0,      11,150,  12,195,  7],
  [-.10,    -22,151, -18,190, -6,      16,156,  17,201,  0],
  [0,       -18,148, -21,184,-30,      18,158,  17,201,  0],
  [.18,     -19,144, -34,168,-44,      17,155,  17,201,  0],
  [.32,     -19,146, -31,173,-40,      16,153,  17,201,  0],
  [.50,     -18,146, -24,189,-11,      14,149,  17,201,  0],
  ...legs.filter(([t])=>t>=.66)
];

const arms = [
  // t      arm elbow, fingers,  glove elbow, pocket, rotation
  [-1,       -27, 69, -5, 50,       28, 68,   4, 47, -24],
  [-.86,     -31, 71,-10, 53,       22, 70,  -1, 50, -28],
  [-.62,     -40, 64,-32, 43,        1, 61, -25, 40, -34],
  [-.48,     -41, 63,-36, 41,        0, 61, -28, 38, -36],
  [-.38,     -43, 69,-36, 56,        3, 67, -25, 53, -35],
  // Separate low. Let the elbow lead as the hands leave the glove, then
  // rotate the forearm up behind it as the landing foot takes the load.
  [-.30,     -51, 74,-53,101,       14, 67,   5, 59, -14],
  [-.22,     -59, 72,-85, 91,       27, 52,  34, 39,  38],
  [-.15,     -61, 62,-93, 54,       32, 52,  41, 39,  50],
  [-.117,    -60, 55,-84, 30,       35, 61,  38, 48,  26],
  [-.082,    -57, 47,-72, 15,       37, 74,  31, 65,   3],
  [-.052,    -53, 42,-74, 21,       40, 87,  24, 78, -25],
  [-.023,    -48, 39,-74, 12,       43, 96,  19, 87, -48],
  [-.010,    -44, 39,-70,  5,       43, 99,  17, 91, -55],
  [0,        -41, 39,-65,  4,       43,101,  17, 93, -58],
  [.028,     -20, 65,-27, 42,       43,106,  19, 97, -69],
  [.062,       5, 99, 22,117,       41,111,  23,102, -78],
  [.14,       35,116, 60,141,       41,115,  31,110, -74],
  [.22,       36,118, 50,150,       43,117,  35,112, -66],
  [.34,       14,114, 20,148,       46,110,  43,120, -51],
  [.52,      -19, 92,-32,123,       42, 88,  49,114, -77],
  [.675,     -29, 85,-39,116,       31, 87,  38,114,-115],
  [.91,      -28, 75,-28,108,       27, 76,  32,104,-107],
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
const shirt = ['#ffb057','#fff0ce','#dfdfea','#afbace','#6e7895','#343f5e'];
const warmup = ['#ffc677','#90b6c9','#3376a0','#1c436d','#142842','#0d1732'];
const fabric = ['#ffae64','#616d8c','#263751','#142442','#08142c','#050919'];
const skin = ['#ffb365','#dd9058','#a55c40','#733728','#4c2423','#2f1720'];
const leather = ['#ffac59','#ac572a','#743116','#542212','#301819','#170d16'];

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

// Soft light and occlusion in local space, including foreshortened shadows.
function falloff(c, x, y, rx, ry, color, opacity = 1, slope = 0) {
  if (opacity <= 0) return;
  c.save();
  c.globalAlpha *= opacity;
  c.transform(rx,slope,0,ry,x,y);
  const gradient = c.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color);
  gradient.addColorStop(.42,color+'9c');
  gradient.addColorStop(1,color+'00');
  c.fillStyle = gradient;
  c.fillRect(-1,-1,2,2);
  c.restore();
}
// Interpolate toward sky fill as a limb rotates across the direction of
// the sunlight. A binary light direction causes a flash at the top of the arc.
const ramps = new Map();
for (const palette of [shirt, warmup, fabric, skin, leather]) {
  const channels = palette.map(color => color.slice(1).match(/../g).map(v => parseInt(v,16)));
  ramps.set(palette, Array.from({length:17}, (_, step) => channels.map((color,i) => {
    const fill = channels[[4,3,2,2,3,4][i]];
    const rgb = color.map((v,j) => Math.round(fill[j] + step / 16 * (v - fill[j])));
    return 'rgb(' + rgb.join(',') + ')';
  })));
}
function lit(c, radius, colors, light) {
  const r = light < 0 ? -radius : radius;
  const g = c.createLinearGradient(-r, 0, r, 0);
  const ramp = ramps.get(colors)[Math.round(16 * Math.min(1, Math.abs(light)))];
  [0,.08,.31,.65,.91,1].forEach((p,i)=>g.addColorStop(p,ramp[i]));
  return g;
}

// Rotate the local y-axis along a segment while keeping the sunset rim
// on the world-space lit side. Segment length is expressed in local units.
function segment(c, x, y, endX, endY, light, draw) {
  const dx = endX - x, dy = endY - y;
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(-dx,dy));
  const length = Math.max(1, Math.hypot(dx,dy));
  draw(length, (light * dy - .55 * dx) / length);
  c.restore();
}

function shoe(c, x, y, roll, side, light) {
  c.save();
  c.translate(x, y);
  c.rotate(roll * DEG);
  c.scale(side < 0 ? -1 : .81 + .19 * Math.abs(roll)/66, 1);
  ink(c,'M-6 -5 Q-2 -2 4 -5 L9 -.5 C16 1 18 4 15 7 Q8 9 3 8 L-6 8 Q-9 4 -6 -5Z',lit(c,15,fabric,light * side),navy,.6);
  ink(c,'M-7 4 Q0 6 3 5 Q10 6 16 4 L16 6 Q11 9 3 7 L-6 7Z M-6 -1 L2 3 L-5 2Z','#c2c9d4');
  ink(c,'M-5 7 L-5 9 M6 8 L6 9 M12 7 L12 9',null,navy,1.9);
  ink(c,'M3 -2 L5.5 -3 M4 -.8 L7 -1.5 M5 1 L8 0 M6 2 L9 1',null,'#e9e5dd',.75);
  ink(c,'M8 3 Q12 1 15 3 M-6 5 L0 6',null,'#fff3cea0',.8);
  c.restore();
}

function leg(c, px, py, kneeX, kneeY, ankleX, ankleY, roll, side, light) {
  segment(c,kneeX,kneeY,ankleX,ankleY,light,(h,l) => {
    c.scale(1,h/50);
    ink(c,'M-7 -3 Q-10 8 -8 20 C-6 33 -4 39 -5 49 Q0 52 5 49 Q5 37 7 24 Q10 10 7 -3Z',lit(c,8,fabric,l),navy,.4);
    ink(c,'M-8 13 L8 12 L8 21 Q-3 18 -8 24Z M-6 29 Q-4 37 4 43 L-4 42Z','#050c2182');
    ink(c,'M-7.5 21 Q0 23 7.5 21 M-7 24 Q0 26 7 24',null,'#d6d5d4',1.15);
    ink(c,'M-5 42 Q0 44 5 42 M-4 45 Q0 44 4 46 M-4 38 L3 41',null,'#95a5c151',.82);
    ink(c,'M-8 -2 Q-10 1 -8 8 L-9 11 L-8 15 Q0 19 8 15 L9 9 L8 0 Q0 -11 -8 -2Z',lit(c,9,shirt,l));
    ink(c,'M-9 6 Q-4 9 6 5 L-7 11 L0 10 L-8 14Z M-8 13 Q-4 17 8 13 L8 17 Q0 20 -8 16Z','#16234177');
    ink(c,'M-8 11 Q-3 8 5 8 M-8 13 Q-4 15 4 13',null,'#fff4da8e',.95);
    c.scale(side,1);
    ink(c,'M6 -3 Q8 2 6 8 L6 15',null,shade,1);
  });
  shoe(c,ankleX,ankleY,roll,side,light);
  segment(c,px,py,kneeX,kneeY,light,(h,l) => {
    c.scale(1,h/50);
    ink(c,'M-10 0 Q-11 -10 0 -10 Q10 -10 11 0 Q13 14 10 28 L10 36 L9 43 Q12 46 8 52 Q0 57 -8 52 L-10 48 L-9 43 Q-11 39 -10 35 Q-11 26 -12 16Z',lit(c,12,shirt,l));
    c.scale(side,1);
    ink(c,'M9 -3 Q13 14 9 33 L9 39 L7 44 L8 49',null,'#25304a',1.5);
    falloff(c,-6,18,6,18,'#192944',.49);
    falloff(c,-5,10,7,11,'#171933',.39);
    falloff(c,1,22,6,14,'#ffecd0',.28,-2);
    falloff(c,0,45,10,5,'#172142',.38,-2);
    falloff(c,2,34,8,11,'#fff2cd',.35);
    ink(c,'M-9 4 Q-2 9 6 12 L-5 11 L4 16 Q-7 12 -10 12Z M-10 35 Q-5 38 3 39 L-6 38 L-10 41Z M10 33 Q5 38 -3 41 L9 37Z M9 42 Q5 46 -5 46 L8 47 L2 51 L10 48Z','#22304b50');
    ink(c,'M-9 18 Q-5 17 2 22 M-10 41 Q-7 39 2 41 M8 30 Q5 34 4 34',null,'#48556d66',.75);
    ink(c,'M-8 32 L1 37 M-8 44 Q-3 46 1 44',null,'#fffcebaa',1.4);
    ink(c,'M-9 18 C-3 18 1 24 7 25 Q-4 23 -8 21Z M9 27 Q5 33 -4 35 L6 30Z M-9 41 Q-2 43 4 39 Q0 43 -9 43Z M-7 48 L7 46 Q-4 50 -7 48Z','#23304b4d');
    ink(c,'M-7 16 Q-1 18 2 21 M8 30 L5 33 M-7 46 L7 45 M6 3 Q8 13 6 25',null,'#fff5d4a1',.72);
  });
}

function head(c, x, y, turn, light, nod) {
  c.save();
  c.translate(x,y);
  c.scale(1.04,1.07);
  c.rotate(turn * .075);
  ink(c,'M-9 8 Q-10 18 -7.1 23 L-4 26 L-1 27.3 L3 27 Q8 25 8.8 18 L9.2 8Z',lit(c,9.5,skin,light));
  ink(c,'M-8 15 Q-13 10 -10 19 L-8 20 M8 15 Q13 10 10 19 L8 20',lit(c,11,skin,light));
  ink(c,'M-10 10 L-8 19 L-7 15 L6 15 L8 19 L10 11Z M-8 17 Q-7 22 -3 23 L2 24 L6 21 L8 17 L7 23 L3 27.5 L-2 27.5 L-7 24Z','#211826ce');

  // Keep the gaze on the plate. Shift the nose slightly with the turn,
  // leaving room between the bill and the eyes during the follow-through.
  c.save();
  c.translate(turn*1.25,nod*.52);
  falloff(c,0,12,11,8,'#090d24',.89);
  falloff(c,-4*light,19,5,3.5,'#ffae61',.52);
  falloff(c,4*light,20,3,4,'#411d1e',.56);
  ink(c,'M-8 12 L9 12 L7 17 L1 18 L-2 18 L-8 16Z','#1a112269');
  ink(c,'M-6 15 L-2 16 M1.8 16 L6 15 M-2.6 22.7 L2 22.9',null,'#261517',1);
  ink(c,'M-5.7 16.5 L-2.4 16.9 M2 17 L5.4 16.5',null,'#edc593',.75);
  oval(c,-3.9,16.8,.69,.8,navy);
  oval(c,3.6,16.8,.69,.8,navy);
  ink(c,'M-8 17 L-5.8 19 L-4 18.3 L-6 21Z M-.9 16 L-2 20 L.5 20.4Z M-2 24 L1 24 L0 25Z','#ffb57387');
  ink(c,'M-2 20 Q-.1 21.8 1.8 20 M-3 22 Q0 21 3 22 M1.7 20 L1 17',null,'#331617b8',.75);
  ink(c,'M-7 19 Q-7 22 -4 24 M-1.3 23.5 L.8 23.6',null,'#ffbc749b',.7);
  c.restore();

  // Six-panel wool cap, raised crown seam, stitched bill and shaded lining.
  c.translate(0,nod*.39);
  ink(c,'M-10.6 12 Q-11 3.3 -6 1.3 Q-1 -1.5 6 1.3 Q11 3 10.4 12 Q0 14 -10.6 12Z',lit(c,11,fabric,light),navy,.6);
  falloff(c,-3*light,4,7,4,'#9ab6da',.25);
  c.save();
  c.scale(light,1);
  ink(c,'M-10 9 Q-11 1 0 0 Q-8 2 -10 9Z',warm);
  ink(c,'M-6 10 Q-6 4 0 .3 M7 11 Q8 4 1 .3 M0 11 L.4 1',null,'#9eaac75c',.54);
  ink(c,'M-10 6 Q-11 11 -10 16 L-9 12Z','#ffc582c9');
  c.restore();
  oval(c,0,.1,1.4,.73,'#20263d');
  ink(c,'M-10 11 Q0 7.8 10 11 L9.3 14 Q0 11 -10 14Z','#11192d','#0b1023',.72);
  ink(c,'M-10 13.4 Q0 10.3 9 13.4',null,'#f3c48a',.64);
  ink(c,'M-2 3 L.6 3 L-1 8.6 L-3.7 8.6Z M2 3 L3.4 3 L1.8 8.6 L.3 8.6Z','#e6e4da');
  c.restore();
}

function torso(c, x, y, px, py, tilt, turn, light, breath, jersey) {
  const flatten = Math.abs(turn);
  const half = 20 - flatten * 10;
  // Keep the belt at the pelvis as the shoulders rotate over the front leg.
  c.save();
  c.transform(half/20, tilt/20, (px-x)/52, (py-y)/52, x, y);
  c.scale(1+flatten*.5,1);
  ink(c,'M-16 45 Q-20 54 -18 62 Q-3 64 0 68 Q5 63 18 62 Q20 54 16 45Z',lit(c,18,shirt,light));
  falloff(c,0,58,16,8,'#141c35',.55);
  ink(c,'M-15 57 Q0 60 1 66 L3 61 L16 57 Q3 59 0 61Z M-2 54 L-2 62 L1 60Z','#2c324f6b');
  ink(c,'M-17 46 L-17 52 Q0 56 17 52 L17 46Z',lit(c,17,fabric,light));
  ink(c,'M-16 53 Q0 56 17 53 M-11 56 L-6 58 M12 56 L7 58',null,'#fcf5e19a',.84);
  ink(c,'M-11 47 L-11 54 M11 47 L11 54',null,'#cbcddd',2);
  ink(c,'M-8 -9 L-20 -5 L-22 4 L-19 24 Q-16 36 -19 41 L-17 43 L-18 47 Q1 52 18 47 L17 43 L19 39 L17 36 L20 17 L22 5 L20 -5 L8 -9Z',lit(c,21,jersey,light));
  falloff(c,-9*light,10,11,17,'#fff5da',jersey===warmup?.27:.55);
  falloff(c,12*light,27,8,18,'#1d2a45',.48);
  falloff(c,0,38,17,12,'#182841',.34);
  falloff(c,0,48,16,5,'#1c2236',.5);
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    falloff(c,14,13,7,13,'#131727',.47,3);
    ink(c,'M11 -7 Q8 3 19 16 M17 20 Q13 31 16 36 L14 42 L15 46',null,'#25334c82',.76);
    ink(c,'M10 -6 Q8 5 18 16 M16 25 Q11 31 16 36',null,'#fff1db8a',.65);
    c.restore();
  }
  c.save();
  c.translate(0,breath*.8);
  ink(c,'M-20 5 Q-18 22 -5 28 L-15 23 L-8 31 L-18 27Z M20 9 Q15 23 4 28 L17 24 L12 33 L18 29Z M-17 31 Q-9 37 4 40 L-14 36 L-6 42 L-18 40Z M18 28 L4 38 L17 33 L9 40 L18 38Z M-17 44 Q-11 47 14 41 L6 46 L17 43 L17 48 Q7 51 -16 48Z','#22304b47');
  ink(c,'M-16 6 L-5 11 L-15 10 L-9 21 L-16 15Z M-11 31 L2 35 L-7 30Z M-17 42 L-7 46 L-15 45Z','#fff8e980');
  ink(c,'M-17 24 Q-11 30 0 32 M-14 40 Q-7 45 9 41 M5 33 Q13 31 17 26',null,'#fff6e487',1);
  ink(c,'M-18 11 Q-7 21 4 20 Q-8 23 -18 11 M18 16 Q10 23 -3 23 L9 22 L17 21Z M-13 28 Q-3 31 7 29 Q-5 34 -13 28 M-17 35 Q-9 39 6 37 Q-6 42 -17 35 M-15 45 Q-7 42 5 46 L18 42 Q13 49 4 48 L-3 45Z','#202d4861');
  ink(c,'M-17 14 Q-12 20 -3 21 M-16 34 Q-5 38 5 36 M-17 43 Q-8 43 -4 40 M15 39 L6 43',null,'#fff9edb3',.88);
  c.restore();
  c.save();
  c.translate(turn*10,0);
  c.scale(1-.65*flatten,1);
  ink(c,'M-10 -8 Q-10 1 0 9 Q10 1 10 -8Z',navy);
  ink(c,'M-10 -8 Q-10 1 0 9 Q10 1 10 -8 M0 9 C1 24 -1 26 .6 36 L-.3 46',null,'#263958',1.42);
  ink(c,'M-11 -8 Q-11 2 -1 10 Q10 4 11 -8 M-1 10 Q0 27 -1 35',null,'#f9f3e2a3',.89);
  ink(c,'M-3 50 L3 50 L3 54 L-3 54Z',shade,'#a9a7a4',.85);
  for(let i=11; i<49; i+=7) {
    oval(c,.4,i+.6,1.1,1.2,'#3035449c');
    oval(c,0,i,.8,.8,'#f0e6d4');
  }
  // Slashed jersey crest, matching the cap.
  ink(c,'M8 8 L13 8 L8 20 L3 20Z M15 8 L17 8 L12 20 L10 20Z',jersey===warmup?'#f8f4e7':'#16284a');
  c.restore();
  falloff(c,0,8,16,12,'#181227',.32);
  c.restore();
}

function arm(c, sx, sy, ex, ey, hx, hy, light, jersey) {
  // The sleeve pivots around the deltoid and crosses the shoulder seam.
  c.save();
  c.translate(sx,sy);
  oval(c,0,0,8,7,lit(c,8,jersey,light));
  c.restore();
  segment(c,sx,sy,ex,ey,light,(h,l) => {
    ink(c,new Path2D(`M-7 0 H7 Q8 ${h*.72} 6 ${h} Q0 ${h+9} -6 ${h} Q-8 ${h*.72} -7 0Z`),lit(c,7,fabric,l),navy,.5);
    c.scale(1,Math.max(.55,h/34));
    ink(c,'M-7 21 Q0 27 7 21 L7 26 Q0 24 -7 29Z M-7 29 L5 26 L-1 30Z','#050b207f');
    ink(c,'M-9 22 L-10 16 L-9.7 14 Q-12 5 -8 -2 C-5 -7 1 -8 6 -5 Q9 -2 9 7 L10 12 L9 16 L9.8 18 L8 22 Q0 26 -9 22Z',lit(c,10,jersey,l));
    falloff(c,4*l,11,6,10,'#23324d',.38);
    falloff(c,-3*l,-1,7,6,'#ffeed3',.65);
    ink(c,'M-10 10 Q-5 15 2 16 L-6 15 L-9 19Z M10 11 Q7 16 1 17 L8 15 L4 20 L9 18Z M-7 0 L0 9 L-5 6 L0 14 L-8 5Z','#26334c44');
    ink(c,'M-6 -3 Q3 0 6 6 M-8 6 Q-3 11 4 12 M-9 15 L-4 17 M8 10 Q6 16 2 16',null,'#fff9ecad',.95);
    ink(c,'M-7 1 Q-4 7 6 10 L1 10 Q-2 8 -7 1 M-9 7 Q-6 11 2 13 L-7 11Z M9 15 Q4 16 -1 19 L7 18Z','#26365254');
    ink(c,'M-9 19 Q0 23 9 19 M-9 22 Q0 26 8 22',null,shade,1.6);
    ink(c,'M-8 20 Q0 24 8 20',null,'#fff1d5b5',.79);
  });
  segment(c,ex,ey,hx,hy,light,(h,l)=>{
    c.scale(1,h/35);
    ink(c,'M-6 -1 Q0 -9 6 -1 Q8 8 4 22 L4.4 31 Q0 33 -4.4 31 Q-4 21 -6 16 Q-8 6 -6 -1Z',lit(c,7,fabric,l),navy,.55);
    ink(c,'M-6 0 L4 2 L-3 4 Q2 5 6 4 L-5 8 M-4 23 L4 26 L-3 28 L3 29 L-4 30Z','#050b1db7');
    ink(c,'M-6 1 Q-1 4 5 2 M-6 5 Q0 7 5 4 M-4 26 L4 25 M-4 29 L1 30',null,'#a5aec985',.84);
    ink(c,'M-4 17 Q-3 9 5 7 L1 14 L2 20 L-2 23Z','#06152d48');
  });
}

function glove(c, x, y, angle, light) {
  c.save();
  c.translate(x,y);
  c.rotate(angle*DEG);
  // Turned cowhide fingers, interwoven web, piping and wrist strap.
  c.scale(.94,.96);
  ink(c,'M-7 12 Q-15 8 -14 -6 Q-14 -12 -10 -10 Q-9 -16 -5 -14 Q-3 -19 2 -15 Q7 -18 8 -12 L9 -7 Q16 -12 16 -3 Q15 5 9 10 L6 14Z',lit(c,15,leather,light),'#270f13',.86);
  falloff(c,1,2,11,11,'#210a15',.86);
  ink(c,'M-12 -5 L-7 7 M-7 -10 L-3 6 M-2 -13 L1 5 M4 -13 Q8 -1 5 5',null,'#28101a',5.5);
  ink(c,'M-12 -6 L-8 6 M-7 -10 L-4 5 M-2 -13 L0 4 M4 -13 Q7 -5 5 3',null,'#95502b',3.8);
  ink(c,'M-13 -6 L-9 5 M-8 -11 L-5 4 M-3 -14 L-1 4 M3 -12 Q5 -6 4 2',null,'#e29350',.91);
  ink(c,'M-12 -8 L-9 -6 M-11 -4 L-7 -4 M-7 -11 L-4 -10 M-7 -7 L-4 -6 M-2 -14 L2 -13 M-2 -10 L2 -9 M4 -13 L7 -11 M5 -9 L8 -8',null,'#46211cc4',1.12);
  ink(c,'M8 -3 L14 -6 L13 1 L7 4Z','#49201a');
  ink(c,'M7 -5 L14 -7 M7 -1 L14 -4 M7 2 L13 0 M10 -6 L11 1 M13 -7 L14 -2',null,'#d68843',.89);
  ink(c,'M-7 6 Q0 3 8 6 L6 13 Q1 15 -6 12Z','#542018','#ba713f',.87);
  ink(c,'M-6 8 Q0 6 7 8 L5 12 L-4 11Z','#1f1219');
  ink(c,'M-3 8 L2 8 L-1 11 L-4 11Z M3 8 L5 8 L3 11 L1 11Z','#efcb93');
  ink(c,'M-13 -8 L-11 -9 M-9 -12 L-7 -13 M-4 -15 L-1 -16 M8 7 L11 5',null,'#ffd19a',1.25);
  c.restore();
}

function throwingHand(c,x,y,ex,ey,light,t,radius) {
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(x-ex,ey-y));
  ink(c,'M-4 8 C-5 4 -8 1 -5 -4 L-2 -6 L3 -6 Q7 -5 6 -1 L4 3 L4 8Z',lit(c,6,skin,light),'#351823',.48);
  ink(c,'M-5 -2 Q-4 4 2 6 L-3 4 L-2 7 L-6 4Z','#46221f74');
  ink(c,'M-4 7 L4 7 M-3 5 Q0 7 3 5',null,'#42211f80',.75);
  // The ball stays hidden inside the glove until the hands separate.
  if (t >= -.35 && t < 0) {
    const pearl = c.createRadialGradient(-1.5*light,-2,1,0,0,4.3);
    pearl.addColorStop(0,'#fffdf3');
    pearl.addColorStop(.66,'#f4eadb');
    pearl.addColorStop(1,'#a1959b');
    oval(c,0,0,radius,radius,pearl);
    ink(c,'M-3 -3 Q0 0 -3 3 M3 -3 Q0 0 3 3',null,'#a12a2e',.65);
    ink(c,'M-5 1 L-3 -4 L-1 -5 M4 2 L5 -1 L4 -4',null,'#c78555',1.6);
    ink(c,'M-4.5 -.7 L-3.2 -3.4 M4.9 .3 L4.8 -2.5',null,'#ffca8aac',.82);
  } else if (t >= 0 && t < 1.3) {
    ink(c,'M-5 3 L-8 -2 M-4 -3 L-4.5 -8 M-.8 -3 L-1 -9 M2 -3 L2.2 -8 M4 -2 L5 -6',null,'#703322',2.2);
    ink(c,'M-5 2 L-8 -2 M-4 -3 L-4.5 -8 M-.8 -3 L-1 -9 M2 -3 L2.2 -8 M4 -2 L5 -6',null,'#bd764f',1.45);
  }
  c.restore();
}

const ease = x => {
  const u = Math.max(0,Math.min(1,x));
  return u*u*(3-2*u);
};

function shadow(c, px, driveX, driveY, frontX, frontY, light) {
  // The long cast shadow shifts from the drive leg to the landing foot.
  const weight = ease((frontY-190)/11);
  falloff(c,px+41*light,201+7*weight,84,6,'#271227',.53,3*light);
  falloff(c,px+15*light,200+7*weight,54,9,'#261122',.35,2*light);
  function contact(x, y, sole) {
    const close = ease((y-161)/30);
    falloff(c,x+6*light,sole,29,5,'#1e0914',.65*close,light);
    falloff(c,x,sole,17,2.8,'#100618',.94*ease((y-184)/7));
  }
  contact(driveX-4,driveY,200);
  contact(frontX+3,frontY,201+9*weight);
}

export function drawPitcher(c, x, groundY, height, t = -1, leftHanded = false, armSlot = 55, idleSeconds = 0, tracking = null, coach = false, radius = height*.021, releasePixel = null) {
  t = Math.max(-1, Math.min(1.4,t));
  const light = leftHanded ? -1 : 1;
  // Blend idle motion out during the rock back, then in as the hands reunite.
  // Use an independent clock so the breathing phase survives each reset.
  const idle = ease((-t-.76)/.24) + ease((t-1.05)/.35);
  const breath = idle*Math.sin(idleSeconds*1.85);
  const shift = idle*Math.sin(idleSeconds*1.21);
  const lift = 1.65*breath + idle*.35*Math.sin(idleSeconds*3.7);
  let [px,py,sx,sy,tilt,turn,hx,hy] = pose(body,t);
  const jersey = coach ? warmup : shirt;
  let [rkx,rky,rax,ray,rroll,lkx,lky,lax,lay,lroll] = pose(coach ? coachLegs : legs,t);
  let [ex,ey,fx,fy,gex,gey,gx,gy,gr] = pose(arms,t);
  // Step out of the lane after the follow-through. Plant the outside
  // foot first and let the trailing foot catch up. Reverse on the reset.
  if (tracking) {
    const {side,since,returning} = tracking;
    const progress = Math.min(since-.1, .7-returning);
    const dir = side*light;
    const step = ease(progress/.7);
    const lead = ease(progress/.46), trail = ease((progress-.22)/.48);
    const right = dir<0?lead:trail, left = dir<0?trail:lead;
    const shift = dir*65*step;
    rax += dir*65*right; ray -= 9*Math.sin(Math.PI*right);
    lax += dir*65*left; lay -= 9*Math.sin(Math.PI*left);
    rkx += .46*shift + .54*dir*65*right;
    lkx += .46*shift + .54*dir*65*left;
    px += shift; sx += shift; ex += shift; fx += shift; gex += shift; gx += shift;
    turn += (-dir*.76-turn)*step;
    hx -= dir*5*step;
    fx -= 17*step; fy += 49*step;
    gx += 20*step; gy += 54*step;
  }
  px += .7*shift;
  sx += 1.3*shift;
  sy -= lift*.7;
  tilt += .38*shift;
  ex += shift-.45*breath;
  gex += shift+.45*breath;
  ey -= lift;
  gey -= lift;
  fx += 1.7*shift;
  gx += 1.7*shift;
  fy -= lift*1.3;
  gy -= lift*1.3;
  gr += 2*breath;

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
  const rx = release.x*200, ry = 200+release.y*200;
  let adjustX = snap*(rx-hand[0]), adjustY = snap*(ry-hand[1]);
  if (releasePixel && load > 0) {
    // Carry the tracked release offset through the arm circle. Near release,
    // blend onto the projected ball's tangent (px/s) so its speed and direction
    // survive the handoff. Both weights have zero slope at t = 0.
    const units = 200/height;
    adjustX += load*((releasePixel.x-x)*light*units-rx) + snap*t*(releasePixel.vx ?? 0)*light*units;
    adjustY += load*(200+(releasePixel.y-groundY)*units-ry) + snap*t*(releasePixel.vy ?? 0)*units;
    elbow[0] += adjustX*.5;
    elbow[1] += adjustY*.5;
  }
  hand[0] += adjustX;
  hand[1] += adjustY;

  c.save();
  c.translate(x,groundY-height);
  c.scale(light*height/200,height/200);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  shadow(c,px,rax,ray,lax,lay,light);

  leg(c,px-8,py+5,rkx,rky,rax,ray,rroll,-1,light);
  const leadLeg = () => leg(c,px+8,py+5,lkx,lky,lax,lay,lroll,1,light);
  const kneeRaised = lky < py+24;
  if (!kneeRaised) leadLeg();
  torso(c,chestX,chestY,px,py,shoulderTilt,turn,light,breath,jersey);
  if (kneeRaised) leadLeg();
  const headX = chestX+hx-7*drop-.4*shift, headY = chestY+hy+.5*breath;
  segment(c,chestX,chestY-4,headX,headY+21,light,(h,l)=>{
    ink(c,new Path2D(`M-7 0 Q0 -9 7 0 L6 ${h} L-6 ${h}Z`),lit(c,8,skin,l));
    ink(c,new Path2D(`M-6 ${h} L-7 0 L6 ${h}Z`),'#180e1b96');
  });
  // During the follow-through the chin comes forward of the tucked arm.
  const tucked = t > .07 && t < .5;
  const gloveArm = () => arm(c,chestX+half,chestY+shoulderTilt,gex,gey,gx,gy,light,jersey);
  if(tucked) gloveArm();
  head(c,headX,headY,turn,light,Math.max(0,sy-68)*.08-.35*breath);
  if (t < -.34 || t > 1.06) {
    const proximity = ease((67-gy)/12);
    falloff(c,gx+2*light,gy+10,16,18,'#190e1d',.58*proximity);
  }
  const throwArm = () => {
    arm(c,armX,armY,...elbow,...hand,light,jersey);
    throwingHand(c,...hand,...elbow,light,t,200*radius/height);
  };
  const acrossBody = t >= .025 && t < .75;
  if(!acrossBody) throwArm();
  if(!tucked) gloveArm();
  glove(c,gx,gy,gr,light);
  if(acrossBody) throwArm();
  c.restore();
}
