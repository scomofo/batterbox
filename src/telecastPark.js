// A separate world-space field for the elevated TV cameras. Distances
// are in feet and the padded wall follows the actual collision boundary.
import { RAD } from './aero.js'
import { base } from './infield.js'
import { fenceRadius } from './outfieldPath.js'
import { bags } from './runnerInset.js'

const polar=(r,a,z=0)=>[r*Math.sin(a*RAD),z+r*Math.cos(a*RAD)]
const arc=(radius,lo,hi,z=0,n=42)=>Array.from({length:n+1},(_,i)=>polar(radius,lo+(hi-lo)*i/n,z))
const fence=Array.from({length:31},(_,i)=>{
  const a=i*3-45
  return polar(fenceRadius(a),a)
})
const padding=[[0,-68],[-54,-40],[-110,22],[-172,86],[-226,153],[-250,197],...fence,
  [250,197],[226,153],[172,86],[110,22],[54,-40],[0,-68]]
const track=padding.map(([x,z])=>{
  const r=Math.hypot(x,z)
  return [x-x/r*15,z-z/r*15]
})

let texture
function textures(){
  if(texture)return texture
  let seed=173
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const surface=(w,h)=>{
    const el=document.createElement('canvas')
    el.width=w; el.height=h
    return el.getContext('2d')
  }
  const a=surface(400,512)
  function rect(x,y,w,h,color){a.fillStyle=color;a.fillRect(x,y,w,h)}
  rect(0,0,400,512,'#071831')
  const seats=['#3787c8','#ab4146','#a2b8db','#3b6091','#e1eae4','#546b9c','#284771','#244783']
  for(let row=0;row<42;row++){
    const y=26+row*10
    for(let x=0;x<400;x+=10){
      if(x>184&&x<208||random()<.12)continue
      const dx=x+random()*5,top=y-random()*9
      rect(dx,top,7,8,seats[Math.floor(random()*seats.length)])
      rect(dx+1,top-3,3,3,random()<.5?'#a07f76':'#dcc2a2')
      rect(dx,top-4,4,2,'#192843')
    }
    rect(0,y+4,400,2,'#090e2299')
    rect(187,y+4,18,1,'#9cafce88')
  }
  for(const y of [0,189,430]){
    rect(0,y,400,30,'#0b1525')
    rect(0,y+3,400,3,'#a0c8de')
    rect(0,y+7,400,11,'#185eac')
    for(let i=9;i<400;i+=12)rect(i,y+9,8,6,'#6ab2e1')
    for(let i=0;i<400;i+=7)rect(i,y+23,4,3,random()>.33?'#eab773':'#7b4431')
  }
  rect(0,0,400,460,'#09183352')
  // Suites cast shade on the back rows of the lower deck.
  rect(0,193,400,56,'#0b1525')
  for(let i=0;i<14;i++){
    rect(i*29,204,26,18,random()>.4?'#684f3c':'#29425a')
    rect(i*29,204,26,2,'#ebc688')
    rect(i*29+12,206,2,16,'#122239')
  }
  rect(0,228,400,5,'#3283bd')
  rect(0,460,400,52,'#12354a')
  for(let x=0;x<400;x+=40){
    rect(x,460,2,52,'#071f2d')
    rect(x+2,460,1,52,'#5090a0')
  }
  rect(0,459,400,3,'#ffdc74')
  rect(0,503,400,9,'#0a142b55')
  const b=surface(256,256),data=b.createImageData(256,256)
  for(let i=0;i<data.data.length;i+=4){
    const v=random()>.5?0:255
    data.data.set([v,v,v,Math.floor(random()*9)],i)
  }
  b.putImageData(data,0,0)
  // Prefilter distant rows before mapping them onto the bowl. A single
  // face can cover less than one screen pixel in the wide camera.
  const stands=[a.canvas]
  for(let level=1;level<=3;level++){
    const src=stands.at(-1)
    const mip=surface(src.width/2,src.height/2)
    mip.drawImage(src,0,0,mip.canvas.width,mip.canvas.height)
    stands.push(mip.canvas)
  }
  return texture={stands,grain:b.canvas}
}

