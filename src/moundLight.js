import { stride } from './mesh.js'
import { playerSurface,surfaceSample } from './playerSurface.js'
import { applyInk, shirtInk } from './moundScript.js'

// The pitcher is typically only 110 pixels tall. Render to a cropped,
// supersampled layer and keep its buffers across pitches. No WebGL readback
// or second animation clock on the frames where the pitch is in flight.
let layer, image, depth, projected, surface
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
function draw(mesh,p,zBuffer,w,h,pitch,pixels,side=1,scale=0,density=1){
  const vtx=mesh.vertices
  const ink=pixels&&scale&&shirtInk(scale*density)
  // Resolve knit only in the enlarged view. At the live plate camera
  // these details would be subpixel noise against the approaching ball.
  const grain=Math.max(0,Math.min(1,(scale-3.8)/4))
  if(grain)surface??=playerSurface()
  const {indices,elements}=mesh
  for(let i=0;i<elements;i+=3){
    let a=indices[i]*6,b=indices[i+1]*6,c=indices[i+2]*6
    if(p[a+1]>p[b+1]){const k=a;a=b;b=k}
    if(p[a+1]>p[c+1]){const k=a;a=c;c=k}
    if(p[b+1]>p[c+1]){const k=b;b=c;c=k}
    const ay=p[a+1],by=p[b+1],cy=p[c+1]
    const y0=Math.max(0,Math.ceil(ay)),y1=Math.min(h,Math.ceil(cy))
    if(y0>=y1)continue
    // Each projected position takes six floats and each source vertex twelve.
    const ia=a*2,ib=b*2,ic=c*2
    const skin=grain&&vtx[ia+9]===1&&vtx[ia+10]!==-1
    const cloth=ink&&vtx[ia+9]===0&&vtx[ia+10]!==-1
    // Exclude the UV seam at the center of the back.
    const print=cloth&&vtx[ia+10]<2.5&&Math.abs(vtx[ia+10]-vtx[ib+10])<1&&Math.abs(vtx[ia+10]-vtx[ic+10])<1
    const ax=p[a],bx=p[b],cx=p[c]
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if(Math.abs(area)<1e-7)continue
    const ac=(cx-ax)/(cy-ay),ab=(bx-ax)/(by-ay||1),bc=(cx-bx)/(cy-by||1)
    const ux=(cy-ay)/area,uy=(ax-cx)/area
    const vx=(ay-by)/area,vy=(bx-ax)/area
    let strength=0
    if(cloth&&grain){
      // Fade the weave under foreshortening. A zoomed sleeve can
      // still wrap many texels into one pixel as the arm rotates.
      const sx=vtx[ib+10]-vtx[ia+10],tx=vtx[ic+10]-vtx[ia+10]
      const sy=vtx[ib+11]-vtx[ia+11],ty=vtx[ic+11]-vtx[ia+11]
      const span=Math.max(287*(Math.abs(sx*ux+tx*vx)+Math.abs(sx*uy+tx*vy)),
        158*(Math.abs(sy*ux+ty*vx)+Math.abs(sy*uy+ty*vy)))
      strength=grain*Math.max(0,Math.min(1,(2.5-span)*.66))
    }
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
        if(skin){
          // Sample pores in the mesh's original coordinates. The extra
          // contrast below the cheekbones resolves as short stubble.
          const x=t*vtx[ia+10]+u*vtx[ib+10]+v*vtx[ic+10]
          const y=t*vtx[ia+11]+u*vtx[ib+11]+v*vtx[ic+11]
          const beard=Math.min(1,Math.max(0,-y-2.28+.45*Math.abs(x)))
          const shade=1+grain*(surfaceSample(surface,x*21,y*18,3)-128)*(.00028+.001*beard)
          pixels[at]*=shade
          pixels[at+1]*=shade
          pixels[at+2]*=shade
        }else if(cloth){
          // Mirror the pattern back when the rig throws left-handed.
          const x=.5+side*(t*vtx[ia+10]+u*vtx[ib+10]+v*vtx[ic+10]-.5)
          const y=t*vtx[ia+11]+u*vtx[ib+11]+v*vtx[ic+11]
          if(strength){
            const shade=1+strength*(surfaceSample(surface,x*287,y*158,2)-128)*.00018
            pixels[at]*=shade
            pixels[at+1]*=shade
            pixels[at+2]*=shade
          }
          if(print&&x>=0&&x<1&&y>=0&&y<1)applyInk(pixels,at,ink,x,y)
        }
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
// A finite bank subtends a soft edge. Ease the depth comparison before
// interpolation to avoid flashing as the bill or hand passes a texel.
function penumbra(d,scale){
  const t=Math.max(0,Math.min(1,.5+scale*d))
  return t*t*(3-2*t)
}
function visible(x,y,z,scale){
  const ix=Math.floor(x),iy=Math.floor(y)
  if(ix<0||iy<0||ix>=size-1||iy>=size-1)return 1
  const dx=x-ix,dy=y-iy,k=iy*size+ix
  return (1-dy)*((1-dx)*penumbra(z-shadows[k],scale)+dx*penumbra(z-shadows[k+1],scale))+
    dy*((1-dx)*penumbra(z-shadows[k+size],scale)+dx*penumbra(z-shadows[k+size+1],scale))
}

const gloss=[.018,.056,.091,.54,.68,.022,.14,.026]
function channel(value){
  // Soft shoulder keeps the creases in sunlit whites from clipping.
  const x=Math.sqrt(Math.max(0,value))
  return 255*(x-.44*Math.max(0,x-.81))
}
function light(v,i,p,j,side,d,eye,detail,night){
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
    const value=detail?215+40*direct*visible(p[j],p[j+1],p[j+2]+.12,21):255
    p[j+3]=value*r*(1.02-.37*fall+.14*warm)
    p[j+4]=value*g*(1-.32*fall-.21*warm)
    p[j+5]=value*b*(.98-.22*fall-.41*warm)
    return
  }
  const key=Math.max(0,-.60*nx+.70*ny+.38*nz)
  const sky=Math.max(0,.48+.52*ny)
  // The high outfield bank replaces the low sun at night. The key
  // light keeps the same direction, so its depth pass serves both.
  const rear=Math.max(0,night?-.60*nx+.58*ny-.55*nz:-.7*nx+.28*ny-.66*nz)
  const fill=Math.max(0,.68*nx+.53*ny+.5*nz)
  const edge=Math.max(0,1-Math.abs(facing)),rim=edge*edge
  const lit=key>0?visible(p[j],p[j+1],p[j+2]+(1.1-.62*key)*(detail?.08:1),detail?21:1.51):1
  // The jersey and cap scatter a little of the key around their folds.
  // Preserve the sharper terminator on the hard, polished surfaces.
  const direct=(mat===0?.17*key*key+.74*key+.09:key)*(.16+.84*lit)
  let shine=Math.max(0,Math.min(1,2*nz*key-.38))
  shine*=shine;shine*=shine;shine*=shine;shine*=shine
  // Skin and cloth highlights spread across the normal field. Attenuate
  // the rim on dark, recessed details inside the face or a deep crease.
  const reflect=detail?1:Math.min(1,r*1.65+.09)
  // Skin absorbs light at glancing angles. Suppress false specular
  // streaks in deep, shaded folds, especially between chin and collar.
  const scatter=mat===1&&!detail?.31+.69*Math.min(1,1.75*r)*(.28+.72*lit):1
  // The bank over first base glints across the far side of the face,
  // leather and cloth. Its reflection is broader than the key light.
  let bank=detail?0:Math.max(0,Math.min(1,2*nz*fill-.5))
  bank*=bank
  const cloth=mat===0?.048*bank*reflect:0
  bank*=bank;bank*=bank
  const leather=mat===2?(.33+.67*reflect)*rim*lit:0
  const sheen=bank*gloss[mat]*reflect*scatter+.083*leather*fill+cloth
  const spec=shine*gloss[mat]*lit*reflect*scatter+.095*leather*key
  // Thin skin around the fingers, cheeks and ears picks up warm bounce.
  const skin=mat===1?r*(.039+.14*rear):0
  const dirt=Math.min(1,Math.max(0,1-v[i+1]/13))
  // Keep a soft edge in the isolated grip study so the seams stay clear.
  const grazing=detail?0:rim*Math.max(0,-nx+.18*ny-.26*nz)
  const edgeLight=(rim*rear+.64*grazing)*reflect*scatter,cool=rim*fill*reflect*scatter
  const base=detail?.108:mat===1?.134:.059
  // Warm bounce from the dirt beneath the bill and a cooler return from
  // the bank over first base keep the profile legible as the head turns.
  const bounce=detail?0:Math.max(0,.56*nz-.65*ny-.19*nx)
  if(night){
    // Less diffuse sky above the cap. Neutral white from the front
    // keeps faces warm while the two banks light the silhouette blue.
    p[j+3]=channel(r*r*(base+.081*sky+1.12*direct+.29*fill+.38*rear+.06*dirt+.105*bounce)+edgeLight*.29+cool*.18+spec+skin+.29*sheen)
    p[j+4]=channel(g*g*(base+.125*sky+1.13*direct+.37*fill+.61*rear+.056*bounce)+edgeLight*.54+cool*.33+spec*1.04+skin*.28+.47*sheen)
    p[j+5]=channel(b*b*(base+.205*sky+1.17*direct+.51*fill+1.04*rear+.036*bounce)+edgeLight*.99+cool*.62+spec*1.12+skin*.05+.77*sheen)
  }else{
    const roof=detail?0:sky*.051
    p[j+3]=channel(r*r*(base+.2*sky-roof+.94*direct+.19*fill+1.14*rear+.06*dirt+.095*bounce)+edgeLight*1.22+cool*.087+spec+skin+.19*sheen)
    p[j+4]=channel(g*g*(base+.29*sky-.5*roof+.8*direct+.27*fill+.54*rear+.048*bounce)+edgeLight*.43+cool*.18+spec*.92+skin*.28+.31*sheen)
    p[j+5]=channel(b*b*(base+.434*sky+.68*direct+.42*fill+.18*rear-.07*dirt+.032*bounce)+edgeLight*.13+cool*.34+spec*.8+skin*.05+.59*sheen)
  }
}

function cavity(distance,bias){
  if(distance<=bias||distance>=8)return 0
  return Math.min(1,(distance-bias)*.98)*(1-.125*distance)
}

export function renderMound(c,mesh,lens){
  const {vertices:v,count}=mesh
  if(!count)return
  if(!projected||projected.length<count*6)projected=new Float32Array(v.length/stride*6)
  const p=projected
  const {x,y,scale,side,depth:distance,eye,releaseZ,detail=false,night=false}=lens
  const horizon=y-eye*scale
  shadowMap(mesh,p,side,detail)
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(let k=0;k<count;k++){
    const i=k*stride,j=k*6
    const d=distance+releaseZ-v[i+2],units=scale*distance/d
    const sx=x+side*v[i]*units,sy=horizon+(eye-v[i+1])*units
    light(v,i,p,j,side,d,eye,detail,night)
    p[j]=sx;p[j+1]=sy;p[j+2]=v[i+2]*distance/d
    left=Math.min(left,sx);right=Math.max(right,sx)
    top=Math.min(top,sy);bottom=Math.max(bottom,sy)
  }
  // Keep the sample grid fixed relative to the field as the bounds move.
  const dpi=lens.dpi??globalThis.devicePixelRatio??1
  const ratio=lens.fast?Math.max(2.5/scale,1.25*dpi):Math.max(4/scale,2*dpi)
  left=Math.floor(left*ratio)/ratio;top=Math.floor(top*ratio)/ratio
  const dx=Math.ceil(right)-left,dy=Math.ceil(bottom)-top
  if(dx<=0||dy<=0)return
  // Allow extra samples in the enlarged delivery study. The live
  // plate view and grip study retain their original pixel budget.
  const budget=scale>3&&!detail?Math.min(1800000,scale*122000):330000
  const density=Math.min(ratio,Math.sqrt(budget/(dx*dy)))
  const w=Math.ceil(dx*density),h=Math.ceil(dy*density)
  prepare(w+2,h+2)
  for(let j=0;j<count*6;j+=6){
    p[j]=(p[j]-left)*density-.5
    p[j+1]=(p[j+1]-top)*density-.5
  }
  const data=image.data,pitch=image.width
  draw(mesh,p,depth,w,h,pitch,data,side,detail?0:scale,density)

  // Nearby surfaces occlude the light much more than distant ones.
  // Taper the effect with depth to avoid outlining the glove on the
  // shirt when the two are several inches apart.
  const a=Math.max(1,Math.round((detail?.045:.38)*scale*density)),b=a*pitch
  const soft=Math.max(1,a>>1),dySoft=soft*pitch
  for(let y=a;y<h-a;y++)for(let i=y*pitch+a;i<y*pitch+w-a;i++){
    if(!data[4*i+3])continue
    const z=depth[i]
    const dx=Math.max(depth[i-a],depth[i+a])-z
    const dy=Math.max(depth[i-b],depth[i+b])-z
    let shadow
    if(detail){
      shadow=.23*Math.min(1,.43*(Math.max(0,dx-.06)+Math.max(0,dy-.06)))
    }else{
      if(Math.max(dx,dy)<.24)continue
      const nearX=Math.max(depth[i-soft],depth[i+soft])-z
      const nearY=Math.max(depth[i-dySoft],depth[i+dySoft])-z
      shadow=.14*(cavity(dx,.53)+cavity(dy,.53))+.24*(cavity(nearX,.26)+cavity(nearY,.26))
    }
    if(shadow>0){
      const occlusion=1-Math.min(.43,shadow)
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
