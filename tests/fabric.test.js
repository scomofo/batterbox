import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose } from '../src/hitterPose.js'
import { delivery } from '../src/delivery.js'
import { sculptJersey } from '../src/sculptJersey.js'
import { sculptUniform } from '../src/moundUniform.js'
import { Mesh, stride } from '../src/mesh.js'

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
