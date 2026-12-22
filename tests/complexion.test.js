import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh,pt,sub,length,dot,stride } from '../src/mesh.js'
import { delivery } from '../src/delivery.js'
import { buildPitcher } from '../src/pitcher.js'
import { hitterPose } from '../src/hitterPose.js'
import { buildPlayer } from '../src/player3d.js'

test('both eyelids close continuously without moving the head or equipment',()=>{
  const mesh=new Mesh()
  function check(build,pose,head,side,down){
    function frame(blink){
      build(mesh,{...pose,blink})
      return mesh.vertices.slice(0,mesh.count*stride)
    }
    const open=frame(0),half=frame(.5),closed=frame(1)
    assert.equal(open.length,closed.length)
    const upper=[0,0]
    for(let i=0;i<open.length;i+=stride){
      const point=pt(open[i],open[i+1],open[i+2])
      const delta=sub(pt(closed[i],closed[i+1],closed[i+2]),point)
      if(length(delta)===0)continue
      const local=sub(point,head)
      assert.ok(length(local)<4.5&&length(delta)<.38)
      for(let j=i;j<i+3;j++)assert.ok(Math.abs(half[j]-(open[j]+closed[j])/2)<1e-5)
      if(down*delta.y>.15)upper[Number(dot(local,side)>0)]++
    }
    assert.ok(upper.every(n=>n>4),'Both upper lids must cross the pupils')
    assert.deepEqual(frame(0),open)
  }
  const pitcher=delivery(-.5)
  check(buildPitcher,pitcher,pitcher.head,pt(1,0,0),-1)
  const hitter=hitterPose({settings:{batter:'R'},t:-.5})
  check(buildPlayer,hitter,hitter.world.head,pt(Math.sin(hitter.look),0,-Math.cos(hitter.look)),1)
})
