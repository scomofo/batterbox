import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose } from '../src/hitterPose.js'
import { delivery } from '../src/delivery.js'
import { sculptJersey } from '../src/sculptJersey.js'
import { sculptUniform } from '../src/moundUniform.js'
import { sculptArms as battingArms } from '../src/sculptArms.js'
import { sculptArms as pitchingArms } from '../src/moundArms.js'
import { Mesh, stride } from '../src/mesh.js'
import { playerSurface } from '../src/playerSurface.js'
import { applyInk } from '../src/moundScript.js'
import { clothWave,cuffWave } from '../src/playerDynamics.js'

test('the knit has more variation within a stitch than between adjacent stitches',()=>{
  // Resolve each of the 24 by 16 stitches with an integer number of texels.
  const size=192,map=playerSurface(size)
  const difference=(dx,dy)=>{
    let sum=0
    for(let y=0;y<size-dy;y++)for(let x=0;x<size-dx;x++){
      const i=4*(y*size+x)+2
      sum+=(map[i]-map[i+4*(dy*size+dx)])**2
    }
    return Math.sqrt(sum/((size-dy)*(size-dx)))
  }
  const relief=difference(0,size/32)
  assert.ok(relief>30,'Preserve light and shade across the knit')
  assert.ok(difference(size/24,0)<relief/4)
  assert.ok(difference(0,size/16)<relief/4)
})

test('chest lettering blends at subpixel positions and preserves lighting and alpha',()=>{
  const ink={width:2,height:2,data:new Uint8ClampedArray([
    255,255,255,255, 0,255,0,255,
    0,0,255,255, 0,0,0,255,
  ])}
  function stamp(x,y){
    const pixel=new Uint8ClampedArray([200,180,140,255])
    applyInk(pixel,0,ink,x,y)
    return [...pixel]
  }
  assert.deepEqual(stamp(0,0),[200,180,140,255])
  assert.deepEqual(stamp(.25,.25),[200,180,140,255])
  assert.deepEqual(stamp(.5,.5),[50,90,70,255])
  assert.deepEqual(stamp(.75,.25),[0,180,0,255])
  assert.deepEqual(stamp(1,1),[0,0,0,255])
})

test('breathing lifts both shirts without sliding the lettering or expanding the collar',()=>{
  const batter=hitterPose({settings:{batter:'R'},t:-1})
  const pitcher=delivery(-Infinity)
  for(const [sculpt,pose,chest,up] of [
    [sculptJersey,batter,batter.world.chest,-1],
    [sculptUniform,pitcher,pitcher.chest,1]
  ]){
    const exhale=new Mesh(),inhale=new Mesh()
    sculpt(exhale,{...pose,breath:-1})
    sculpt(inhale,{...pose,breath:1})
    assert.equal(exhale.count,inhale.count)
    const a=exhale.vertices,b=inhale.vertices
    let lift=0
    for(let i=0;i<exhale.count*stride;i+=stride){
      const dx=b[i]-a[i],dy=b[i+1]-a[i+1],dz=b[i+2]-a[i+2]
      const motion=Math.hypot(dx,dy,dz)
      assert.ok(motion<.9)
      if((a[i+1]-chest.y)*up>1.5)assert.equal(motion,0)
      if(a[i+9]===0)lift=Math.max(lift,up*dy)
      assert.equal(a[i+10],b[i+10])
      assert.equal(a[i+11],b[i+11])
    }
    assert.ok(lift>.12)
  }
})

test('loose panels and sleeves trail the turn, rebound and replay without sliding the artwork',()=>{
  // Hold the skeleton at contact or release to isolate cloth displacement.
  const target={x:0,y:0},pitch={duration:.42,target}
  const batter=hitterPose({settings:{batter:'R'},pitch,swing:{...target,time:.42},t:.42})
  const pitcher=delivery(0)
  const mesh=new Mesh()
  for(const [sculpt,pose,limit] of [
    [sculptJersey,batter,1.5],[sculptUniform,pitcher,1.5],
    [battingArms,batter,.65],[pitchingArms,pitcher,.65],
  ]){
    function at(seconds){
      mesh.clear()
      sculpt(mesh,{...pose,t:seconds,tau:seconds,armTime:seconds})
      return mesh.vertices.slice(0,mesh.count*stride)
    }
    const turn=at(0),next=at(.005),rebound=at(.14),rest=at(.5)
    assert.deepEqual(at(0),turn,'scrubbing backward must reproduce the same surface')
    let returning=0
    for(let i=0;i<turn.length;i+=stride){
      if(turn[i+9]!==0)continue // cloth only
      for(const k of [10,11])assert.equal(turn[i+k],rest[i+k])
      const distance=(a,b)=>Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2])
      const motion=distance(turn,rest)
      assert.ok(motion<limit&&distance(turn,next)<.12)
      if(motion<.2)continue
      let dot=0
      for(let k=i;k<i+3;k++)dot+=(turn[k]-rest[k])*(rebound[k]-rest[k])
      if(dot<0&&distance(rebound,rest)<motion)returning++
    }
    assert.ok(returning>100,'a broad area of fabric should rebound more softly than the initial pull')
  }
})

test('the cloth impulse travels from shoulder to belt and fades before a held finish',()=>{
  assert.ok(clothWave(.04,6)>.5)
  assert.equal(clothWave(.04,12),0)
  assert.ok(clothWave(.08,12)>.8)
  assert.ok(clothWave(.14,12)<0)
  assert.ok(cuffWave(.04)>.8&&cuffWave(.1)<0)
  for(const time of [-Infinity,-.12,0,.04,.1,.23,.4,.51]){
    assert.equal(clothWave(time,0),0)
    assert.equal(clothWave(time,17),0)
    if(time<=0||time>=.51){
      assert.equal(cuffWave(time),0)
      assert.equal(clothWave(time,8),0)
    }
  }
})
