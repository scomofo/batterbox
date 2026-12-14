// Keep the dirt around the plate unobstructed. This view continues to
// follow a foul after it passes out of the fixed home-plate camera.
export function contactInset(c,view,result,seconds,point,end,opacity,label){
  const {w,h}=view
  const {sprayAngle:angle,fair}=result
  const color=fair?'#c0fa37':'#ffc16d'
  const heading=fair?'GROUND BALL':Math.abs(angle)>90?'FOUL BEHIND HOME':
    angle<0?'FOUL · THIRD-BASE SIDE':'FOUL · FIRST-BASE SIDE'
  const width=Math.min(w*.8,Math.max(326,Math.min(435,h*.505)))
  const k=width/360
  const margin=Math.min(w,h)*.033
  const current=point(seconds)
  const range=Math.max(1,point(end).d)
  const peak=Math.max(1,...Array.from({length:17},(_,i)=>point(i*end/16).high))
  const scale=Math.min(204/range,47/peak)
  const x=d=>19+d*scale
  const y=height=>78-height*scale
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
  for(let i=0;i<=50;i++){
    const p=point(i*seconds/50)
    c.lineTo(x(p.d),y(p.high))
  }
  c.strokeStyle=color;c.lineWidth=2.3;c.stroke()
  function marker(x,y){
    c.fillStyle='#fff'
    c.beginPath();c.arc(x,y,3.6,0,Math.PI*2);c.fill()
  }
  marker(x(current.d),y(current.high))
  c.font='600 12px Inter, sans-serif'
  c.fillStyle='#dce6ef'
  c.fillText(Math.round(current.d)+' ft out   ·   '+current.high.toFixed(1)+' ft high',18,98)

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
  const radius=34*current.d/range
  const dx=Math.sin(angle*Math.PI/180)*radius,dy=-Math.cos(angle*Math.PI/180)*radius
  c.beginPath();c.moveTo(0,0);c.lineTo(dx,dy)
  c.strokeStyle=color;c.lineWidth=2.2;c.stroke()
  marker(dx,dy)
  c.fillStyle=color;c.textAlign='center'
  c.fillText(label,0,52)
  c.restore()
}
