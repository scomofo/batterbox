import { exhale } from './playerDynamics.js'
import { count, data } from './batterHead.js'
import { add, bindPart, mul, placePart, pt, stride } from './mesh.js'

const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
const bell=x=>Math.exp(-x*x)

// One continuous cornea, with a dark limbal ring around a chestnut iris.
// Build the bands once in eye space. The upper lid shades the top half
// while the lower iris picks up a warm reflection from the infield.
const radius=.565
function buildEye(m){
  const bands=[
    [.036,0x151216],[.094,0x141116],[.104,0x4a2d20],
    [.133,0x99613b],[.177,0x75442b],[.195,0x42271f],
    [.213,0x302121],[.224,0xb9aaa0],[.30,0xddd3c5],
    [.42,0xd3c2b4],[.51,0xb39384],[.56,0x986f62],[.54,0x85594d],
  ]
  const cols=18
  m.grid(cols,bands.length-1,(u,v)=>{
    const r=bands[Math.round(v*(bands.length-1))][0],a=u*2*Math.PI
    const dome=.024*(1-smooth(r/.225))
    // Turn the last ring behind the equator so the far corner stays
    // filled when the hitter looks across the plate.
    const depth=Math.sqrt(radius*radius-r*r)*(v===1?-1:1)
    return pt(r*Math.cos(a),r*Math.sin(a),depth+dome)
  },'#ffffff','rubber')
  // Fill the center without collapsing a ring into degenerate faces.
  for(let i=1;i<cols-1;i++){
    m.indices[m.elements++]=0
    m.indices[m.elements++]=i
    m.indices[m.elements++]=i+1
  }
  const v=m.vertices
  for(let row=0;row<bands.length;row++){
    const [r,rgb]=bands[row]
    for(let i=0;i<cols;i++){
      const j=(row*cols+i)*stride
      const shade=1-(r<.22?.4:.18)*smooth((.035-v[j+1])/.2)
      for(let k=0;k<3;k++)v[j+6+k]=shade*((rgb>>(16-8*k))&255)/255
    }
  }
  m.ball(pt(-.057,-.041,.584),.035,.026,.013,'#f8eed7','rubber',null,6)
}
let eye
export function placeEyes(m,origin,side,down,front,p){
  eye??=bindPart(buildEye)
  // Rotate the pupil around the center of the eye. Both players share
  // a local frame with a downward Y axis, even when the rig is mirrored.
  const dx=(p.eyeX??0)/radius,dy=(p.eyeY??0)/radius
  const dz=Math.sqrt(1-dx*dx-dy*dy)
  const offset=add(add(front,side,dx/(1+dz)),down,dy/(1+dz))
  const x=add(side,offset,-dx),y=add(down,offset,-dy)
  const z=add(add(mul(front,dz),side,dx),down,dy)
  const center=add(add(origin,down,-.111),front,2.901-.075*(p.blink??0))
  for(const d of [-1,1])placePart(m,eye,add(center,side,1.256*d),x,y,z)
}

// The upper lid travels farther than the lower one. Blend back into the
// brow and tear ducts, stopping just past the lower rim at full closure.
// Both heads use this deformation in bind space, before the neck turns.
function lidTravel(x,y,z){
  const u=Math.abs(x)
  if(z<2.93||u<.68||u>1.94||y<-.62||y>.23)return 0
  const aperture=smooth((u-.68)/.22)*smooth((1.94-u)/.22)*smooth((z-2.93)/.21)
  const upper=smooth((-y-.065)/.063)
  const close=-.015-.17*(u-1.29)**2
  const fold=upper*smooth((y+.62)/.374)+(1-upper)*smooth((.23-y)/.18)
  return aperture*fold*(close-y+(upper-.5)*.045)
}

// Draw the inner brow down a little and press the lips together as
// the player sets. Leave the eye opening and the chin stationary.
function tension(x,y,z){
  if(z<2.45)return 0
  const u=Math.abs(x)
  const brow=.089*bell((u-.88)/.69)*bell((y+.74)/.35)*smooth((-y-.26)/.27)
  const lips=.19*(2.25-y)*bell((y-2.25)/.32)*bell(x/.87)
  return smooth((z-2.45)/.9)*(brow+lips)
}

// As the player sets his jaw the masseter thickens just forward of
// each ear. Bake the weights in bind space alongside the lid travel.
// Neither the collar nor the eye sockets should move with the muscle.
function clench(x,y,z){
  return Math.sign(x)*.117*smooth((Math.abs(x)-1.59)/.86)*bell((z-.97)/1.04)*
    bell((y-2.13+.25*z)/.92)*smooth((3-y)/.85)*smooth((y-.4)/.84)
}

