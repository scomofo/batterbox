// A turned maple barrel. The first coordinate of the profile is axial distance
// from the cup. The second is radius. Ratios include perspective at the grip.
const profile=[
  [0,94],[1,103],[3,110],[7,116],[13,120.7],[21,123.5],[31,124.7],[47,125],
  [200,125],[380,124],[500,122],[620,118],[780,108],[920,95],[1070,80],
  [1230,66],[1410,54],[1600,46],[1800,41],[1990,39],[2260,39],[2380,39],
  [2410,42],[2425,53],[2435,65],[2448,68],[2464,65],[2472,50]
]
const width=260, height=2500
function curve(y){
  let i=1
  while(i<profile.length-1&&y>profile[i][0])i++
  const [ya,ra]=profile[i-1], [yb,rb]=profile[i]
  const [yp,rp]=profile[Math.max(0,i-2)], [yn,rn]=profile[Math.min(i+1,profile.length-1)]
  const u=(y-ya)/(yb-ya)
  const m1=(rb-rp)*(yb-ya)/(yb-yp), m2=(rn-ra)*(yb-ya)/(yn-ya)
  const radius=ra+(rb-ra)*(3-2*u)*u*u+u*(1-u)*(m1*(1-u)-m2*u)
  const slope=(6*(rb-ra)*u*(1-u)+m1*(1-4*u+3*u*u)+m2*u*(3*u-2))/(yb-ya)
  return {radius,slope}
}
function ink(){
  const canvas=document.createElement('canvas')
  canvas.width=260;canvas.height=680
  const ctx=canvas.getContext('2d')
  ctx.translate(131,340)
  ctx.rotate(-Math.PI/2)
  ctx.fillStyle='black'
  ctx.textAlign='center'
  ctx.font='italic 900 80px Barlow, sans-serif'
  ctx.fillText('BATTERBOX',0,13,448)
  ctx.font='800 23px Barlow, sans-serif'
  ctx.letterSpacing='7px'
  ctx.fillText('PRO MAPLE  •  33',0,55)
  return ctx.getImageData(0,0,260,680).data
}
const sq=x=>x*x
const lobes=[
  // Components of the sunset, sky, stadium lighting and outfield reflections.
  [-.965,.032,52,28,8],[-.63,.082,36,26,16],[-.585,.019,34,28,20],
  [-.35,.25,15,16,18],[.23,.14,10,10,12],[.77,.055,17,22,31],
  [.93,.012,29,32,37],[.998,.006,54,58,63]
]
export function makeBat(endTilt=.105,roll=0){
  const bat=document.createElement('canvas')
  bat.width=width;bat.height=height
  const c=bat.getContext('2d')
  const pixels=c.createImageData(width,height)
  const data=pixels.data
  const logo=ink()
  let seed=3344
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const grain=Float32Array.from({length:1024},()=>rng()-.5)
  const reflection=Array.from({length:1025},(_,j)=>{
    const x=j/512-1
    const rgb=[0,0,0]
    for(const [center,width,r,g,b] of lobes){
      const k=Math.exp(-sq((x-center)/width))
      rgb[0]+=r*k;rgb[1]+=g*k;rgb[2]+=b*k
    }
    return rgb
  })
  // Project points on concentric rings onto the camera. Positive local z
  // points toward the eye. Draw rear rings before nearer ones at the nose.
  function sample(x,y,r,slope,front){
    const nx=x/r
    const nz=front*Math.sqrt(Math.max(0,1-nx*nx))
    const row=Math.round(y+15+nz*r*endTilt)
    if(row<0||row>=height)return
    const index=4*(row*width+x+width/2)
    const tilt=1/Math.sqrt(1+slope*slope)
    const light=Math.max(0,(-nx*.72+nz*.62+slope*.28)*tilt)
    const diffuse=.35+.62*light+.084*(1-Math.abs(nx))
    const [rs,gs,bs]=reflection[Math.round(nx*512)+512]
    const u=Math.asin(nx)-roll
    const Y=y*.002
    const X=Math.sin(u)*r
    // Tangentially cut growth rings with drifting centres, dark summer
    // bands and sparse pores. Grain follows the same surface as the logo.
    const cut=Math.hypot(X-35+10*Math.sin(Y),64+15*Math.cos(Y*.8)+Math.cos(u)*r*.2)
    const strand=cut*.40+Math.sin(cut*.27+Y*.85)*.68+.35*Math.sin(X*.1+Y*2)
    const v=X+2.6*Math.sin(Y*2.3+.011*X)+.011*y
    const pulp=grain[Math.floor(v*1.15)&1023]*12+grain[Math.floor(2*v)&1023]*8
    const ring=Math.pow(.5+.5*Math.cos(strand),9)
    const grainTone=pulp*1.25-26*ring+9*Math.cos(strand)+9*Math.sin(cut*.16)+
      4*Math.cos(v*2+Y)+13*(rng()-.5)-(rng()<.05?30:0)
    const decalX=Math.round(u*126)+130
    const decalY=Math.floor(y)-95
    let stamp=0
    if(decalX>=0&&decalX<260&&decalY>=0&&decalY<680)
      stamp=logo[(decalY*260+decalX)*4+3]/255
    if((y>=826&&y<=832)||(y>=844&&y<=867)||(y>=879&&y<=885)) stamp=1
    const leather=y>=1770
    const seam=leather?(y-u*9+400)%38:0
    if(leather)stamp=1
    const finish=1-stamp*.52
    const reflectionScale=finish*(.82+grainTone*.004)*tilt
    const lacquer=diffuse*(1-stamp*.945)
    const glint=leather?(seam>34?-8:seam<3?9:0):0
    data[index]   = (245+grainTone)*lacquer+rs*reflectionScale+14+glint
    data[index+1] = (178+grainTone)*lacquer+gs*reflectionScale+8+glint
    data[index+2] = (104+grainTone)*lacquer+bs*reflectionScale+9+glint
    data[index+3]=255
  }
  for(let y=30;y>=0;y-=.18){
    const r=curve(y).radius
    for(let x=-Math.floor(r);x<=r;x++)sample(x,y,r,1,-1)
  }
  for(let y=0;y<2472;y+=y<40?.12:1){
    const {radius:r,slope}=curve(y)
    for(let x=-Math.floor(r);x<=r;x++){
      sample(x,y,r,slope,1)
    }
  }
  // Fill subpixel gaps where perspective pulls two adjacent rings apart.
  for(let i=width*4;i<data.length-4*width;i+=4){
    if(!data[i+3]&&data[i-4*width+3]&&data[i+4*width+3])
      for(let j=0;j<4;j++)data[i+j]=data[i-4*width+j]
  }
  c.putImageData(pixels,0,0)
  c.save()
  c.translate(130,15)
  c.scale(1,endTilt)
  function disk(r,fill){
    c.fillStyle=fill
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
  }
  const cap=c.createLinearGradient(-109,0,108,0)
  cap.addColorStop(0,'#eab16e')
  cap.addColorStop(.27,'#ffdc9b')
  cap.addColorStop(.9,'#b67a48')
  cap.addColorStop(1,'#996036')
  disk(103,cap)
  disk(73,'#fbd59a')
  const pocket=c.createLinearGradient(-22,-70,30,70)
  pocket.addColorStop(0,'#ab724a');pocket.addColorStop(.72,'#673c27');pocket.addColorStop(1,'#46281d')
  disk(67,pocket)
  c.restore()
  return bat
}

