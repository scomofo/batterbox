import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch } from '../src/physics.js'
import { PitchView } from '../src/scene.js'
import { pitchExposure } from '../src/pitchExposure.js'

const pitch=makePitch({mph:105,armSlot:55,seed:.23,target:{x:-12,y:-14}})
function traces(camera,t,prior,rate=1,trail=false){
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  view.configure({camera,screenWidth:24,eyeDistance:30},pitch)
  const samples=[],arcs=[]
  const traced={...pitch,position(time){
    samples.push(time)
    return pitch.position(time)
  }}
  const ctx={
    globalAlpha:.9,
    save(){this.alpha=this.globalAlpha},
    restore(){this.globalAlpha=this.alpha},
    beginPath(){},fill(){},
    arc(x,y,r){
      const time=samples.at(-1)
      const actual=view.project(pitch.position(time),pitch)
      assert.deepEqual([x,y,r],[actual.x,actual.y,actual.r])
      assert.ok(this.globalAlpha>0&&this.globalAlpha<.9)
      arcs.push(time)
    }
  }
  pitchExposure(ctx,view,traced,t,prior,rate,trail)
  assert.equal(ctx.globalAlpha,.9)
  return arcs
}

test('the faint edge follows the approach for at most one 60 Hz frame',()=>{
  const t=pitch.duration
  for(const rate of [.5,1]){
    const prior=t-.033*rate
    const plate=traces('Plate',t,prior,rate)
    assert.ok(plate.some(x=>x<t-.006*rate))
    assert.ok(plate.every(x=>x>t-rate/60&&x<t))
    const calibrated=traces('Calibrated',t,prior,rate)
    assert.ok(calibrated.length>0)
    assert.ok(calibrated.every(x=>x>t-.006*rate&&x<t))
    const trail=traces('Calibrated',t,prior,rate,true)
    assert.ok(trail.some(x=>x<t-rate/60))
    assert.ok(trail.every(x=>x>t-.026*rate&&x<t))
  }
})

test('the last partial exposure ends at the mitt and never repeats',()=>{
  const t=pitch.catchTime
  const last=traces('Plate',t+.004,t-.012)
  assert.ok(last.length>0)
  assert.ok(last.every(x=>x>t-.012&&x<t))
  assert.deepEqual(traces('Plate',t+.018,t+.004),[])
  assert.deepEqual(traces('Plate',t+.004,t-.11),[])
  assert.deepEqual(traces('Plate',t+.004,-1),[])
  assert.deepEqual(traces('Plate',0,t),[])
})
