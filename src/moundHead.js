import {pt,add,sub,mul,cross,unit,lerp,stride,bindPart,placePart} from './mesh.js'
import {moundPortrait} from './headRig.js'

const {cos,sin,PI}=Math
const tau=2*PI,up=pt(0,1,0)
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t)
let face,gear,eyes

// Rotate around the ear line and skin into the collar. The bottom edge
// follows the upper spine even after the chest folds over the front leg.
function skin(m,o,x,y,z,p,axis){
  face??=moundPortrait()
  const blink=p.blink??0
  const {vertices:bind,indices,count}=face
  const v=m.vertices,base=m.count
  if((base+count)*stride>v.length||m.elements+indices.length>m.indices.length)
    throw Error('Pitcher geometry exceeds mesh capacity')
  const nz=unit(cross(x,axis)),nx=cross(axis,nz)
  const neck=add(add(p.chest,axis,8.18),nz,.71)
  for(let i=0,j=base*stride;i<bind.length;i+=10,j+=stride){
    const a=bind[i],b=bind[i+1]-blink*face.lids[i/10],c=bind[i+2]
    const l=bind[i+3],h=bind[i+4],f=bind[i+5]
    const t=bind[i+9],u=1-t
    const xx=u*x.x+t*nx.x,xy=u*x.y+t*nx.y,xz=u*x.z+t*nx.z
    const yx=u*y.x+t*axis.x,yy=u*y.y+t*axis.y,yz=u*y.z+t*axis.z
    const zx=u*z.x+t*nz.x,zy=u*z.y+t*nz.y,zz=u*z.z+t*nz.z
    v[j]=o.x*u+neck.x*t+xx*a+yx*b+zx*c
    v[j+1]=o.y*u+neck.y*t+xy*a+yy*b+zy*c
    v[j+2]=o.z*u+neck.z*t+xz*a+yz*b+zz*c
    const dx=xx*l+yx*h+zx*f,dy=xy*l+yy*h+zy*f,dz=xz*l+yz*h+zz*f
    const r=1/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1)
    v[j+3]=dx*r;v[j+4]=dy*r;v[j+5]=dz*r
    v[j+6]=bind[i+6];v[j+7]=bind[i+7];v[j+8]=bind[i+8]
    v[j+9]=1;v[j+10]=face.arc[i/10];v[j+11]=bind[i+1]
  }
  for(let i=0;i<indices.length;i++)m.indices[m.elements+i]=base+indices[i]
  m.count+=count
  m.elements+=indices.length
}

function buildEyes(m){
  const at=pt
  // Recess the eyes beneath the brow. A small warm highlight catches
  // the bank above the plate, without a white outline around the pupil.
  for(const dir of [-1,1]){
    m.ball(at(dir*1.21,.18,2.9),.523,.448,.59,'#b69c87','skin',null,10)
    m.ball(at(dir*1.21,.155,3.43),.221,.221,.081,'#321c18','skin',null,9)
    m.ball(at(dir*1.21,.155,3.49),.118,.123,.043,'#140f15','gloss',null,7)
    m.ball(at(dir*1.21-.064,.18,3.53),.029,.026,.022,'#d2bda1','skin',null,5)
  }
}

function details(m,cap){
  // Short hair, with tapered sideburns and a broken edge at the nape.
  m.grid(52,6,(u,v)=>{
    const a=1.04+u*(tau-2.08),f=cos(a)
    const temple=Math.exp(-(((f-.12)/.37)**2)),rear=Math.max(0,-f)
    const tuft=sin(67*u+3*v)+.48*sin(129*u-5*v)
    const r=1-.094*v*v-.13*v**7+.018*tuft*v
    const q=pt(3.27*r*sin(a),1.7-v*(3.31+1.12*rear-1.58*temple+.085*tuft),3.87*r*f-.32)
    q.tint=.75+.23*tuft+.22*v
    return q
  },'#30201d','cloth',false)
  cap(m,pt)
}

export function moundHead(m,p,cap){
  const shoulder=unit(sub(p.gloveShoulder,p.shoulder))
  const axis=unit(sub(p.head,p.chest))
  // Check the footing on the walk uphill, then pick up the catcher
  // again. Keep the eyes on a live ball until the turn is complete.
  const glance=smooth(((p.t??0)-.96)/.19)*smooth((1.48-(p.t??0))/.2)
  const yaw=((p.play?.gaze??0)+9*glance+(p.idleYaw??0))*PI/180
  const lift=((p.play?.lift??0)-12*glance+(p.idleLift??0))*PI/180
  const side=unit(pt(cos(yaw),.22*shoulder.y,sin(yaw)+.095*shoulder.z+.24*smooth((-shoulder.x-.02)/.42)))
  const nod=smooth(((p.t??0)-.012)/.142)
  const down=unit(cross(side,add(lerp(up,axis,.105+.24*nod),pt(0,0,.044))))
  const front=lift?add(mul(down,cos(lift)),cross(down,side),sin(lift)):down
  const top=cross(front,side)
  const origin=add(p.head,top,-.71)
  skin(m,origin,side,top,front,p,axis)
  eyes??=bindPart(buildEyes)
  placePart(m,eyes,add(origin,front,-.065*(p.blink??0)),side,top,front)
  gear??=bindPart(part=>details(part,cap))
  placePart(m,gear,origin,side,top,front)
}
