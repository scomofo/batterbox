import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldPixels, idleInterval, RenderQuality } from '../src/renderQuality.js'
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

test('Auto distinguishes steady 30 Hz from a sustained drop on a faster display',()=>{
  const phone=new RenderQuality(),desktop=new RenderQuality()
  for(let i=0;i<8;i++){
    phone.sample(33.3)
    desktop.sample(16.7)
  }
  for(let i=0;i<6;i++){
    phone.sample(33.3)
    desktop.sample(33.3)
  }
  assert.equal(phone.start('Auto'),false)
  assert.equal(desktop.start('Auto'),true)
  assert.equal(desktop.start('Detail'),false)
})

test('two slow flights trigger Auto at either practice speed without a single long gap',()=>{
  for(const speed of [.5,1]){
    const quality=new RenderQuality()
    const flight={frames:10/speed-1,gapMs:48,speed}
    quality.finish('Auto',flight,.42)
    assert.equal(quality.start('Auto'),false)
    quality.finish('Auto',flight,.42)
    assert.equal(quality.start('Auto'),true)
    for(let i=1;i<=3;i++){
      quality.finish('Auto',{frames:20/speed-1,gapMs:28,speed},.42)
      assert.equal(quality.start('Auto'),i<3)
    }
  }
})

test('high-density field buffers bound the pixel cost without changing the aspect ratio',()=>{
  for(const [w,h] of [[390,844],[844,390],[1440,900],[2048,1536],[3840,2160],[7680,4320]]){
    const high=fieldPixels(w,h,3,'Detail')
    const auto=fieldPixels(w,h,3,'Auto')
    const fast=fieldPixels(w,h,3,'Auto',true)
    assert.deepEqual(fast,fieldPixels(w,h,3,'Performance'))
    assert.deepEqual(high,fieldPixels(w,h,3,'Detail',true))
    assert.ok(high.dpi>=auto.dpi&&auto.dpi>=fast.dpi)
    for(const {width,height,dpi} of [high,auto,fast]){
      assert.ok(Math.abs(width-w*dpi)<=.5&&Math.abs(height-h*dpi)<=.5)
      assert.ok(Math.max(width,height)<=4096)
      assert.ok(dpi<=2)
      if(Math.max(w,h)<=4096)assert.ok(dpi>=1)
    }
  }
  assert.equal(fieldPixels(390,844,3,'Performance').dpi,1.5)
  assert.equal(fieldPixels(390,844,3,'Detail').dpi,2)
  assert.equal(fieldPixels(1280,720,1,'Auto').dpi,1)
})

test('only the idle plate view can skip redundant redraws',()=>{
  const g={settings:{graphics:'Performance'}}
  assert.equal(idleInterval(g),32)
  for(const state of [{pitch:{}},{result:{}},{live:true},{celebration:{}},
      {settings:{previewWidth:320}},{settings:{graphics:'Detail'}}]){
    assert.equal(idleInterval({...g,...state}),0)
  }
  const finish={...g,pitch:{},result:{},resolved:true,resetAt:4.2}
  assert.equal(idleInterval({...finish,t:4.6}),0)
  assert.equal(idleInterval({...finish,t:5.5,replay:true}),0)
  assert.equal(idleInterval({...finish,t:5.5}),32)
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
