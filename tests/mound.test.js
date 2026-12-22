import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, add, basis, dot, stride, sub, unit } from '../src/mesh.js'
import { delivery } from '../src/delivery.js'
import { sculptUniform } from '../src/moundUniform.js'
import { buildPitcher } from '../src/pitcher.js'

// Slice the actual triangles perpendicular to the neck, including on
// low deliveries where a horizontal slice can pass through the cheek.
function section(mesh,pose,rise,material){
  const axis=unit(sub(pose.head,pose.chest)),[x,z]=basis(axis)
  const center=add(pose.chest,axis,rise)
  const {vertices:v,indices}=mesh
  let quadrants=0
  for(let i=0;i<mesh.elements;i++){
    const a=indices[i]*stride,b=indices[i%3===2?i-2:i+1]*stride
    if(v[a+9]!==material)continue
    const from={x:v[a]-center.x,y:v[a+1]-center.y,z:v[a+2]-center.z}
    const to={x:v[b]-center.x,y:v[b+1]-center.y,z:v[b+2]-center.z}
    const da=dot(from,axis),db=dot(to,axis)
    if(da>0||db<=0)continue
    const point=add(from,sub(to,from),-da/(db-da))
    const u=dot(point,x),w=dot(point,z)
    if(u*u+w*w<4.5**2)quadrants|=1<<((u>0?1:0)+(w>0?2:0))
    if(quadrants===15)break
  }
  return quadrants
}

test('pitcher neck stays inside the collar from set through recovery',()=>{
  const m=new Mesh()
  for(const armSlot of [-30,10,55,90])for(const t of [-1,-.55,-.19,0,.075,.16,.35,.72,1.4]){
    const p=delivery(t,{armSlot})
    m.clear()
    sculptUniform(m,p)
    const phase='slot '+armSlot+' at '+t
    assert.equal(section(m,p,4.2,1),15,'neck at collar '+phase)
    assert.equal(section(m,p,4.2,0),15,'shirt at collar '+phase)
    assert.equal(section(m,p,5.35,1),15,'upper neck '+phase)
  }
})

test('pitcher geometry stays within the shared mesh and supports both jerseys',()=>{
  const m=new Mesh()
  for(const coach of [true,false])for(const t of [-.22,0,.25]){
    buildPitcher(m,delivery(t,{coach}))
    assert.ok(m.elements<=m.indices.length&&m.count*stride<=m.vertices.length)
    assert.ok(m.indices.subarray(0,m.elements).every(i=>i<m.count))
    assert.ok(m.vertices.subarray(0,m.count*stride).every(Number.isFinite))
    let chest=false
    for(let k=0;k<m.count*stride;k+=stride){
      if(m.vertices[k+9]===0&&m.vertices[k+10]>=0&&m.vertices[k+10]<=1)chest=true
    }
    assert.equal(chest,!coach)
  }
})
