import { stride } from './mesh.js'

// The pitcher is typically only 110 pixels tall. Render to a cropped,
// supersampled layer and keep its buffers across pitches. No WebGL readback
// or second animation clock on the frames where the pitch is in flight.
let layer, image, depth, projected
const size=256
const shadows=new Float32Array(size*size)
function prepare(w,h){
  if(!image||image.width<w||image.height<h){
    const width=Math.ceil(Math.max(w,image?.width??0)/64)*64
    const height=Math.ceil(Math.max(h,image?.height??0)/64)*64
    image=new ImageData(width,height)
    depth=new Float32Array(width*height)
    if(layer){layer.canvas.width=width;layer.canvas.height=height}
  }else{
    image.data.fill(0,0,image.width*h*4)
  }
  depth.fill(-Infinity,0,image.width*h)
}

// The same half-open triangle scan conversion handles the key light and
// the catcher's eye. Larger z is nearer in both spaces. The shadow pass
// only needs depth, the camera pass also interpolates three color channels.
function draw(mesh,p,zBuffer,w,h,pitch,pixels){
  const {indices,elements}=mesh
  for(let i=0;i<elements;i+=3){
    let a=indices[i]*6,b=indices[i+1]*6,c=indices[i+2]*6
    if(p[a+1]>p[b+1]){const k=a;a=b;b=k}
    if(p[a+1]>p[c+1]){const k=a;a=c;c=k}
    if(p[b+1]>p[c+1]){const k=b;b=c;c=k}
    const ay=p[a+1],by=p[b+1],cy=p[c+1]
    const y0=Math.max(0,Math.ceil(ay)),y1=Math.min(h,Math.ceil(cy))
    if(y0>=y1)continue
    const ax=p[a],bx=p[b],cx=p[c]
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if(Math.abs(area)<1e-7)continue
    const ac=(cx-ax)/(cy-ay),ab=(bx-ax)/(by-ay||1),bc=(cx-bx)/(cy-by||1)
    const ux=(cy-ay)/area,uy=(ax-cx)/area
    const vx=(ay-by)/area,vy=(bx-ax)/area
    for(let y=y0;y<y1;y++){
      const start=ax+(y-ay)*ac,end=y<by?ax+(y-ay)*ab:bx+(y-by)*bc
      const x0=Math.max(0,Math.ceil(Math.min(start,end)))
      const x1=Math.min(w,Math.ceil(Math.max(start,end)))
      let u=(x0-ax)*ux+(y-ay)*uy,v=(x0-ax)*vx+(y-ay)*vy
      let dst=y*pitch+x0
      for(let x=x0;x<x1;x++,dst++,u+=ux,v+=vx){
        const t=1-u-v
        const z=t*p[a+2]+u*p[b+2]+v*p[c+2]
        if(z<=zBuffer[dst])continue
        zBuffer[dst]=z
        if(!pixels)continue
        const at=dst*4
        pixels[at]=t*p[a+3]+u*p[b+3]+v*p[c+3]
        pixels[at+1]=t*p[a+4]+u*p[b+4]+v*p[c+4]
        pixels[at+2]=t*p[a+5]+u*p[b+5]+v*p[c+5]
        pixels[at+3]=255
      }
    }
  }
}

// Orthographic view from an elevated bank of lights over third base.
// The basis stays fixed in stadium space when the thrower is mirrored.
function shadowMap(mesh,p,side,detail){
  const {vertices:v,count}=mesh
  // Frame the fingertips instead of the full body in grip study.
  const factor=detail?24:1.7,origin=detail?0:35
  for(let k=0;k<count;k++){
    const i=k*stride,j=k*6
    const x=v[i]*side,y=v[i+1]-origin,z=v[i+2]-origin
    p[j]=128+factor*(.535*x+.845*z)
    p[j+1]=128+factor*(.59*x+.713*y-.375*z)
    p[j+2]=-.60*x+.70*y+.38*z
  }
  shadows.fill(-Infinity)
  draw(mesh,p,shadows,size,size,size,null)
}
function visible(x,y,z){
  const ix=Math.floor(x),iy=Math.floor(y)
  if(ix<0||iy<0||ix>=size-1||iy>=size-1)return 1
  const dx=x-ix,dy=y-iy,k=iy*size+ix
  return (1-dy)*((1-dx)*(z>=shadows[k])+dx*(z>=shadows[k+1]))+
    dy*((1-dx)*(z>=shadows[k+size])+dx*(z>=shadows[k+size+1]))
}

