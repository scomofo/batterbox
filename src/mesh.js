// All positions and lengths are in the catcher's camera space, in inches.
export const pt=(x,y,z)=>({x,y,z})
export const add=(a,b,t=1)=>pt(a.x+b.x*t,a.y+b.y*t,a.z+b.z*t)
export const mul=(a,t)=>pt(a.x*t,a.y*t,a.z*t)
export const sub=(a,b)=>add(a,b,-1)
export const mix=(a,b,t)=>a+(b-a)*t
export const lerp=(a,b,t)=>pt(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
export const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
export const cross=(a,b)=>pt(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
export const length=v=>Math.sqrt(dot(v,v))
export function unit(v){
  const d=length(v)
  return d<1e-8?pt(0,1,0):mul(v,1/d)
}
const X=pt(1,0,0),Y=pt(0,1,0),Z=pt(0,0,1)
export function basis(axis,hint=X){
  const w=unit(axis)
  let v=cross(w,hint)
  if(dot(v,v)<1e-8)v=cross(w,Math.abs(w.y)<.9?Y:Z)
  v=unit(v)
  return [cross(v,w),v]
}

const materials=['cloth','skin','leather','gloss','metal','rubber','wood','ink']
export const stride=12
const colors=new Map()
function rgb(hex){
  let a=colors.get(hex)
  if(!a){
    const n=parseInt(hex.slice(1),16)
    a=[(n>>16)/255,((n>>8)&255)/255,(n&255)/255]
    colors.set(hex,a)
  }
  return a
}

// A shared interleaved stream keeps all surfaces in one draw. The topology
// of each ring is reused even when the dimensions change during a swing.
const topologies=new Map()
function gridIndices(cols,rows,wrap){
  const key=cols*65536+rows*2+Number(wrap)
  if(topologies.has(key))return topologies.get(key)
  const out=new Uint16Array(cols*rows*6)
  const n=cols+Number(!wrap)
  let k=0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*n+i,b=j*n+(i+1)%n
    out[k++]=a;out[k++]=a+n;out[k++]=b
    out[k++]=b;out[k++]=a+n;out[k++]=b+n
  }
  topologies.set(key,out)
  return out
}
export class Mesh {
  constructor(){
    this.vertices=new Float32Array(stride*32768)
    this.indices=new Uint16Array(6*32768)
    this.clear()
  }
  clear(){
    this.count=0
    this.elements=0
    this.left=this.top=Infinity
    this.right=this.bottom=-Infinity
  }
  grid(cols,rows,fn,color,material='cloth',wrap=true){
    const base=this.count,n=cols+Number(!wrap)
    const v=this.vertices,indices=this.indices
    const mat=materials.indexOf(material)
    const [r,g,b]=rgb(color)
    if(base+n*(rows+1)>v.length/stride)throw Error('Hitter geometry exceeds vertex budget')
    let k=base*stride
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const a=fn(i/cols,j/rows)
      const tint=a.tint??1
      v[k]=a.x;v[k+1]=a.y;v[k+2]=a.z
      v[k+6]=r*tint;v[k+7]=g*tint;v[k+8]=b*tint
      v[k+9]=mat;v[k+10]=a.uv?.[0]??-1;v[k+11]=a.uv?.[1]??-1
      const scale=112/(112+a.z),x=a.x*scale,y=(a.y+16)*scale-16
      if(x<this.left)this.left=x
      if(x>this.right)this.right=x
      if(y<this.top)this.top=y
      if(y>this.bottom)this.bottom=y
      k+=stride
    }
    k=base*stride
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++,k+=stride){
      const a=i>0?k-stride:wrap?k+(n-1)*stride:k
      const b=i<n-1?k+stride:wrap?k-(n-1)*stride:k
      const c=j>0?k-n*stride:k,d=j<rows?k+n*stride:k
      const ax=v[b]-v[a],ay=v[b+1]-v[a+1],az=v[b+2]-v[a+2]
      const bx=v[d]-v[c],by=v[d+1]-v[c+1],bz=v[d+2]-v[c+2]
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
      const s=1/(Math.sqrt(x*x+y*y+z*z)||1)
      v[k+3]=x*s;v[k+4]=y*s;v[k+5]=z*s
    }
    const pattern=gridIndices(cols,rows,wrap)
    for(let i=0;i<pattern.length;i++)indices[this.elements+i]=base+pattern[i]
    this.elements+=pattern.length
    this.count+=n*(rows+1)
  }
  ball(center,rx,ry,rz,color,material='cloth',axes=null,steps=12){
    const [a,b,c]=axes||[X,Y,Z]
    this.grid(steps,Math.max(4,Math.ceil(steps*.5)),(u,v)=>{
      const t=u*Math.PI*2,p=(v-.5)*3.139
      const l=Math.cos(p)
      const x=rx*l*Math.cos(t),y=ry*Math.sin(p),z=rz*l*Math.sin(t)
      return pt(center.x+x*a.x+y*b.x+z*c.x,center.y+x*a.y+y*b.y+z*c.y,center.z+x*a.z+y*b.z+z*c.z)
    },color,material)
  }
  tube(a,b,radiusA,radiusB,color,material='cloth',steps=10){
    const [x,y]=basis(sub(b,a))
    this.grid(steps,1,(u,v)=>{
      const angle=u*Math.PI*2,r=v?radiusB:radiusA
      return add(add(v?b:a,x,Math.cos(angle)*r),y,Math.sin(angle)*r)
    },color,material)
  }
  line(points,radius,color,material='cloth',steps=5){
    if(points.length<2)return
    const end=points.length-1
    let hint
    const axes=points.map((p,i)=>{
      const pair=basis(sub(points[Math.min(end,i+1)],points[Math.max(0,i-1)]),hint)
      hint=pair[0]
      return pair
    })
    this.grid(steps,end,(u,v)=>{
      const i=Math.round(v*end),[x,y]=axes[i],t=u*Math.PI*2
      return add(add(points[i],x,radius*Math.cos(t)),y,radius*Math.sin(t))
    },color,material)
  }
}

