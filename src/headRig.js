import { count, data } from './batterHead.js'
import { stride } from './mesh.js'

// The upper lid travels farther than the lower one. Blend back into the
// brow and tear ducts, stopping just past the lower rim at full closure.
// Both heads use this deformation in bind space, before the neck turns.
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
const bell=x=>Math.exp(-x*x)
function lidTravel(x,y,z){
  const u=Math.abs(x)
  if(z<2.93||u<.68||u>1.94||y<-.62||y>.23)return 0
  const aperture=smooth((u-.68)/.22)*smooth((1.94-u)/.22)*smooth((z-2.93)/.21)
  const upper=smooth((-y-.065)/.063)
  const close=-.015-.17*(u-1.29)**2
  const fold=upper*smooth((y+.62)/.374)+(1-upper)*smooth((.23-y)/.18)
  return aperture*fold*(close-y+(upper-.5)*.045)
}

// Small changes in blood flow around the cheeks and mouth break up
// the broad skin tone. Bake only once, preserving the painted creases.
function complexion(v,k){
  const x=Math.abs(v[k]),y=v[k+1],z=v[k+2]
  const cheek=bell((x-1.6)/.77)*bell((y-.75)/.54)
  const nose=bell(x/.45)*bell((y-.98)/.4)
  const lip=bell(x/.81)*bell((y-2.26)/.23)
  const warmth=smooth((z-1.95)/.85)*(.066*cheek+.071*nose+.155*lip)
  const brow=bell((y+.74-.36*(x-1.23)**2)/.123)*bell((x-1.23)/.75)
  const lashes=bell((y+.266-.55*(x-1.26)**2)/.057)*bell((x-1.25)/.54)
  const shade=1-smooth((z-2.79)/.49)*(.35*brow+.47*lashes)
  v[k+6]*=shade+.66*warmth
  v[k+7]*=shade-.41*warmth
  v[k+8]*=shade-.16*warmth
}

// Decode in the renderer's own thread. The main scene and load worker
// share this representation and each retains only one copy in bind space.
function unpack(){
  const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))
  const src=new DataView(bytes.buffer)
  const bind=new Float32Array(count*10),lids=new Float32Array(count)
  for(let i=0;i<count;i++){
    const j=13*i,k=10*i
    const length=Math.hypot(src.getInt8(j+6),src.getInt8(j+7),src.getInt8(j+8))
    for(let d=0;d<3;d++){
      bind[k+d]=src.getInt16(j+2*d,true)/4096
      bind[k+3+d]=src.getInt8(j+6+d)/length
      bind[k+6+d]=bytes[j+9+d]/255
    }
    bind[k+9]=bytes[j+12]/255
    complexion(bind,k)
    lids[i]=lidTravel(bind[k],bind[k+1],bind[k+2])
  }
  const indices=new Uint16Array((bytes.length-count*13)/8*6)
  for(let j=count*13,k=0;j<bytes.length;j+=8,k+=6){
    const a=src.getUint16(j,true),b=src.getUint16(j+2,true)
    const c=src.getUint16(j+4,true),d=src.getUint16(j+6,true)
    indices[k]=a;indices[k+1]=b;indices[k+2]=c
    indices[k+3]=a;indices[k+4]=c;indices[k+5]=d
  }
  return {bind,indices,lids}
}
const {bind,indices,lids}=unpack()

