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
  ctx.font='800 25px Barlow, sans-serif'
  ctx.letterSpacing='5px'
  ctx.fillText('PRO MAPLE  •  33',0,55)
  return ctx.getImageData(0,0,260,680).data
}

// Unwrap the entire circumference once. Keeping the ink in the same material
// coordinates as the fibres avoids ghosted logos when the bat rolls over.
const tau=2*Math.PI, circumference=768
const tones=new Int8Array(circumference*height)
const print=new Uint8Array(circumference*900)
const radii=new Float32Array(height)
const slopeLight=new Float32Array(height)
let ready=false
function bakeGrain(){
  const logo=ink()
  let seed=3344
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const fibres=Float32Array.from({length:1024},()=>random()-.5)
  const sides=Array.from({length:circumference},(_,i)=>{
    const u=(i/circumference-.5)*tau
    return {x:Math.sin(u),z:Math.cos(u),letter:Math.round(130+126*u)}
  })
  for(let y=0;y<2473;y++){
    const {radius:r,slope}=curve(y)
    radii[y]=r
    slopeLight[y]=(1+slope*.29)/Math.sqrt(1+slope*slope)
    const drift=y*.009+1.4*Math.sin(.004*y)
    const coreX=36+14*Math.sin(y*.0027)
    const coreZ=-216+16*Math.cos(y*.0037)
    const stripe=(y>=826&&y<=832)||(y>=844&&y<=867)||(y>=879&&y<=885)
    for(let i=0;i<circumference;i++){
      const at=y*circumference+i
      if(y>=1770){
        // Slightly raised overlapped edges and perforations in black wrap.
        const phase=(y+38-38*i/circumference)%38
        const seam=phase<3?15:phase>33?-13:phase>30?5:0
        const hole=(i+((y>>4)&1)*18)%36<7&&y%16<3
        tones[at]=(y<1792||y>2407?7:seam+4*Math.cos(phase*tau/38)-(hole?12:0))+7*(random()-.5)
        continue
      }
      const side=sides[i]
      const x=side.x*r, z=side.z*r
      // The turn cuts through successive growth rings. Longitudinal pores
      // follow the timber rather than the circumference of each new ring.
      const cut=Math.sqrt((x-coreX)**2+(z-coreZ)**2)
      const phase=cut*.475+.84*Math.sin(cut*.15+y*.002)
      const band=.5+.5*Math.cos(phase)
      const fibre=x*.92+z*.31+drift+.8*Math.sin(cut*.032+y*.007)
      // Let broad annual rings carry the colour once the bat shrinks
      // to game size. Coarse pores sparkle at small viewing angles.
      const pulp=fibres[Math.floor(fibre*.97)&1023]*9+fibres[Math.floor(fibre*.31)&1023]*6
      const pore=random()<.018?13:0
      tones[at]=pulp-17*band**6+5*Math.sin(phase)+7*Math.cos(cut*.12)+5*(random()-.5)-pore+4
      if(stripe) print[at]=255
      else if(y>=95&&y<775&&side.letter>=0&&side.letter<260)
        print[at]=logo[((y-95)*260+side.letter)*4+3]
    }
  }
  ready=true
}

// The sunset, sky and banks of stadium lights stay fixed in the reflected
// environment while the maple and its varnish turn beneath them.
const lights=[
  [-.97,.037,67,36,9],[-.68,.1,32,23,14],[-.63,.024,45,39,27],
  [-.39,.28,16,17,19],[.24,.17,9,10,11],[.72,.065,19,24,36],
  [.91,.019,35,39,49],[.99,.014,67,58,48]
]
const normals=Array.from({length:2049},(_,i)=>{
  const x=i/1024-1, z=Math.sqrt(1-x*x)
  const shade=.33+.64*Math.max(0,-x*.7+z*.63)+.084*(1-Math.abs(x))
  let red=0, green=0, blue=0
  for(const [center,spread,r,g,b] of lights){
    const a=Math.exp(-(((x-center)/spread)**2))
    red+=r*a; green+=g*a; blue+=b*a
  }
  return {u:Math.asin(x)*circumference/tau,shade,red,green,blue}
})

