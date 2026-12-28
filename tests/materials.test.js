import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPlayer,playerSampling } from '../src/player3d.js'
import { playerSurface,surfaceSample } from '../src/playerSurface.js'
import { hitterPose } from '../src/hitterPose.js'
import { Mesh,stride,pt,sub,dot,unit } from '../src/mesh.js'
import { sculptJersey } from '../src/sculptJersey.js'
import { uniformDyes } from '../src/canvasCloth.js'

test('the jersey and sleeve patch use the selected kit in Canvas and WebGL, including the earned gear',()=>{
  const mesh=new Mesh()
  for(const gear of ['Royal','Forest','Lagoon','Midnight','Crimson','Graphite','Royal']){
    const p=hitterPose({settings:{gear,batter:'R'},t:-1},0)
    assert.equal(p.style.gear,gear)
    const {accent}=p.style.kit
    const dyes=uniformDyes(p.style)
    if(gear==='Royal')assert.equal(dyes,null)
    else {
      assert.equal(dyes.sleeve[2],accent)
      assert.equal(dyes.body[2],accent)
    }
    buildPlayer(mesh,p)
    const v=mesh.vertices
    const [r,g,b]=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16))
    let body=0,patch=0
    for(let i=0;i<mesh.count*stride;i+=stride){
      if(v[i+9]!==0||v[i+10]<0)continue
      if(v[i+11]<1)body++
      else patch++
      // The mesh scales all three channels by the fold's shadow.
      assert.ok(Math.abs(v[i+6]*g-v[i+7]*r)<.0001)
      assert.ok(Math.abs(v[i+6]*b-v[i+8]*r)<.0001)
    }
    assert.ok(body>1000&&patch>60)
  }
})

test('both jersey panels share normals around the ribs throughout the swing',()=>{
  const mesh=new Mesh(),target={x:-4,y:8}
  const pitch={duration:.4,target},swing={...target,time:.4}
  for(const batter of ['L','R'])for(const build of ['Power','Lean'])for(const t of [0,.35,.4,.51]){
    mesh.clear()
    sculptJersey(mesh,hitterPose({settings:{batter,build},pitch,swing,t},2000))
    const v=mesh.vertices,seams=new Map()
    let duplicates=0
    for(let i=0;i<mesh.count*stride;i+=stride){
      const u=v[i+10]
      if(u!==0&&u!==1)continue
      const point=v.slice(i,i+3).join()
      if(seams.has(point)){
        duplicates++
        const other=seams.get(point)
        assert.equal(u+v[other+10],1)
        assert.deepEqual(v.slice(i+3,i+6),v.slice(other+3,other+6))
      }else seams.set(point,i)
    }
    assert.ok(seams.size>=64)
    assert.equal(duplicates,seams.size)
  }
})

test('Detail spends more samples on clothing and shadows within a bounded crop',()=>{
  for(const antialias of [true,false]){
    const auto=playerSampling(8,1,antialias,false,false)
    const fast=playerSampling(8,1,antialias,false,true)
    const high=playerSampling(8,1,antialias,true,false)
    assert.deepEqual(fast,{density:8,shadow:512})
    assert.equal(auto.shadow,512)
    assert.equal(high.shadow,1024)
    assert.ok(high.density>auto.density)
    assert.ok(auto.density>fast.density)
    assert.equal(playerSampling(30,3,antialias,true,false).density,22)
    assert.equal(playerSampling(30,3,antialias,false,false).density,18)
  }
})

test('the pitching uniform samples interpolate continuously over both edges of the tile',()=>{
  const map=playerSurface()
  for(const channel of [2,3]){
    const at=(x,y)=>surfaceSample(map,x,y,channel)
    const texel=(x,y)=>map[4*(128*y+x)+channel]
    assert.equal(at(17,14),texel(17,14))
    assert.equal(at(-.5,127.5),at(127.5,-.5))
    assert.equal(at(127.5,127.5),.25*(texel(0,0)+texel(0,127)+texel(127,0)+texel(127,127)))
    assert.ok(Math.abs(at(0,17.2)-at(127.99999,17.2))<.003)
  }
})

test('the maple stamp faces home plate at setup and the glove texture follows both hands through contact',()=>{
  const mesh=new Mesh()
  function sample(t,batter){
    const pitch={duration:.42,target:{x:0,y:0}}
    const swing=t>=0?{time:.42,x:0,y:0}:null
    const pose=hitterPose({settings:{batter},pitch,swing,t},1000)
    buildPlayer(mesh,pose)
    const uv=[],ink=[]
    const v=mesh.vertices
    for(let i=0;i<mesh.count*stride;i+=stride){
      const u=v[i+10],y=v[i+11]
      if(v[i+9]===2&&u!==-1)uv.push(u,y)
      if(v[i+9]!==6||Math.abs(u-.5)>.001||y<.7||y>.9)continue
      const point=pt(v[i],v[i+1],v[i+2]),normal=pt(v[i+3],v[i+4],v[i+5])
      const view=unit(sub(pt(0,-16,-112),point))
      ink.push(dot(view,normal))
    }
    return {uv,ink}
  }
  for(const batter of ['R','L']){
    const {uv,ink}=sample(-1,batter)
    assert.ok(ink.length>0&&ink.every(n=>n>.35))
    assert.ok(uv.length>1500)
    assert.deepEqual(sample(.42,batter).uv,uv)
  }
})
