import test from 'node:test'
import assert from 'node:assert/strict'
import { initJolt } from '../src/jolt.js'
import { makePitch,evaluateSwing } from '../src/physics.js'
import { barrel } from '../src/practice.js'
import { sweepContact } from '../src/sweep.js'

test('3D contact rejects swings 70 ms early or late on a centered 105 mph pitch from either batter’s box',async()=>{
  const cast=await initJolt()
  for(const batter of ['L','R']){
    const pitch=makePitch({id:'four-seam',batter,mph:105,target:{x:0,y:0},seed:.4})
    for(const ms of [-70,0,70]){
      const swing={batter,batMph:74,time:pitch.duration+ms/1000,...barrel(pitch,'Simple')}
      const assisted=evaluateSwing(pitch,swing)
      assert.ok(assisted.contact)
      if(ms)assert.equal(assisted.outcome,'Foul ball')

      swing.swept=true
      swing.impact=sweepContact(pitch,swing,cast)
      const result=evaluateSwing(pitch,swing)
      assert.equal(result.timingMs,ms)
      assert.equal(result.contact,ms===0)
      if(ms)assert.equal(result.outcome,'Swing and miss')
      else assert.ok(swing.impact.batSpeed>0)
    }
  }
})
