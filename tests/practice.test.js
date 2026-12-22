import test from 'node:test'
import assert from 'node:assert/strict'
import { Practice,barrel,heights } from '../src/practice.js'
import { makePitch,evaluateSwing,ZONE_HEIGHT } from '../src/physics.js'
import { ROSTER,AA,BP_COACH } from '../src/roster.js'

test('3D contact is opt-in, persists separately from swing mode and accepts only a boolean',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const storage=new Map([['batterbox.options','{"mode":"Hard"}']])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),
  }})
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
  const legacy=new Practice()
  assert.equal(legacy.settings.contactPhysics,false)
  legacy.settings.contactPhysics=true
  legacy.save()
  const saved=new Practice()
  assert.equal(saved.settings.mode,'Hard')
  assert.equal(saved.settings.contactPhysics,true)
  saved.settings.mode='Simple'
  saved.save()
  assert.equal(new Practice().settings.contactPhysics,true)
  storage.set('batterbox.options','{"contactPhysics":"true"}')
  assert.equal(new Practice().settings.contactPhysics,false)
})

test('Simple tracks an off-center pitch, but timing still determines contact',()=>{
  const p=makePitch({target:{x:-6,y:10}})
  const s=barrel(p,'Simple',{x:9,y:-5})
  assert.equal(s.x,-6)
  assert.equal(s.y,10)
  assert.ok(evaluateSwing(p,{...s,time:p.duration}).contact)
  assert.ok(!evaluateSwing(p,{...s,time:p.duration-.15}).contact)
})
test('Hard mode uses both the barrel position and attack angle',()=>{
  const p=makePitch({target:{x:4,y:-7}})
  const swing=(path,aim=p.target)=>evaluateSwing(p,{...barrel(p,'Hard',aim,path),time:p.duration})
  assert.ok(swing(1).launchAngle>swing(0).launchAngle)
  assert.ok(swing(-1).launchAngle<swing(0).launchAngle)
  assert.ok(!swing(0,{x:-3,y:10}).contact)
})
test('Short and tall release points differ and preserve the intended location',()=>{
  const short=makePitch({stature:heights.Short})
  const tall=makePitch({stature:heights.Tall})
  assert.ok(tall.release.y>short.release.y+10)
  assert.ok(Math.abs(tall.position(tall.duration).y-short.position(short.duration).y)<1e-4)
})
test('Hall of Fame profiles keep listed heights, one origin per mix and reproducible flights',()=>{
  const p=new Practice()
  assert.equal(ROSTER.length,13)
  assert.equal(ROSTER.filter(row=>row.releaseFit).length,7)
  assert.equal(ROSTER.reduce((n,row)=>n+(row.releaseFit?.count??0),0),12920)
  for(const profile of ROSTER){
    p.useProfile(profile.id)
    assert.equal(p.size,'Listed')
    const pitch=p.next()
    assert.equal(pitch.motion,profile.motion)
    assert.equal(pitch.stature,profile.height/72)
    const {releaseFit:fit}=profile
    if(fit){
      assert.ok(Math.abs(pitch.release.y+ZONE_HEIGHT-fit.height)<1e-6)
      assert.ok(Math.abs(pitch.release.x-(p.hand==='L'?1:-1)*fit.lateral)<1e-6)
    }else assert.equal(pitch.releaseFit,undefined)
    for(const planned of p.sequence)assert.deepEqual(makePitch(planned).release,pitch.release)
    const replay=makePitch(JSON.parse(JSON.stringify(pitch)))
    assert.equal(replay.motion,profile.motion)
    assert.deepEqual(replay.release,pitch.release)
    assert.deepEqual(replay.position(.2),pitch.position(.2))
    assert.deepEqual(replay.position(replay.duration),{...pitch.target,z:0})
  }
})
test('delivery study shows a separate fixed pitch without drawing from Blind Mix',()=>{
  const live=new Practice(),study=new Practice()
  live.useProfile('randy-johnson')
  const queue=structuredClone(live.sequence)
  for(const profile of ROSTER.filter(p=>p.motion)){
    study.useProfile(profile.id,{blind:false})
    const sample=makePitch({...study.pitchOptions,seed:.5})
    assert.equal(sample.motion,profile.motion)
    assert.equal(sample.id,profile.pitches[0].id)
    assert.deepEqual(study.sequence,[])
    assert.deepEqual(live.sequence,queue)
    const standard=makePitch({...study.pitchOptions,motion:undefined,seed:.5})
    assert.equal(sample.duration,standard.duration)
    for(const t of [0,.01,.2,sample.duration])assert.deepEqual(sample.position(t),standard.position(t))
  }
})
test('hand mirrors a fit, slot adjustments are continuous, and size presets opt out',()=>{
  const p=new Practice()
  p.useProfile('randy-johnson')
  p.pickPitch('slider')
  const pitch=p.next()
  assert.equal(pitch.stature,82/72)
  assert.equal(pitch.release.x,27.2)
  p.hand='R'
  assert.deepEqual(p.next().release,{...pitch.release,x:-27.2})
  p.armSlot++
  assert.ok(Math.abs(p.next().release.y-pitch.release.y)<1)
  p.size='Short'
  assert.equal(p.next().releaseFit,undefined)
  assert.equal(p.next().stature,heights.Short)
  p.useProfile('pedro-martinez')
  assert.equal(p.next().stature,71/72)
  const legacy=makePitch({profile:p.profile.name,stature:heights.Short,armSlot:42})
  assert.equal(legacy.releaseFit,undefined)
  assert.equal(legacy.stature,heights.Short)
})
test('BP Coach repeats a slower strike through the middle, including after a Double-A drill',()=>{
  const p=new Practice()
  p.useProfile(AA[0].id)
  p.useProfile(BP_COACH.id)
  assert.equal(p.blind,false)
  assert.deepEqual(p.sequence,[])
  for(let i=0;i<3;i++){
    const pitch=p.next()
    assert.equal(pitch.id,'four-seam')
    assert.equal(pitch.mph,60)
    assert.equal(pitch.rpm,1350)
    assert.equal(pitch.profile,'BP Coach')
    assert.ok(pitch.duration>.6 && pitch.duration<.7)
    assert.deepEqual(pitch.target,{x:0,y:0})
    assert.equal(evaluateSwing(pitch,null).outcome,'Called strike')
    assert.ok(evaluateSwing(pitch,{time:pitch.duration,x:0,y:0}).contact)
  }
})
test('BP Coach supports centered blind drills, manual offspeed pitches, tuning and reset',()=>{
  const p=new Practice()
  p.useProfile(BP_COACH.id)
  p.toggleBlind()
  assert.equal(p.sequence.length,24)
  assert.equal(p.repertoire.reduce((sum,pitch)=>sum+pitch.weight,0),100)
  for(const planned of p.sequence){
    const preset=BP_COACH.pitches.find(entry=>entry.id===planned.id)
    assert.equal(planned.mph,preset.mph)
    assert.deepEqual(planned.target,{x:0,y:0})
  }
  for(const [id,mph] of [['changeup',52],['curveball',54]]){
    p.pickPitch(id)
    assert.equal(p.blind,false)
    assert.equal(p.next().mph,mph)
  }
  p.tuning.curveball={mph:62}
  p.hand='L'
  p.target=3
  assert.equal(p.next().mph,62)
  assert.equal(p.next().hand,'L')
  assert.deepEqual(p.next().target,{x:0,y:9})
  p.useProfile(ROSTER[0].id)
  assert.equal(p.blind,true)
  assert.equal(p.target,2)
  assert.deepEqual(p.tuning,{})
})
test('Each competitive profile selects valid pitches with normalized usage',()=>{
  for(const profile of [...ROSTER,...AA]){
    const p=new Practice()
    p.useProfile(profile.id)
    assert.equal(p.blind,true)
    assert.equal(p.sequence.length,24)
    assert.equal(profile.pitches.reduce((sum,v)=>sum+v.weight,0),100)
    for (const entry of profile.pitches) {
      const planned=p.plan(entry.id)
      assert.equal(makePitch(planned).id,entry.id)
      assert.equal(planned.hand,profile.hand)
      assert.ok(Math.abs(planned.mph-entry.mph)<=(profile.scatter?2:0))
    }
  }
})
test('Blind mix uses the previously chosen batch and a manual choice stops the sequence',()=>{
  const practice=new Practice()
  practice.toggleBlind()
  const pending=[...practice.sequence]
  for(const planned of pending){
    const delivery=practice.next()
    for(const key of ['id','seed','hand','mph','rpm','armSlot','target'])assert.deepEqual(delivery[key],planned[key])
  }
  practice.next()
  assert.equal(practice.sequence.length,23)
  practice.pickPitch('knuckleball')
  assert.equal(practice.blind,false)
  assert.equal(practice.next().id,'knuckleball')
})