// Split the lathe along the shaft. Each band uses its own perspective
// scale, so the handle, grip and barrel stay together through the turn.
export function renderBat(c,bat,rolled,pose){
  const {len,width:w,turn=0,tip,handScale,facing=.105}=pose
  if(!tip){
    c.drawImage(bat,-w/2,-len,w,len)
    return
  }
  const near=handScale*23, far=tip.units
  const slices=20
  const end=d=>d*near/(d*near+(1-d)*far)
  const band=t=>2.77*(near+(far-near)*t)
  const draw=(image,alpha)=>{
    c.globalAlpha=alpha
    for(let i=0;i<slices;i++){
      const a=i/slices,b=(i+1)/slices
      const u=end(a),v=end(b)
      const width=band((u+v)/2)
      c.drawImage(image,0,(1-b)*height,image.width,height/slices,
        -width/2,-v*len,width,(v-u)*len+.85)
    }
  }
  if(turn<1)draw(bat,1)
  if(turn>0)draw(rolled,turn)
  c.globalAlpha=1
  // The hollow end is only visible when the barrel faces the viewer.
  if(facing>.04){
    const r=far*1.19
    c.save()
    c.translate(0,-len+far*.28)
    c.scale(1,facing)
    const cap=c.createLinearGradient(-r,0,r,0)
    for(const [stop,color] of [[0,'#ecb274'],[.25,'#ffe3af'],[.82,'#bb7e49'],[1,'#92522b']])cap.addColorStop(stop,color)
    c.fillStyle=cap
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
    const cup=c.createLinearGradient(0,-r,0,r)
    cup.addColorStop(0,'#4b291a');cup.addColorStop(.65,'#996133');cup.addColorStop(1,'#f3c685')
    c.fillStyle=cup
    c.beginPath();c.arc(0,0,r*.68,0,Math.PI*2);c.fill()
    c.restore()
  }
}