// Bake rigid pieces once in their joint's coordinate frame. Retain only
// the populated ranges of the staging mesh.
export function bindPart(sculpt){
  const m=new Mesh()
  sculpt(m)
  const {count,elements}=m
  return {count,elements,vertices:m.vertices.slice(0,count*stride),indices:m.indices.slice(0,elements)}
}

export function placePart(m,part,o,x,y,z){
  const base=m.count,v=m.vertices,src=part.vertices
  if((base+part.count)*stride>v.length||m.elements+part.elements>m.indices.length)
    throw Error('Player geometry exceeds mesh capacity')
  const n=part.count*stride
  for(let i=0,j=base*stride;i<n;i+=stride,j+=stride){
    const a=src[i],b=src[i+1],c=src[i+2]
    const d=src[i+3],e=src[i+4],f=src[i+5]
    v[j]=o.x+a*x.x+b*y.x+c*z.x
    v[j+1]=o.y+a*x.y+b*y.y+c*z.y
    v[j+2]=o.z+a*x.z+b*y.z+c*z.z
    v[j+3]=d*x.x+e*y.x+f*z.x
    v[j+4]=d*x.y+e*y.y+f*z.y
    v[j+5]=d*x.z+e*y.z+f*z.z
    v[j+6]=src[i+6];v[j+7]=src[i+7];v[j+8]=src[i+8]
    v[j+9]=src[i+9];v[j+10]=src[i+10];v[j+11]=src[i+11]
    const scale=112/(112+v[j+2]),sx=v[j]*scale,sy=(v[j+1]+16)*scale-16
    if(sx<m.left)m.left=sx
    if(sx>m.right)m.right=sx
    if(sy<m.top)m.top=sy
    if(sy>m.bottom)m.bottom=sy
  }
  for(let i=0;i<part.elements;i++)m.indices[m.elements+i]=base+part.indices[i]
  m.elements+=part.elements
  m.count+=part.count
}