const gloss=[.018,.056,.091,.54,.68,.022,.14,.026]
function channel(value){
  // Soft shoulder keeps the creases in sunlit whites from clipping.
  const x=Math.sqrt(value)
  return 255*(x-.44*Math.max(0,x-.81))
}
function light(v,i,p,j,side,d,eye,detail){
  const nx0=v[i+3],ny0=v[i+4],nz0=v[i+5]
  const facing=nz0+((eye-v[i+1])*ny0-v[i]*nx0)/d
  const s=facing<0?-1:1
  const nx=nx0*s*side,ny=ny0*s,nz=nz0*s
  const mat=v[i+9],r=v[i+6],g=v[i+7],b=v[i+8]
  if(mat===7){
    // Match the ball's warm left edge, white center and cool right side
    // in flight. Keep the grip legible under the shadow of the fingers.
    const edge=Math.max(0,1-Math.abs(facing))
    const fall=Math.max(0,.73*edge+.28*(nx-ny))
    const warm=Math.max(0,-nx+.33*ny-.34)
    const direct=detail?Math.min(1,Math.max(0,3*(-.60*nx+.70*ny+.38*nz))):1
    const value=detail?215+40*direct*visible(p[j],p[j+1],p[j+2]+.12):255
    p[j+3]=value*r*(1.02-.37*fall+.14*warm)
    p[j+4]=value*g*(1-.32*fall-.21*warm)
    p[j+5]=value*b*(.98-.22*fall-.41*warm)
    return
  }
  const key=Math.max(0,-.60*nx+.70*ny+.38*nz)
  const sky=Math.max(0,.48+.52*ny)
  const sun=Math.max(0,-.7*nx+.28*ny-.66*nz)
  const fill=Math.max(0,.68*nx+.53*ny+.5*nz)
  const edge=Math.max(0,1-Math.abs(facing)),rim=edge*edge
  const lit=key>0?visible(p[j],p[j+1],p[j+2]+(1.1-.62*key)*(detail?.08:1)):1
  const direct=key*(.16+.84*lit)
  let shine=Math.max(0,Math.min(1,2*nz*key-.38))
  shine*=shine;shine*=shine;shine*=shine;shine*=shine
  const spec=shine*gloss[mat]*lit
  // Thin skin around the fingers, cheeks and ears picks up warm bounce.
  const skin=mat===1?r*(.044+.112*sun):0
  const dirt=Math.min(1,Math.max(0,1-v[i+1]/13))
  // The setting sun grazes the third-base edge. Keep the right edge
  // blue from the lights along the upper deck. In the isolated grip
  // study both edges stay soft so the fingertips and seams remain clear.
  const amber=detail?0:rim*Math.max(0,-nx+.18*ny-.26*nz)
  const warm=rim*sun+.58*amber,cool=rim*fill
  const base=detail?.108:mat===1?.175:.076
  const roof=detail?0:sky*.062
  p[j+3]=channel(r*r*(base+.20*sky-roof+.92*direct+.22*fill+1.33*sun+.052*dirt)+warm*1.03+cool*.085+spec+skin)
  p[j+4]=channel(g*g*(base+.28*sky-.5*roof+.81*direct+.30*fill+.65*sun)+warm*.39+cool*.15+spec*.92+skin*.28)
  p[j+5]=channel(b*b*(base+.43*sky+.68*direct+.41*fill+.20*sun-.07*dirt)+warm*.12+cool*.27+spec*.8+skin*.05)
}

export function renderMound(c,mesh,lens){
  const {vertices:v,count}=mesh
  if(!count)return
  if(!projected||projected.length<count*6)projected=new Float32Array(v.length/stride*6)
  const p=projected
  const {x,y,scale,side,depth:distance,eye,releaseZ,detail=false}=lens
  const horizon=y-eye*scale
  shadowMap(mesh,p,side,detail)
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(let k=0;k<count;k++){
    const i=k*stride,j=k*6
    const d=distance+releaseZ-v[i+2],units=scale*distance/d
    const sx=x+side*v[i]*units,sy=horizon+(eye-v[i+1])*units
    light(v,i,p,j,side,d,eye,detail)
    p[j]=sx;p[j+1]=sy;p[j+2]=v[i+2]*distance/d
    left=Math.min(left,sx);right=Math.max(right,sx)
    top=Math.min(top,sy);bottom=Math.max(bottom,sy)
  }
  // Keep the sample grid fixed relative to the field as the bounds move.
  const ratio=Math.max(4/scale,2*(lens.dpi??globalThis.devicePixelRatio??1))
  left=Math.floor(left*ratio)/ratio;top=Math.floor(top*ratio)/ratio
  const dx=Math.ceil(right)-left,dy=Math.ceil(bottom)-top
  if(dx<=0||dy<=0)return
  const density=Math.min(ratio,Math.sqrt(330000/(dx*dy)))
  const w=Math.ceil(dx*density),h=Math.ceil(dy*density)
  prepare(w+2,h+2)
  for(let j=0;j<count*6;j+=6){
    p[j]=(p[j]-left)*density-.5
    p[j+1]=(p[j+1]-top)*density-.5
  }
  const data=image.data,pitch=image.width
  draw(mesh,p,depth,w,h,pitch,data)

  // Contact darkening on the far side of creases and intersecting parts.
  const a=Math.max(1,Math.round((detail?.045:.46)*scale*density)),b=a*pitch
  for(let y=a;y<h-a;y++)for(let i=y*pitch+a;i<y*pitch+w-a;i++){
    if(!data[4*i+3])continue
    const z=depth[i]+(detail?.06:.58)
    const delta=Math.max(0,Math.max(depth[i-a],depth[i+a])-z)
      +Math.max(0,Math.max(depth[i-b],depth[i+b])-z)
    if(delta>0){
      const occlusion=1-(detail?.23:.32)*Math.min(1,delta*.47)
      data[4*i]*=occlusion
      data[4*i+1]*=occlusion
      data[4*i+2]*=occlusion
    }
  }
  if(!c)return {image,w,h,left,top,width:w/density,height:h/density}
  if(!layer){
    const canvas=document.createElement('canvas')
    canvas.width=image.width;canvas.height=image.height
    layer=canvas.getContext('2d')
  }
  layer.putImageData(image,0,0,0,0,w+2,h+2)
  c.save()
  c.imageSmoothingQuality='medium'
  c.drawImage(layer.canvas,0,0,w,h,left,top,w/density,h/density)
  c.restore()
}
