import { base, fielders, positionNames } from './infield.js'

// Both live diamonds follow the same time samples as their height chart.
// Forward runs toward center field, so it points up on the canvas.
export function traceField(c,points,scale,color){
  c.beginPath()
  for(const p of points)c.lineTo(p.across*scale,-p.forward*scale)
  c.lineWidth=2.3;c.strokeStyle=color;c.stroke()
  const end=points.at(-1)
  c.beginPath();c.arc(end.across*scale,-end.forward*scale,3.5,0,Math.PI*2)
  c.fillStyle='#fff';c.fill()
}

function diamond(c, points, play, end, seconds) {
  const scale = .4, b = base * scale
  c.translate(302,80)
  c.lineWidth=1.2
  c.beginPath()
  c.moveTo(0,0);c.lineTo(-47,-47);c.quadraticCurveTo(0,-87,47,-47);c.closePath()
  c.fillStyle='#a5db742b';c.fill();c.strokeStyle='#dce7f2';c.stroke()
  c.beginPath();c.moveTo(-b,-b);c.lineTo(0,-2*b);c.lineTo(b,-b);c.stroke()
  c.fillStyle='#fff'
  for(const [x,y] of [[-b,-b],[0,-2*b],[b,-b],[0,0]])c.fillRect(x-1.7,y-1.7,3.4,3.4)
  for(const f of fielders){
    const active=f.position===play?.position
    const start=f.position==='P'?.29:.2
    const k=active?Math.max(0,(seconds-start)/Math.max(.001,play.time-start)):0
    const x=f.x+(end.across-f.x)*k, z=f.z+(end.forward-f.z)*k
    c.beginPath();c.arc(x*scale,-z*scale,active?4.8:2.2,0,Math.PI*2)
    c.fillStyle=active?'#98d6ff':'#899aae';c.fill()
  }
  traceField(c,points,scale,'#c0fa37')
}

// Keep the dirt around the plate unobstructed. This view continues to
// follow a foul after it passes out of the fixed home-plate camera.
export function contactInset(c,view,result,seconds,point,end,opacity,label){
  const {w,h}=view
  const infield=result.infieldEnd!=null
  const {fieldAngle:angle=result.sprayAngle,fair}=result
  const color=fair?'#c0fa37':'#ffc16d'
  const play=result.fielding
  const heading=play&&seconds>=end ? (result.roll?'FIELDED':'CAUGHT')+' · '+positionNames[play.position].toUpperCase()
    :result.catchTime!=null?'LINE DRIVE':fair?'GROUND BALL':Math.abs(angle)>90?'FOUL BEHIND HOME':
    angle<0?'FOUL · THIRD-BASE SIDE':'FOUL · FIRST-BASE SIDE'
  const width=Math.min(w*.8,Math.max(326,Math.min(435,h*.505)))
  const k=width/360
  const margin=Math.min(w,h)*.033
  const points=Array.from({length:51},(_,i)=>point(i*seconds/50))
  const current=points.at(-1)
  const bounds=Array.from({length:17},(_,i)=>point(i*end/16))
  const range=Math.max(1,...bounds.map(p=>p.d))
  const radius=Math.max(1,...bounds.map(p=>Math.hypot(p.across,p.forward)))
  const peak=Math.max(1,...bounds.map(p=>p.high))
  const scale=Math.min(204/range,47/peak)
  const x=d=>19+d*scale
  const y=height=>78-height*(infield?47/peak:scale)
  c.save()
  c.translate(angle>0?margin:w-width-margin,h-111*k-margin)
  c.scale(k,k)
  c.globalAlpha=opacity
  c.beginPath()
  if(c.roundRect)c.roundRect(0,0,360,111,14)
  else c.rect(0,0,360,111)
  c.fillStyle='#08121ef2';c.fill()
  c.strokeStyle='#ffffff3d';c.lineWidth=1;c.stroke()
  c.textAlign='left'
  c.font='750 13px Inter, sans-serif'
  c.fillStyle=color;c.fillText(heading,18,23)
  c.fillStyle='#ffffff2b'
  c.fillRect(18,78,212,1)
  c.fillRect(245,13,1,85)
  c.lineCap='round'
  c.lineJoin='round'
  c.beginPath()
  for(const p of points)c.lineTo(x(p.d),y(p.high))
  c.strokeStyle=color;c.lineWidth=2.3;c.stroke()
  function marker(x,y){
    c.fillStyle='#fff'
    c.beginPath();c.arc(x,y,3.6,0,Math.PI*2);c.fill()
  }
  marker(x(current.d),y(current.high))
  c.font='600 12px Inter, sans-serif'
  c.fillStyle='#dce6ef'
  c.fillText(Math.round(current.d)+' ft out   ·   '+current.high.toFixed(1)+' ft high',18,98)

  if(infield){
    diamond(c,points,play,bounds.at(-1),seconds)
    c.fillStyle=color;c.textAlign='center'
    c.fillText(label,0,19,108)
    c.restore()
    return
  }
  // Center home in the compass. Behind-home rays have the same length
  // available as forward ones, without crossing the angle readout.
  c.translate(302,47)
  c.strokeStyle='#94a8bf66';c.lineWidth=1
  c.beginPath();c.arc(0,0,36,0,2*Math.PI);c.stroke()
  c.beginPath();c.moveTo(-26,-26);c.lineTo(0,0);c.lineTo(26,-26)
  c.fillStyle='#a5db742b';c.fill();c.strokeStyle='#dce7f2';c.stroke()
  c.beginPath();c.moveTo(-12,-12);c.lineTo(0,-24);c.lineTo(12,-12);c.stroke()
  c.fillStyle='#fff'
  for(const [x,y] of [[-12,-12],[0,-24],[12,-12],[0,0]])c.fillRect(x-1.7,y-1.7,3.4,3.4)
  traceField(c,points,34/radius,color)
  c.fillStyle=color;c.textAlign='center'
  c.fillText(label,0,52,108)
  c.restore()
}