// Affine texture mapping over two triangles keeps the aisles attached to
// the same joints in the wall as the camera pans across the warning track.
function section(c,levels,a,b,d,e){
  const span=Math.max(Math.abs(d.x-a.x),Math.abs(d.y-a.y),Math.abs(e.x-b.x),Math.abs(e.y-b.y))
  const map=levels[span>278?0:span>139?1:span>69?2:3]
  function half(p,q,r,flip){
    c.save()
    c.beginPath()
    c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.lineTo(r.x,r.y)
    c.closePath();c.clip()
    c.transform((q.x-p.x)/400,(q.y-p.y)/400,(r.x-p.x)/512,(r.y-p.y)/512,p.x,p.y)
    if(flip){c.translate(400,512);c.scale(-1,-1)}
    c.drawImage(map,-1,-1,402,514)
    c.restore()
  }
  half(a,b,d,false)
  half(e,d,b,true)
}

const trim={
  Harbor:['#133946','#19b69a','#ffda82'],
  Canyon:['#34223b','#e17246','#ffcd72'],
  Toronto:['#14304a','#2c8ce0','#87d4ff'],
  Classic:['#133248','#218d87','#c2f84f'],
}

export function drawPark(c,w,h,lens,settings,fast){
  const {project}=lens,night=settings.lights==='Floodlights',indoor=settings.park==='Toronto'
  const {stands,grain}=textures()
  const [wall,ribbon,accent]=trim[settings.park]??trim.Classic
  function path(vertices){
    c.beginPath()
    for(const p of vertices){
      const {x,y}=project(...p)
      c.lineTo(x,y)
    }
  }
  function fill(vertices,color){
    path(vertices)
    c.fillStyle=color
    c.fill()
  }
  function stroke(vertices,color,weight){
    path(vertices)
    c.strokeStyle=color
    c.lineWidth=weight
    c.stroke()
  }
  function spot(x,z,r,color){
    fill(arc(r,0,360,z,30).map(([u,v])=>[x+u,v]),color)
  }
  const sky=c.createLinearGradient(0,0,0,h*.73)
  sky.addColorStop(0,night?'#061124':'#324874')
  sky.addColorStop(.44,night?'#162744':'#dd8179')
  sky.addColorStop(1,night?'#3d597f':'#fdd29b')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  if(lens.flyover&&lens.panorama?.width){
    // Distant scenery is effectively at infinity. Pan it at the angular
    // rate of the lens and keep the skyline behind the center-field rim.
    const p=lens.panorama
    const horizon=project(0,508,settings.park==='Harbor'?52:80)
    const span=Math.max(w*1.36,h*2.48)
    const y=horizon.y-span*(indoor?218:290)/1672
    const x=(w-span)/2-lens.yaw*span*.27
    // Continue the top row up to the letterbox on portrait displays.
    if(y>0)c.drawImage(p,0,0,p.width,1,x,0,span,y+1)
    c.drawImage(p,0,0,p.width,p.height*395/941,x,y,span,span*395/1672)
    const fade=c.createLinearGradient(0,y+span*314/1672,0,y+span*395/1672)
    fade.addColorStop(0,'#09122800');fade.addColorStop(1,'#091228')
    c.fillStyle=fade;c.fillRect(0,y+span*314/1672,w,h)
  }else if(indoor){
    for(let j=0;j<9;j++){
      const y=h*(j*.061-.08)
      c.beginPath()
      c.moveTo(0,y)
      c.quadraticCurveTo(w*.5,y+h*.13,w,y)
      c.strokeStyle='#132840';c.lineWidth=9;c.stroke()
      c.strokeStyle='#5c85aa';c.lineWidth=1.3;c.stroke()
    }
  }
  if(lens.flyover){
    // Shade the gaps beyond the overhang on the near side of the bowl.
    c.fillStyle='#0d192f'
    c.fillRect(0,h*.55,w,h)
  }
  // Each upper deck sits above the real eight-foot fence.
  const height=settings.park==='Harbor'?52:80
  const rimHeight=z=>height*(lens.flyover?Math.min(1,.29+Math.max(0,z)*.0034):1)
  // Rake the stands away from the field and wrap behind home. Draw
  // the playing surface last so the near deck never hides a runner.
  const points=padding.map(([x,z])=>{
    const step=110/Math.hypot(x,z-115)
    const back=amount=>project(x+x*step*amount,z+(z-115)*step*amount,rimHeight(z)*amount)
    const a=back(1),b=project(x,z)
    // As the crane passes the near deck, keep its lower rows all the way
    // to the edge of the frame, without projecting seats behind the lens.
    return [lens.flyover&&a.d<8&&b.d>8?back((b.d-8)/(b.d-a.d)):a,b]
  })
  const visible=[]
  for(let i=1;i<points.length;i++){
    const [[a,d],[b,e]]=[points[i-1],points[i]]
    if(Math.max(a.x,b.x,d.x,e.x)<0||Math.min(a.x,b.x,d.x,e.x)>w||
       Math.min(a.y,b.y,d.y,e.y)>h||Math.max(a.y,b.y,d.y,e.y)<0||Math.min(d.d,e.d)<4)continue
    // Don't stretch a section backwards across the near clipping plane.
    if(a.d<4||b.d<4)continue
    c.fillStyle='#101d32'
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(e.x,e.y);c.lineTo(d.x,d.y);c.fill()
    section(c,stands,a,b,d,e)
    if(i>=6&&i<=35)visible.push(i)
  }
  // Finish the whole bowl before the padded wall. From oblique angles
  // each stand overlaps part of the neighboring section's lettering.
  for(const i of visible){
    const l=padding[i-1],r=padding[i],b=points[i][0]
    const low=project(...l,8),high=project(...r,8)
    fill([l,r,[...r,8],[...l,8]],wall)
    stroke([l,[...l,8]],'#0b1f2e',1.2)
    stroke([[...l,8],[...r,8]],'#ffce65',Math.max(1,low.k*.5))
    const width=Math.hypot(high.x-low.x,high.y-low.y)
    if(width>24&&i%4===0&&Math.abs(i-21.5)>2){
      c.save()
      c.translate((low.x+high.x)/2,(low.y+high.y)/2)
      c.rotate(Math.atan2(high.y-low.y,high.x-low.x))
      c.font='italic 900 '+Math.max(6,low.k*3.3)+'px Barlow, sans-serif'
      c.fillStyle=i%8?'#fff':accent
      c.textAlign='center'
      c.fillText(i%8?'BATTERBOX':settings.park.toUpperCase(),0,low.k*5.4,width*.8)
      c.restore()
    }
    if(i%5===0&&!indoor){
      const step=110/Math.hypot(r[0],r[1]-115)
      const x=r[0]*(1+step),z=r[1]+(r[1]-115)*step
      const rise=rimHeight(r[1])
      stroke([[x,z,rise-1],[x,z,rise+25]],'#223047',Math.max(2,b.k*1.45))
      for(let j=0;j<3;j++){
        const y=rise+24+j*2
        stroke([[x-6,z,y],[x+6,z,y]],'#f9faff',Math.max(1,b.k*1.2))
      }
    }
  }
  if(lens.flyover){
    const face=project(0,428,46),span=face.k*106
    const pitch=Math.atan2(project(50,428,46).y-project(-50,428,46).y,
      project(50,428,46).x-project(-50,428,46).x)
    for(const x of [-44,44])stroke([[x,428,6],[x,428,53]],'#112031',3.5*face.k)
    c.save()
    c.translate(face.x,face.y);c.rotate(pitch)
    c.scale(span/220,span/220)
    c.fillStyle='#07121d';c.fillRect(-110,-36,220,72)
    c.fillStyle=wall;c.fillRect(-106,-32,212,64)
    c.fillStyle=ribbon
    for(const side of [-1,1]){
      c.beginPath()
      c.moveTo(side*103,-28);c.lineTo(side*94,0);c.lineTo(side*103,28);c.fill()
    }
    c.fillStyle=accent;c.fillRect(-105,-31,210,3)
    c.fillRect(-105,28,210,3)
    c.textAlign='center'
    c.font='italic 900 31px Barlow,sans-serif'
    c.fillStyle='#fff';c.fillText('BATTERBOX',0,11,190)
    c.restore()
  }
  // Dark center-field background and distance marker.
  fill([[-33,399,0],[33,399,0],[33,399,25],[-33,399,25]],'#0b1a28')
  stroke([[-33,399,25],[33,399,25]],'#416980',2)
  const center=project(0,399,3)
  c.save()
  c.fillStyle='#fbfaf0';c.font='700 '+Math.max(7,center.k*4)+'px Barlow, sans-serif'
  c.textAlign='center';c.fillText('398',center.x,center.y)
  c.restore()
  // Grass, warning track, then the freshly raked clay and base paths.
  c.save()
  fill(padding,night?'#246342':'#3d773e')
  c.clip()
  for(let i=-500;i<490;i+=54){
    fill([[i,-100],[i+27,-100],[i+177,480],[i+150,480]],'#c9f49919')
    fill([[-450,i],[-450,i+27],[420,i-190],[420,i-217]],'#0c272c15')
  }
  fill([...padding,...track.slice().reverse()],night?'#995e46':'#ba7957')
  stroke(track,'#411d163a',1.6)
  const clay=night?'#ac6746':'#c88455'
  const outer=arc(95,-76,76,60.5)
  fill([...outer,[0,-10]],clay)
  fill([[0,4],[59,base],[0,2*base-4],[-59,base]],night?'#30714b':'#52813e')
  for(const [i,{x,z}] of bags.slice(0,4).entries())spot(x,z,i===0?14:11,clay)
  spot(0,60.5,10.3,'#173f2d80')
  spot(0,60.5,9.5,clay)
  spot(0,60.5,6,'#e8af7866')
  stroke([[-1,60.5],[1,60.5]],'#fcffec',Math.max(1,lens.scale*.54))
  const chalk='#fbf8e4eb'
  for(const s of [-1,1]){
    const n=Math.max(.9,lens.scale*.33)
    stroke([[0,0],polar(330,45*s)],chalk,n)
    stroke([[s*1.25,-2.4],[s*5.25,-2.4],[s*5.25,3.6],[s*1.25,3.6],[s*1.25,-2.4]],chalk,n*.7)
    stroke([[s*59,42],[s*71,54]],chalk,n)
    fill([[s*52,3],[s*124,75],[s*134,64],[s*61,-7]],'#122335')
    stroke([[s*52,3,2],[s*124,75,2]],'#83b5d9',2.2)
    for(let j=0;j<10;j++){
      const a=56+6*j
      stroke([[s*a,a-56],[s*a,a-56,3]],'#2674a2',2)
    }
  }
  for(const {x,z} of bags.slice(0,4)){
    fill([[x,z-1],[x+.99,z],[x,z+1],[x-.99,z]],'#fffffc')
  }
  if(lens.flyover&&!night){
    const sign=settings.park==='Harbor'?1:-1
    // The overhang shades the warning track. Its edge is interrupted by
    // the lighting mast, projecting downfield from the sunward side.
    const xy=[[20,425],[35,385],[84,351],[115,318],[153,271],[143,264],[152,239],
      [176,254],[166,276],[158,273],[124,318],[199,255],[264,145],[272,425]]
    fill(xy.map(([x,z])=>[x*sign,z]),'#15253044')
  }
  const shade=c.createLinearGradient(0,h*.25,0,h)
  shade.addColorStop(0,'#030a230e')
  shade.addColorStop(1,'#000d3144')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  if(!fast){
    c.fillStyle=c.createPattern(grain,'repeat')
    c.fillRect(0,0,w,h)
  }
  c.restore()
  for(const [x,z] of [fence[0],fence.at(-1)]){
    stroke([[x,z],[x,z,78]],'#ffd841',Math.max(2,project(x,z).k*.62))
  }
}
