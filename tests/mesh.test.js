import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose } from '../src/hitterPose.js'
import { Mesh,lerp,mix,stride } from '../src/mesh.js'
import { buildPlayer } from '../src/player3d.js'

function checkMesh(m,chest){
  const {vertices:v,indices,count,elements}=m
  assert.ok(count>0 && count*stride<=v.length)
  assert.ok(elements>0 && elements<=indices.length)
  assert.equal(elements%3,0)
  for(let i=0;i<elements;i++){
    if(indices[i]>=count)assert.fail(`Index ${i} points outside the current frame`)
  }
  for(let i=0;i<count*stride;i++){
    if(!Number.isFinite(v[i]))assert.fail(`Non-finite vertex attribute at ${i}`)
  }
  for(let i=0;i<count*stride;i+=stride){
    // Even at full extension the shoulder, arm and 33-inch bat fit in 70 inches.
    const d2=(v[i]-chest.x)**2+(v[i+1]-chest.y)**2+(v[i+2]-chest.z)**2
    if(d2>70**2)assert.fail(`Vertex ${i/stride} exceeds the hitter's reach`)
    const normal2=v[i+3]**2+v[i+4]**2+v[i+5]**2
    if(Math.abs(normal2-1)>1e-4)assert.fail(`Non-unit normal at vertex ${i/stride}`)
    const material=v[i+9]
    if(!Number.isInteger(material)||material<0||material>7)assert.fail(`Invalid material ${material}`)
  }
}

// Slice the actual triangles so changes in grid resolution or draw order
// don't affect the test. Look for a neck-sized ring in all four quadrants.
function surrounds(m,center,material){
  const {vertices:v,indices}=m
  let quadrants=0
  for(let i=0;i<m.elements;i++){
    const a=indices[i]*stride
    if(v[a+9]!==material||v[a+1]>center.y)continue
    const b=indices[i%3===2?i-2:i+1]*stride
    if(v[b+1]<=center.y)continue
    const t=(center.y-v[a+1])/(v[b+1]-v[a+1])
    const x=mix(v[a],v[b],t)-center.x,z=mix(v[a+2],v[b+2],t)-center.z
    const r2=x*x+z*z
    if(r2>1.5**2 && r2<3.25**2)quadrants|=1<<((x>0?1:0)+(z>0?2:0))
    if(quadrants===15)return true
  }
  return false
}

for(const batter of ['R','L'])test(`${batter} hitter stays bounded and the neck meets the collar throughout the swing`,()=>{
  const mesh=new Mesh(),cloth=0,skin=1
  for(const [x,y] of [[0,0],[-15,18],[15,-18]]){
    const pitch={duration:.42,target:{x,y}}
    const swing={time:pitch.duration,x,y,attack:y>0?35:y<0?-19:8}
    for(const offset of [-.2,-.06,0,.05,.29,.8]){
      const p=hitterPose({settings:{batter},pitch,swing,t:swing.time+offset,connects:y===0})
      const {head,neck,chest}=p.world
      buildPlayer(mesh,p)
      checkMesh(mesh,chest)
      const pose=`target (${x}, ${y}) at ${offset}s`
      assert.ok(surrounds(mesh,lerp(neck,head,.5),skin),`Missing neck for ${pose}`)
      assert.ok(surrounds(mesh,neck,skin),`Neck stops above collar for ${pose}`)
      assert.ok(surrounds(mesh,neck,cloth),`Missing collar for ${pose}`)
    }
  }
})

test('the hitter follows a fly ball without lifting the neck out of the collar',()=>{
  const mesh=new Mesh()
  for(const batter of ['R','L']){
    const target={x:0,y:0},pitch={duration:.42,target}
    const swing={time:.42,...target}
    const pose=(x,y)=>hitterPose({
      settings:{batter},pitch,swing,t:1.2,flightTime:.78,
      result:{contact:true,flight:()=>({x,y,z:82})}
    })
    const right=pose(820,550),left=pose(-820,550),low=pose(820,-20)
    assert.equal(right.look<left.look,batter==='R')
    assert.ok(right.tilt<low.tilt)
    for(const p of [right,left,low]){
      assert.deepEqual(p.world.neck,right.world.neck)
      buildPlayer(mesh,p)
      assert.ok(surrounds(mesh,p.world.neck,1))
      assert.ok(surrounds(mesh,p.world.neck,0))
    }
  }
})
