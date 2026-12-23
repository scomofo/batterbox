import test from 'node:test'
import assert from 'node:assert/strict'
import { Practice } from '../src/practice.js'
import { Session } from '../src/stats.js'
import { makePitch,evaluateSwing } from '../src/physics.js'
import { callPitch,scouting,tiredPitch,workload } from '../src/duel.js'

const mix=[{id:'four-seam'},{id:'slider'},{id:'changeup'}]
const neutral=scouting([],'R')
function sample(balls,strikes,read=neutral){
  let seed=35
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/2**32
  let fast=0,waste=0
  for(let i=0;i<1000;i++){
    const {id,target}=callPitch(mix,{balls,strikes},read,'R','R',random)
    fast+=id==='four-seam'
    waste+=Math.abs(target.x)>10||Math.abs(target.y)>13.5
  }
  return {fast,waste}
}

test('an adaptive pitcher challenges on three balls and expands on two strikes',()=>{
  const behind=sample(3,1),ahead=sample(0,2)
  assert.ok(behind.fast>ahead.fast+300)
  assert.ok(ahead.waste>behind.waste+300)
  assert.ok(behind.fast<1000&&ahead.fast>0)
})
test('recent chases, early or late swings and takes change decisions on the same side only',()=>{
  const read=(timingMs,swung,inZone)=>scouting(Array.from({length:10},()=>({
    pitch:{id:'slider',batter:'R'},result:{timingMs,swung,inZone}
  })),'R')
  assert.ok(sample(1,1,read(60,true,true)).fast>sample(1,1,read(-60,true,true)).fast+300)
  assert.ok(sample(0,2,read(0,true,false)).waste>sample(0,2,read(0,false,false)).waste+190)
  assert.deepEqual(scouting([{pitch:{batter:'L'},result:{swung:true,timingMs:100}}],'R'),neutral)
})
test('fresh, relief and starter workloads have bounded velocity and command effects',()=>{
  const options={mph:99,rpm:2300,target:{x:1,y:0}}
  assert.equal(tiredPitch(options,workload('Off',200)),options)
  assert.equal(tiredPitch(options,workload('Starter',20)),options)
  assert.ok(workload('Reliever',20).energy<workload('Starter',20).energy)
  const spent=tiredPitch(options,workload('Reliever',30),()=>.74)
  assert.ok(spent.mph<options.mph&&spent.rpm<options.rpm)
  assert.ok(spent.target.x>options.target.x+2)
  assert.equal(workload('Starter',200).energy,20)
  assert.deepEqual(options.target,{x:1,y:0})
})
test('adaptive calls honor explicit spots and stay out of the preview, repeat and 24-pitch drills',()=>{
  const p=new Practice()
  p.useProfile('nolan-ryan')
  assert.equal(p.sequence.length,24)
  const first=p.sequence[0]
  assert.equal(p.next().seed,first.seed)
  p.settings.calling='Adaptive'
  p.prepare()
  assert.equal(p.sequence.length,0)
  p.target=8
  const before=JSON.stringify(p.pitchOptions)
  const pitch=p.next({records:[],count:{balls:3,strikes:1}})
  assert.equal(pitch.callPlan.balls,3)
  assert.equal(pitch.callPlan.spot,false)
  assert.deepEqual(pitch.target,{x:6,y:8})
  assert.equal(JSON.stringify(p.pitchOptions),before)
  assert.ok(p.repertoire.some(p=>p.id===pitch.id))
  p.pickPitch('four-seam')
  p.settings.fatigue='Reliever'
  const drill=p.next({workload:()=>100})
  assert.equal(drill.mph,99)
  assert.equal(drill.work,undefined)
  assert.equal(drill.callPlan,undefined)
})
test('rest is local to one pitcher, survives a reload and leaves replays and stats untouched',t=>{
  const storage=new Map(),old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)
  }})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage})
  const p=new Practice(),s=new Session()
  Object.assign(p.settings,{delivery:'Stretch',calling:'Adaptive',variation:true,fatigue:'Reliever',windup:2})
  p.useProfile('nolan-ryan')
  p.save()
  assert.deepEqual(new Practice().settings,p.settings)
  const record=()=>{
    const pitch=p.next(s)
    return s.add(pitch,evaluateSwing(pitch)).pitch
  }
  for(let i=0;i<31;i++)record()
  const last=record()
  assert.equal(last.work.number,32)
  assert.ok(last.work.loss>=2)
  const replay=makePitch(last)
  for(const key of ['mph','target','delivery','windup','rhythm','duration'])assert.deepEqual(replay[key],last[key])
  const key=p.workloadKey
  p.useProfile('greg-maddux')
  assert.equal(p.load(s).count,0)
  record()
  const totals={...s.totals}
  s.rest(key)
  const saved=new Session()
  assert.deepEqual(saved.totals,totals)
  assert.equal(saved.workload(key),0)
  assert.equal(p.load(saved).count,1)
  assert.equal(saved.records[31].pitch.work.number,32)
  saved.reset()
  assert.equal(p.load(saved).count,0)
})
test('game sequences, tracked samples and BP stay independent of adaptive calls and fatigue',()=>{
  const p=new Practice()
  Object.assign(p.settings,{delivery:'Stretch',calling:'Adaptive',fatigue:'Starter',variation:true})
  for(const select of [()=>p.useSeason('skenes'),()=>p.useTrack('r-ff'),()=>p.useProfile('bp-coach')]){
    select()
    const exact=p.season?p.sequence[0]:p.pitchOptions
    const pitch=p.next({workload:()=>200})
    for(const key of ['workloadKey','rhythm','work','callPlan'])assert.equal(pitch[key],undefined)
    assert.equal(pitch.delivery,'Stretch')
    const ref=makePitch(exact)
    assert.equal(pitch.mph,ref.mph)
    assert.deepEqual(pitch.position(.18),ref.position(.18))
  }
})
