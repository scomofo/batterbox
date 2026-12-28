import test from 'node:test'
import assert from 'node:assert/strict'
import { momentMix } from '../src/momentMix.js'
import { evaluateSwing, makePitch } from '../src/physics.js'

const state={inning:10,home:4,away:4,balls:1,strikes:1,outs:0,bases:[false,false,false],batter:'L'}
const take=(id,y)=>{
  const pitch=makePitch({id,batter:'L',seed:.5,target:{x:0,y}})
  return {pitch,result:evaluateSwing(pitch)}
}
const opening=[take('cutter',4),take('splitter',-15)]

test('a simulated pitch repeats from the same completed plays and replays without a tracking row',()=>{
  const saved=JSON.stringify(opening)
  const options=momentMix(state,opening)
  assert.deepEqual(momentMix(state,JSON.parse(saved)),options)
  assert.equal(JSON.stringify(opening),saved)
  const pitch=makePitch({...options,batter:state.batter})
  assert.equal(pitch.savant,undefined)
  assert.equal(pitch.trackId,undefined)
  const replay=makePitch(JSON.parse(JSON.stringify(pitch)))
  assert.equal(pitch.duration,replay.duration)
  for(const t of [0,.15,pitch.duration,pitch.catchTime])assert.deepEqual(pitch.position(t),replay.position(t))
  const foul={pitch,result:{inZone:true,swung:true,timingMs:44}}
  assert.notDeepEqual(momentMix(state,[...opening,foul]),options)
})

function sample(balls,strikes){
  const pitches=[]
  // Different intervals since the left-handed leadoff batter, with no
  // prior reads on a right-handed swing. Vary the bases and outs too.
  for(let n=1;n<=180;n++){
    const bases=[1,2,4].map(bit=>Boolean((n>>2)&bit))
    const atBat={...state,balls,strikes,outs:n%3,batter:'R',bases}
    pitches.push(momentMix(atBat,Array(n).fill(opening[0])))
  }
  return pitches
}

test('the simulated repertoire stays within game seven speed, spin and extension ranges',()=>{
  const ranges={
    splitter:[90.4,93.1,1133,1540,6.25,6.67],
    'four-seam':[96.2,97.3,2209,2377,6.26,6.54],
    cutter:[90.7,92.8,2446,2689,6.30,6.49],
    curveball:[76.7,80.3,2829,2970,6.25,6.46],
    sinker:[95.6,95.6,2250,2250,6.27,6.28],
  }
  const seen=new Set()
  for(const p of sample(0,0)){
    const [slow,fast,low,high,short,long]=ranges[p.id]
    assert.ok(p.mph>=slow&&p.mph<=fast)
    assert.ok(p.rpm>=low&&p.rpm<=high)
    assert.ok(p.extension>=short&&p.extension<=long)
    assert.equal(p.hand,'R')
    if(!seen.has(p.id)){
      const pitch=makePitch(p)
      assert.ok(Math.abs(pitch.release.x+24)<1)
      assert.ok(Math.abs(pitch.release.y+30-63)<1)
      assert.deepEqual(pitch.position(pitch.duration),{...p.target,z:0})
      seen.add(p.id)
    }
  }
  assert.deepEqual(seen,new Set(Object.keys(ranges)))
})

test('three balls bring more hard strikes and two strikes invite the chase',()=>{
  const attack=sample(3,1),expand=sample(0,2)
  const hard=pitches=>pitches.filter(p=>['cutter','four-seam','sinker'].includes(p.id)).length
  const off=pitches=>pitches.filter(({target:t})=>Math.abs(t.x)>10||Math.abs(t.y)>13.5).length
  assert.ok(hard(attack)>hard(expand)+60)
  assert.ok(off(expand)>off(attack)+40)
})