// Reuse a staging surface just large enough for the projected bat. The
// full-resolution idle view is drawn directly from its cached image.
let scratch
function raster(c, pixels, w, h, tip, handle, length, facing, roll,finish) {
  const [red,green,blue]=finish?.grain??[224,157,92]
  const dark=red<200
  const data=pixels.data
  const offset=(h-length)*.5
  const rotation=circumference*(1.5-(roll%tau)/tau)
  const stride=pixels.width
  data.fill(0,0,h*stride*4)
  for(let row=0;row<h;row++){
    // Invert perspective continuously along the shaft, including the depth
    // of the visible half of the cylinder. No strips or overlapping edges.
    const t=(row+.5-offset)/length
    const scale=tip+(handle-tip)*t
    const axial=height*t*handle/scale-15
    const bend=height*handle*tip/(length*scale)*facing
    const r=axial<35?125:axial>=2400?68:radii[axial|0]
    const radius=Math.min(w*.5,Math.ceil((r+2)*scale))
    for(let x=-radius;x<radius;x++){
      const local=(x+.5)/scale
      const chord=Math.sqrt(Math.max(0,r*r-local*local))
      const depth=bend*chord
      // Behind the lip, include the far-facing half of the rounded nose
      // until it meets the end grain. This closes the cup at steep angles.
      const lip=bend>0&&axial-depth<31
      const y=Math.round(lip?Math.min(31,axial+depth):axial-depth)
      if(y<0||y>2472)continue
      const edge=(radii[y]-Math.abs(local))*scale+.5
      if(edge<=0)continue
      const nx=Math.max(-1,Math.min(1,local/radii[y]))
      const n=normals[Math.round(nx*1024)+1024]
      const uv=Math.floor(n.u+rotation)%circumference+y*circumference
      const tone=tones[uv]
      const diffuse=n.shade*slopeLight[y]
      const at=(row*stride+w*.5+x)*4
      if(y>=1770){
        const leather=(31+tone)*diffuse
        data[at]=9+leather+n.red*.20
        data[at+1]=10+leather+n.green*.23
        data[at+2]=14+leather+n.blue*.32
      }else{
        let ink=y<890?print[uv]/255:0
        // Filter the ink when several texels share a screen pixel. This
        // keeps the narrow stripes and the fine lettering from flickering.
        if(y>90&&y<890&&length<1300){
          const step=length<750?circumference*2:circumference
          ink=(ink*2+(print[uv-step-1]+print[uv-step+1]+print[uv+step-1]+print[uv+step+1])/255)/6
        }
        const lacquer=diffuse*(1-ink*.95)
        const glint=(1-ink*.68)*(.88+tone*.003)*slopeLight[y]
        const foil=dark&&y<790?ink*diffuse:0
        data[at]=(red+tone)*lacquer+n.red*glint+13+foil*239
        data[at+1]=(green+tone)*lacquer+n.green*glint+9+foil*210
        data[at+2]=(blue+tone*.82)*lacquer+n.blue*glint+8+foil*161
      }
      data[at+3]=255*Math.min(1,edge)
    }
  }
  // Interpolation at the edge of a smaller crop can otherwise mix in
  // the edge of the previous bat, especially after changing finishes.
  if(w<stride)c.clearRect(w,0,2,h+2)
  if(h<pixels.height)c.clearRect(0,h,w,2)
  c.putImageData(pixels,0,0,0,0,w,h)
  if(facing>.012)cup(c,w/2,offset+15*length*tip/(height*handle),tip*108,facing,roll,dark?finish.wood:null)
}

function cup(c,x,y,r,facing,roll,stain){
  c.save()
  c.translate(x,y)
  c.scale(r,r*facing)
  function disk(size,fill){
    c.fillStyle=fill
    c.beginPath();c.arc(0,0,size,0,tau);c.fill()
  }
  const cap=c.createLinearGradient(-1,-.2,1,.3)
  for(const [t,color] of [[0,'#dc9753'],[.21,'#ffdfab'],[.58,'#eeb977'],[1,'#a76d3f']])
    cap.addColorStop(t,color)
  disk(1,cap)
  if(stain){
    c.globalAlpha=.71
    disk(1,stain)
    c.globalAlpha=1
  }
  c.save()
  c.clip()
  c.rotate(roll)
  c.lineWidth=.018
  c.strokeStyle='#85452546'
  for(let d=1.2;d<3.3;d+=.14){
    c.beginPath();c.arc(.3,-2.18,d,0,tau);c.stroke()
  }
  c.restore()
  disk(.732,'#ffe2ae')
  const pocket=c.createRadialGradient(.16,.39,0,0,0,.71)
  pocket.addColorStop(0,'#c1824f')
  pocket.addColorStop(.54,'#884623')
  pocket.addColorStop(.95,'#492515')
  pocket.addColorStop(1,'#432619')
  disk(.695,pocket)
  c.restore()
}

export function makeBat(endTilt=.105,finish){
  if(!ready)bakeGrain()
  const bat=document.createElement('canvas')
  bat.width=width;bat.height=height
  const c=bat.getContext('2d')
  raster(c,c.createImageData(width,height),width,height,1,1,height,endTilt,0,finish)
  return bat
}

let resting
export function renderBat(c,bat,pose){
  const {len,width:w,turn=0,tip,handScale,facing=.105}=pose
  if(!tip){
    if(pose.style&&pose.style.batFinish!=='Natural'){
      const finish=pose.style.finish
      if(resting?.finish!==finish)resting={finish,bat:makeBat(.105,finish)}
      bat=resting.bat
    }
    c.drawImage(bat,-w/2,-len,w,len)
    return
  }
  if(len<1)return
  const near=handScale*23*2.77/width, far=tip.units*2.77/width
  const span=Math.max(near,far)*width
  if(Math.max(pose.x,tip.x)<-span||Math.max(pose.y,tip.y)<-span)return
  const length=len+Math.abs(facing)*span+4
  const ratio=Math.min(132/span,1320/length,1.3*(globalThis.devicePixelRatio||1))
  const cols=Math.ceil(span*ratio*.5)*2
  const rows=Math.ceil(length*ratio)
  if(!scratch||cols>scratch.canvas.width||rows>scratch.canvas.height){
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(scratch?.canvas.width??0,Math.ceil(cols/48)*48)
    canvas.height=Math.max(scratch?.canvas.height??0,Math.ceil(rows/512)*512)
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    scratch={canvas,ctx,pixels:ctx.createImageData(canvas.width,canvas.height)}
  }
  const roll=pose.roll??-2.65*turn
  raster(scratch.ctx,scratch.pixels,cols,rows,far*ratio,near*ratio,len*ratio,facing,roll,pose.style?.finish)
  c.drawImage(scratch.canvas,0,0,cols,rows,-cols/(2*ratio),-(rows/ratio+len)*.5,cols/ratio,rows/ratio)
}
