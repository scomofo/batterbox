import { stride } from './mesh.js'

// A small depth-tested layer over the maple bat. The handle mesh participates
// in the depth test but leaves the original wood and tape visible through it.
let layer, image, depth, projected
function prepare(w,h){
  if(!layer)layer=document.createElement('canvas').getContext('2d')
  if(!image||image.width<w||image.height<h){
    const canvas=layer.canvas
    canvas.width=Math.ceil(Math.max(w,canvas.width)/64)*64
    canvas.height=Math.ceil(Math.max(h,canvas.height)/64)*64
    image=layer.createImageData(canvas.width,canvas.height)
    depth=new Float32Array(canvas.width*canvas.height)
  }else{
    depth.fill(0,0,image.width*h)
    image.data.fill(0,0,image.width*h*4)
  }
}

// Two-sided leather, with a soft overhead key, cool skylight, and the
// sunset grazing the outer edges. Keep lighting fixed when mirroring.
function light(v,i,p,j,side){
  const x=v[i],y=v[i+1],z=v[i+2]
  const view=1/Math.sqrt(x*x+y*y+z*z)
  const facing=-(x*v[i+3]+y*v[i+4]+z*v[i+5])*view
  const sign=facing<0?-1:1
  const nx=v[i+3]*sign,ny=v[i+4]*sign,nz=v[i+5]*sign
  const key=Math.max(0,.52*nx*side-.72*ny-.46*nz)
  const sky=Math.max(0,.48-.52*ny)
  const sun=Math.max(0,.66*nx*side-.3*ny+.69*nz)
  const rim=(1-Math.abs(facing))**3*sun
  const shine=Math.max(0,2*Math.abs(facing)*key+(.52*x*side-.72*y-.46*z)*view)
  const spec=shine**16*(v[i+9]===2?.085:.015)
  const r=v[i+6],g=v[i+7],b=v[i+8]
  p[j+3]=255*Math.sqrt(r*r*(.12+.15*sky+.83*key+.49*sun)+rim*.37+spec)
  p[j+4]=255*Math.sqrt(g*g*(.13+.22*sky+.72*key+.24*sun)+rim*.15+spec)
  p[j+5]=255*Math.sqrt(b*b*(.17+.34*sky+.59*key+.08*sun)+rim*.04+spec)
}

export function drawGripMesh(ctx,mesh,eye,width,height,side){
  const {vertices:v,indices,count,elements}=mesh
  if(!projected||projected.length<count*6)projected=new Float32Array(v.length/stride*6)
  const p=projected
  let left=width,top=height,right=0,bottom=0
  for(let k=0;k<count;k++){
    const i=k*stride,j=k*6
    const inv=1/v[i+2]
    const x=eye.x+v[i]*eye.f*inv,y=eye.y+v[i+1]*eye.f*inv
    p[j]=x;p[j+1]=y;p[j+2]=inv
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  left=Math.max(0,Math.floor(left))
  top=Math.max(0,Math.floor(top))
  const dx=Math.min(width,Math.ceil(right))-left,dy=Math.min(height,Math.ceil(bottom))-top
  if(dx<=0||dy<=0)return
  // Supersample the cropped hand area, budgeting for very large displays.
  const scale=Math.min(2,Math.max(1,1680/height),Math.sqrt(320000/(dx*dy)))
  const w=Math.ceil(dx*scale),h=Math.ceil(dy*scale)
  // Clear a border too, so filtered draws cannot pick up the prior frame.
  prepare(w+2,h+2)
  for(let k=0;k<count;k++){
    const i=k*stride,j=k*6
    p[j]=(p[j]-left)*scale-.5
    p[j+1]=(p[j+1]-top)*scale-.5
    if(v[i+9]!==5)light(v,i,p,j,side)
  }
  const data=image.data,pitch=image.width
  for(let i=0;i<elements;i+=3){
    let a=indices[i]*6,b=indices[i+1]*6,c=indices[i+2]*6
    // Sort by Y and visit only the covered span of each scan line. A
    // foreshortened sleeve can have very long, thin triangles.
    if(p[a+1]>p[b+1]){const k=a;a=b;b=k}
    if(p[a+1]>p[c+1]){const k=a;a=c;c=k}
    if(p[b+1]>p[c+1]){const k=b;b=c;c=k}
    const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1]
    const y0=Math.max(0,Math.ceil(ay)),y1=Math.min(h,Math.ceil(cy))
    if(y0>=y1||Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>=w)continue
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if(Math.abs(area)<1e-7)continue
    // A horizontal edge always falls outside its half-open row interval.
    const ac=(cx-ax)/(cy-ay),ab=(bx-ax)/(by-ay||1),bc=(cx-bx)/(cy-by||1)
    const ux=(cy-ay)/area,uy=(ax-cx)/area
    const vx=(ay-by)/area,vy=(bx-ax)/area
    const mask=v[indices[i]*stride+9]===5
    for(let y=y0;y<y1;y++){
      const start=ax+(y-ay)*ac,end=y<by?ax+(y-ay)*ab:bx+(y-by)*bc
      const x0=Math.max(0,Math.ceil(Math.min(start,end)))
      const x1=Math.min(w,Math.ceil(Math.max(start,end)))
      let u=(x0-ax)*ux+(y-ay)*uy,vv=(x0-ax)*vx+(y-ay)*vy
      let dst=y*pitch+x0
      for(let x=x0;x<x1;x++,dst++,u+=ux,vv+=vx){
        const t=1-u-vv
        const z=t*p[a+2]+u*p[b+2]+vv*p[c+2]
        if(z<=depth[dst])continue
        depth[dst]=z
        const at=dst*4
        if(mask){data[at+3]=0;continue}
        data[at]=t*p[a+3]+u*p[b+3]+vv*p[c+3]
        data[at+1]=t*p[a+4]+u*p[b+4]+vv*p[c+4]
        data[at+2]=t*p[a+5]+u*p[b+5]+vv*p[c+5]
        data[at+3]=255
      }
    }
  }
  // Shade leather tucked under a nearby finger or strap. The threshold
  // for a depth step in inches scales with the square of reciprocal depth.
  const step=Math.max(1,Math.round(.002*eye.f*scale))
  for(let y=step;y<h-step;y++)for(let i=y*pitch+step;i<y*pitch+w-step;i++){
    if(!data[i*4+3])continue
    const z=depth[i],gap=.15*z*z
    const around=Math.max(0,Math.max(depth[i-step],depth[i+step])-z-gap)
      +Math.max(0,Math.max(depth[i-step*pitch],depth[i+step*pitch])-z-gap)
    if(around>0){
      const shadow=1-.22*Math.min(1,around/(gap*5))
      data[i*4]*=shadow
      data[i*4+1]*=shadow
      data[i*4+2]*=shadow
    }
  }
  layer.putImageData(image,0,0,0,0,w+2,h+2)
  ctx.drawImage(layer.canvas,0,0,w,h,left,top,w/scale,h/scale)
}