// Mandible hinge near the ear. Keep the upper lip fixed and spread
// the dark lip seam as the chin rotates down and back. Fade out before
// the throat so the same weights work with either neck transform.
function jawTravel(x,y,z,neckWeight){
  const lip=y-2.245-.065*x*x
  const outer=smooth((Math.abs(x)-.52)/1.6)
  const hinge=smooth((lip+.046+.93*outer)/(.095+1.63*outer))
  return .24*hinge*smooth((z-.12)/3.46)*smooth((4.03-y)/.68)*smooth(1-5*neckWeight)
}

// Build the bony planes and overlying muscle into the shared portrait.
// The bridge and sockets keep their fit to the moving lids and eyes.
// Return the displacement along the original normal in inches.
function contour(x,y,z){
  const side=Math.abs(x)
  const jaw=bell((y-2.45+.26*(z-1))/.79)*smooth((side-1.4)/.86)*bell((z-.94)/2.1)
  const chin=bell((y-3.27)/.43)*bell(side/1.01)*smooth((z-3)/.7)
  const cheek=smooth((y-.43)/.65)*smooth((z-1.67)/1.15)*bell((side-1.74)/.88)
  const neck=smooth((y-1.64)/1.38)*smooth((4.96-y)/1.17)
  // Paired muscles run from just behind the ears toward the clavicle.
  const cord=bell((z+.61-.68*(y-2))/.54)*smooth((side-1.22)/.7)
  const nape=bell((side-1.12)/.58)*smooth((-z-1.44)/1.04)
  // Lower cheek narrowing toward the corner of the mouth and the
  // shallow groove under the lower lip. Keep the lids clear for blinks.
  const fold=bell((side-.58-.63*(y-1.39))/.16)*bell((y-1.86)/.44)
  const cleft=bell((y-2.72)/.21)*bell(side/.59)
  const throat=bell((y-4.04)/.44)*bell(side/.53)*smooth((z-1.21)/.87)
  return .17*jaw+.095*chin+cheek*(.091*bell((y-.98)/.52)-.073*bell((y-1.86)/.54))
    +neck*(.143*cord+.122*nape+.086*throat)-smooth((z-2.92)/.54)*(.051*fold+.063*cleft)
}

function sculptProfile(v,i){
  const x=v[i],y=v[i+1],z=v[i+2],nx=v[i+3],ny=v[i+4],nz=v[i+5]
  const d=contour(x,y,z)
  v[i]+=nx*d
  v[i+1]+=ny*d
  v[i+2]+=nz*d
  // Project the relief gradient into the tangent plane to preserve a
  // smooth highlight across the jaw, independent of triangle density.
  const dx=(contour(x+.03,y,z)-contour(x-.03,y,z))/.06
  const dy=(contour(x,y+.03,z)-contour(x,y-.03,z))/.06
  const dz=(contour(x,y,z+.03)-contour(x,y,z-.03))/.06
  const k=1+nx*dx+ny*dy+nz*dz
  const inv=1/Math.hypot(k*nx-dx,k*ny-dy,k*nz-dz)
  v[i+3]=(k*nx-dx)*inv
  v[i+4]=(k*ny-dy)*inv
  v[i+5]=(k*nz-dz)*inv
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
  const lower=bell((y-.077+.26*(x-1.25)**2)/.056)*bell((x-1.27)/.54)
  const corner=bell((x-.9)/.18)*bell((y-2.29)/.14)
  const mouth=bell((y-2.245-.065*x*x)/.054)*bell(x/.97)
  const highlight=bell((y-2.415)/.087)*bell(x/.49)
  const duct=bell((x-.728)/.153)*bell((y+.059)/.088)
  const nostril=bell((y-1.42-.1*x)/.092)*bell((x-.355)/.215)
  const cheekFold=bell((x-.62-.51*(y-1.5))/.081)*bell((y-1.83)/.41)
  const underLip=bell((y-2.72)/.143)*bell(x/.7)
  const philtrum=bell(x/.15)*bell((y-1.83)/.28)
  const cheekLight=bell((x-1.57)/.72)*bell((y-.8)/.44)
  const beard=smooth((y-2.68+.6*x)/.78)*smooth((z-.07)/1.85)*smooth((4.35-y)/.86)
  const shade=1+smooth((z-2.79)/.49)*(.11*lower-.35*brow-.47*lashes
    -.23*corner-.37*mouth+.18*highlight-.17*duct-.38*nostril-.107*cheekFold-.19*underLip)
    -.145*beard+smooth((z-2.23)/.74)*(.093*cheekLight-.122*philtrum)
  v[k+6]*=shade+.66*warmth
  v[k+7]*=shade-.41*warmth
  v[k+8]*=shade-.16*warmth
}