// Blend the head transform into the collar. The lower neck turns with
// the shoulders and the jaw is free to move as the eyes follow the pitch.
export function skinHead(mesh,p,[X,Y,Z]){
  const {head,neck}=p.world,blink=p.blink??0
  const {count:base,vertices:v,elements}=mesh
  if((base+count)*stride>v.length||elements+indices.length>mesh.indices.length)
    throw Error('Hitter geometry exceeds mesh capacity')
  const a=p.look+.55*(p.turn-p.look)
  const s=Math.sin(a),c=Math.cos(a)
  for(let i=0,j=base*stride;i<bind.length;i+=10,j+=stride){
    const t=bind[i+9],u=1-t
    const x=bind[i],y=bind[i+1]+blink*lids[i/10],z=bind[i+2]
    const r=bind[i+3],h=bind[i+4],f=bind[i+5]
    const xx=X.x*u+s*t,xz=X.z*u-c*t,zx=Z.x*u+c*t,zz=Z.z*u+s*t
    const px=head.x*u+(neck.x+.79*c)*t+xx*x+Y.x*u*y+zx*z
    const py=head.y*u+(neck.y-4.23)*t+(Y.y*u+t)*y+Z.y*u*z
    const pz=head.z*u+(neck.z+.79*s)*t+xz*x+Y.z*u*y+zz*z
    const nx=xx*r+Y.x*u*h+zx*f,ny=(Y.y*u+t)*h+Z.y*u*f,nz=xz*r+Y.z*u*h+zz*f
    const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    v[j]=px;v[j+1]=py;v[j+2]=pz
    v[j+3]=nx*inv;v[j+4]=ny*inv;v[j+5]=nz*inv
    v[j+6]=bind[i+6];v[j+7]=bind[i+7];v[j+8]=bind[i+8]
    v[j+9]=1;v[j+10]=x+.43*z;v[j+11]=bind[i+1]-.48*z
    const scale=112/(112+pz),sx=px*scale,sy=(py+16)*scale-16
    if(sx<mesh.left)mesh.left=sx
    if(sx>mesh.right)mesh.right=sx
    if(sy<mesh.top)mesh.top=sy
    if(sy>mesh.bottom)mesh.bottom=sy
  }
  for(let i=0;i<indices.length;i++)mesh.indices[elements+i]=base+indices[i]
  mesh.count+=count
  mesh.elements+=indices.length
}

// At pitching distance almost the entire face fits inside a dozen pixels.
// Collapse close vertices once in bind space, keeping finer spacing at
// the lids, nose and mouth. Preserve neck weights and baked crease color.
export function moundPortrait(){
  const cells=new Map(),points=[],map=new Uint16Array(count)
  for(let i=0;i<count;i++){
    const j=10*i,x=bind[j],y=bind[j+1],z=bind[j+2]
    const fine=z>2.3&&y<3&&y>-.9
    const eye=fine&&Math.abs(y+.16)<.55&&Math.abs(Math.abs(x)-1.25)<.78&&z>2.92
    const k=eye?11:fine?6:2.5
    const key=(eye?2<<24:fine?1<<24:0)+(Math.round(k*x)<<16)+(Math.round(k*y)<<8)+Math.round(k*z)
    let cell=cells.get(key)
    if(!cell){
      cell={index:points.length,n:0,values:new Float32Array(10)}
      cells.set(key,cell)
      points.push(cell)
    }
    map[i]=cell.index
    cell.n++
    for(let d=0;d<10;d++)cell.values[d]+=bind[j+d]
  }
  const verts=new Float32Array(points.length*10)
  const lids=new Float32Array(points.length),arc=new Float32Array(points.length)
  for(const {values,index,n} of points){
    for(let i=0;i<10;i++)values[i]/=n
    const [x,y,z]=values
    lids[index]=lidTravel(x,y,z)
    // Wrap skin grain around both cheeks instead of stretching it where
    // the jaw curves away from the camera. Hide the seam under the hair.
    arc[index]=3.4*Math.atan2(x,z)
    // A slightly wider jaw, a shorter bridge and a warmer complexion
    // distinguish the pitcher. Keep the ears and lids aligned to the cap.
    values[0]*=1+.075*Math.max(0,1-((y-2.8)/2)**2)
    values[1]*=-1
    values[2]-=.17*Math.max(0,z-3.8)
    values[4]*=-1
    // Fade the sideburns into short stubble across the jaw. Soften the
    // transition into the cheeks without covering the lips.
    const beard=smooth((y-2.58+.55*Math.abs(x))/.89)*smooth((z+.18)/1.5)
    const shade=1-.16*beard
    values[6]*=1.13*shade
    values[7]*=1.18*shade
    values[8]*=1.17*shade
    const norm=Math.hypot(values[3],values[4],values[5])||1
    for(let d=3;d<6;d++)values[d]/=norm
    verts.set(values,index*10)
  }
  const faces=[]
  for(let i=0;i<indices.length;i+=3){
    const a=map[indices[i]],b=map[indices[i+1]],c=map[indices[i+2]]
    if(a!==b&&a!==c&&b!==c)faces.push(a,b,c)
  }
  return {vertices:verts,lids,arc,indices:Uint16Array.from(faces),count:points.length}
}
