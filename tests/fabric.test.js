import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose } from '../src/hitterPose.js'
import { delivery } from '../src/delivery.js'
import { sculptJersey } from '../src/sculptJersey.js'
import { sculptUniform } from '../src/moundUniform.js'
import { Mesh, stride } from '../src/mesh.js'
import { playerSurface } from '../src/playerSurface.js'
import { applyInk } from '../src/moundScript.js'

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
