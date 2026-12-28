import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RenderQuality } from '../src/renderQuality.js'
import { followFrame, followPlan } from '../src/followPlan.js'
import { Practice } from '../src/practice.js'

test('Auto ignores a single cold frame and a hidden tab, then responds to repeated delays',()=>{
  const q=new RenderQuality()
  for(const gap of [16,175,17,18,2500])q.sample(gap)
  assert.equal(q.start('Auto'),false)
  for(const gap of [59,45,64])q.sample(gap)
  assert.equal(q.start('Auto'),true)
  assert.equal(q.start('Detail',1),false)
  assert.equal(new RenderQuality().start('Performance'),true)
  assert.equal(new RenderQuality().start('Auto',1),true)
  assert.equal(new RenderQuality().start('Auto',0,true),true)
})

test('Auto needs three consecutive smooth flights to restore detail',()=>{
  const q=new RenderQuality()
  const flight=(frames,gapMs)=>{
    q.finish('Auto',{frames,gapMs})
    return q.start('Auto')
  }
  assert.equal(flight(12,92),true)
  assert.equal(flight(20,20),true)
  assert.equal(flight(21,30),true)
  assert.equal(flight(12,50),true)
  assert.equal(flight(16,33),true)
  assert.equal(flight(16,33),true)
  assert.equal(flight(16,33),false)
  assert.equal(q.start('Auto',0,true),false)
  assert.equal(flight(5,78),true)
})

test('saved graphics and light settings are validated independently',t=>{
  let options=JSON.stringify({graphics:'Fastest',lights:'Floodlights'})
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>options,setItem:(_,v)=>{options=v}
  }})
  const practice=new Practice()
  assert.equal(practice.settings.graphics,'Auto')
  assert.equal(practice.settings.lights,'Floodlights')
  practice.settings.graphics='Performance'
  practice.settings.lights='Invalid'
  practice.save()
  const saved=new Practice()
  assert.equal(saved.settings.graphics,'Performance')
  assert.equal(saved.settings.lights,'Sunset')
})

test('the first pass covers a fastball before refining every 120 Hz pose',()=>{
  for(const launch of [true,false]){
    const plan=followPlan(launch)
    const start=launch?1:12
    assert.deepEqual(plan.slice().sort((a,b)=>a-b),Array.from({length:73-start},(_,i)=>i+start))
    const early=plan.slice(0,launch?14:9)
    const frames=new Map(early.map(i=>[i,i]))
    for(let tick=launch?5:12;tick<=44;tick+=.25){
      const frame=followFrame(frames,tick/120,true)
      assert.ok(Math.abs(frame-tick)<=2)
    }
  }
})

test('the release uses only the correct pose and missing follow-throughs fall back to live rendering',()=>{
  const frames=new Map([[2,'finger'],[8,'arm'],[16,'sweep']])
  assert.equal(followFrame(frames,1/120,true),undefined)
  assert.equal(followFrame(frames,2/120,true),'finger')
  assert.equal(followFrame(frames,3/120,true),undefined)
  assert.equal(followFrame(frames,14/120,false),undefined)
  assert.equal(followFrame(frames,14/120,true),'sweep')
  assert.equal(followFrame(frames,13.9/120,true),undefined)
  assert.equal(followFrame(frames,16/120,false),'sweep')
})