// Decode in the renderer's own thread. The main scene and load worker
// share this representation and each retains only one copy in bind space.
function unpack(){
  const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))
  const src=new DataView(bytes.buffer)
  const bind=new Float32Array(count*10),lids=new Float32Array(count),focus=new Float32Array(count)
  const jaw=new Float32Array(count),open=new Float32Array(count)
  for(let i=0;i<count;i++){
    const j=13*i,k=10*i
    const length=Math.hypot(src.getInt8(j+6),src.getInt8(j+7),src.getInt8(j+8))
    for(let d=0;d<3;d++){
      bind[k+d]=src.getInt16(j+2*d,true)/4096
      bind[k+3+d]=src.getInt8(j+6+d)/length
      bind[k+6+d]=bytes[j+9+d]/255
    }
    bind[k+9]=bytes[j+12]/255
    sculptProfile(bind,k)
    complexion(bind,k)
    lids[i]=lidTravel(bind[k],bind[k+1],bind[k+2])
    focus[i]=tension(bind[k],bind[k+1],bind[k+2])
    jaw[i]=clench(bind[k],bind[k+1],bind[k+2])
    open[i]=jawTravel(bind[k],bind[k+1],bind[k+2],bind[k+9])
  }
  const indices=new Uint16Array((bytes.length-count*13)/8*6)
  for(let j=count*13,k=0;j<bytes.length;j+=8,k+=6){
    const a=src.getUint16(j,true),b=src.getUint16(j+2,true)
    const c=src.getUint16(j+4,true),d=src.getUint16(j+6,true)
    indices[k]=a;indices[k+1]=b;indices[k+2]=c
    indices[k+3]=a;indices[k+4]=c;indices[k+5]=d
  }
  return {bind,indices,lids,focus,jaw,open}
}
const {bind,indices,lids,focus,jaw,open}=unpack()

// Blend the head transform into the collar. The lower neck turns with
// the shoulders and the jaw is free to move as the eyes follow the pitch.
export function skinHead(mesh,p,[X,Y,Z]){
  const [red,green,blue]=p.style.skin.ratio
  const {head,neck}=p.world,blink=p.blink??0,set=p.stride??0
  const breath=exhale(p.sinceImpact??p.tau)
  const {count:base,vertices:v,elements}=mesh
  if((base+count)*stride>v.length||elements+indices.length>mesh.indices.length)
    throw Error('Hitter geometry exceeds mesh capacity')
  const a=p.look+.55*(p.turn-p.look)
  const s=Math.sin(a),c=Math.cos(a)
  for(let i=0,j=base*stride;i<bind.length;i+=10,j+=stride){
    const t=bind[i+9],u=1-t
    const drop=breath*open[i/10]
    const x=bind[i]+set*jaw[i/10]*(1-breath),z=bind[i+2]-.42*drop
    const y=bind[i+1]+blink*lids[i/10]+set*focus[i/10]+drop
    const r=bind[i+3],h=bind[i+4],f=bind[i+5]
    const xx=X.x*u+s*t,xz=X.z*u-c*t,zx=Z.x*u+c*t,zz=Z.z*u+s*t
    const px=head.x*u+(neck.x+.79*c)*t+xx*x+Y.x*u*y+zx*z
    const py=head.y*u+(neck.y-4.23)*t+(Y.y*u+t)*y+Z.y*u*z
    const pz=head.z*u+(neck.z+.79*s)*t+xz*x+Y.z*u*y+zz*z
    const nx=xx*r+Y.x*u*h+zx*f,ny=(Y.y*u+t)*h+Z.y*u*f,nz=xz*r+Y.z*u*h+zz*f
    const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    v[j]=px;v[j+1]=py;v[j+2]=pz
    v[j+3]=nx*inv;v[j+4]=ny*inv;v[j+5]=nz*inv
    v[j+6]=bind[i+6]*red;v[j+7]=bind[i+7]*green;v[j+8]=bind[i+8]*blue
    v[j+9]=1;v[j+10]=bind[i]+.43*bind[i+2];v[j+11]=bind[i+1]-.48*bind[i+2]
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
    const lid=fine&&Math.abs(y+.16)<.55&&Math.abs(Math.abs(x)-1.25)<.78&&z>2.92
    const lips=fine&&Math.abs(y-2.25)<.18&&Math.abs(x)<1&&z>3.4
    const k=lid||lips?11:fine?6:2.5
    const key=(lid||lips?2<<24:fine?1<<24:0)+(Math.round(k*x)<<16)+(Math.round(k*y)<<8)+Math.round(k*z)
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
  const focus=new Float32Array(points.length),jaw=new Float32Array(points.length)
  const open=new Float32Array(points.length)
  for(const {values,index,n} of points){
    for(let i=0;i<10;i++)values[i]/=n
    const [x,y,z]=values
    lids[index]=lidTravel(x,y,z)
    focus[index]=tension(x,y,z)
    jaw[index]=clench(x,y,z)
    open[index]=jawTravel(x,y,z,values[9])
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
  return {vertices:verts,lids,focus,jaw,open,arc,indices:Uint16Array.from(faces),count:points.length}
}
