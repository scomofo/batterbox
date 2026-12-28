import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MajorMoment, loadMoment, saveMoment } from '../src/majorMoment.js'
import { gameSeven } from '../src/gameSeven.js'
import { defaults, barrel } from '../src/practice.js'
import { evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'

// Real input offsets in simulation milliseconds. A null means take.
const historical=[null,-130,-40,null,null,null,null,null,-78,-130,-78,null,33]
const snapshot=value=>JSON.parse(JSON.stringify(value))
const start=()=>new MajorMoment(defaults)
function deliver(attempt,offset,cast){
  const {mode,camera,speed,batMph}=attempt.settings
  const pitch=attempt.next()
  Object.assign(pitch,{mode,camera,display:{speed}})
  const swing=offset==null?null:{
    time:crossingTime(pitch)+offset/1000,...barrel(pitch,'Simple'),batter:pitch.batter,batMph,
  }
  if(cast){
    swing.swept=true
    swing.impact=sweepContact(pitch,swing,cast)
    if(swing.impact)pitch.hitTime=swing.impact.time
  }
  const result=evaluateSwing(pitch,swing)
  const play=attempt.plan(pitch,result)
  return attempt.commit(pitch,result,swing,play)
}
function memory(){
  const items=new Map()
  return {items,getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,String(v))}
}

test('thirteen actual swings and takes can reproduce the scoreless tenth from start to finish',()=>{
  const s=start()
  assert.equal(s.state.inning,10)
  assert.equal(s.settings.lights,'Floodlights')
  assert.equal(s.settings.batter,'L')
  assert.equal(s.settings.auto,false)
  assert.equal(s.state.home,4)
  assert.equal(s.state.away,4)
  for(const [i,ms] of historical.entries()){
    const row=gameSeven[i]
    const {outs,balls,strikes,bases,hitter}=s.state
    assert.deepEqual([outs,balls,strikes],[row.outs,row.balls,row.strikes])
    assert.deepEqual(bases,[false,false,false])
    assert.equal(hitter,outs+1)
    assert.equal(s.settings.batter,row.batter)
    const {pitch,play}=deliver(s,ms)
    assert.equal(pitch.source,'recorded')
    assert.equal(pitch.playId,row.playId)
    assert.equal(pitch.batter,row.batter)
    assert.equal(play.title,({'Swinging strike':'Swing and miss',Foul:'Foul ball'})[row.call]??row.call)
    if(i===4){
      assert.ok(pitch.dirtTime<pitch.duration)
      assert.match(play.detail,/blocked/)
      assert.equal(s.state.balls,2)
    }
  }
  assert.equal(s.state.status,'tied')
  assert.equal(s.state.outs,3)
  assert.equal(s.state.home,4)
  assert.equal(s.next(),null)
  const store=memory()
  assert.ok(saveMoment(s,store))
  const replay=loadMoment(defaults,store)
  assert.deepEqual(replay.records,s.records)
  assert.deepEqual(replay.state,s.state)
  assert.equal(replay.done,true)
})

test('a leadoff homer ends the Series on the first cutter and a retry starts from 4–4',()=>{
  const s=start()
  const first=s.next()
  const {play}=deliver(s,17)
  assert.equal(first.mph,91.5)
  assert.equal(play.title,'Home run')
  assert.equal(s.state.status,'won')
  assert.equal(s.state.home,5)
  assert.equal(s.state.outs,0)
  assert.equal(s.next(),null)
  const retry=start()
  assert.deepEqual(retry.state,s.initial)
  assert.deepEqual(snapshot(retry.next()),snapshot(first))
  assert.deepEqual(deliver(retry,17).play,play)
})

test('a different swing retains the recorded sequence when the resulting count matches',()=>{
  const s=start()
  assert.equal(deliver(s,-130).play.title,'Swing and miss')
  assert.equal(s.next().playId,gameSeven[1].playId)
  assert.equal(s.next().source,'recorded')
  deliver(s,-130)
  assert.equal(deliver(s,null).play.title,'Strikeout')
  assert.equal(s.next().batter,'R')
  assert.equal(s.next().playId,gameSeven[3].playId)
})

test('a take changes the count and even a subsequent matching state stays simulated',()=>{
  const s=start()
  deliver(s,null)
  const second=deliver(s,null)
  assert.equal(second.pitch.source,'recorded')
  assert.equal(s.state.balls,1)
  assert.equal(s.state.strikes,1)
  const branch=s.next()
  assert.equal(branch.source,'simulated')
  assert.equal(branch.savant,undefined)
  assert.equal(branch.playId,undefined)
  assert.deepEqual(snapshot(s.next()),snapshot(branch))
  assert.equal(s.records.length,2)
  assert.equal(deliver(s,-40).play.title,'Groundout')
  const row=gameSeven[3]
  for(const key of ['balls','strikes','outs','batter'])assert.equal(s.state[key],row[key])
  assert.deepEqual(s.state.bases,[false,false,false])
  assert.equal(s.next().source,'simulated')
  const retry=start()
  for(const ms of [null,null,-40])deliver(retry,ms)
  assert.deepEqual(snapshot(retry.next()),snapshot(s.next()))
})

test('a baserunner starts a new hitter and a simulated sequence without a postseason ghost runner',()=>{
  const s=start()
  assert.equal(deliver(s,-10).play.title,'Single')
  assert.deepEqual(s.state.bases,[true,false,false])
  assert.equal(s.state.outs,0)
  assert.equal(s.state.hitter,2)
  assert.equal(s.next().source,'simulated')
  assert.equal(s.next().batter,'R')
})

test('a foul on the last recorded fastball continues the plate appearance in simulation',()=>{
  const s=start()
  for(const ms of historical.slice(0,-1))deliver(s,ms)
  const foul=deliver(s,-78)
  assert.equal(foul.pitch.playId,gameSeven[12].playId)
  assert.equal(foul.play.title,'Foul ball')
  assert.equal(s.state.strikes,2)
  assert.equal(s.state.balls,1)
  assert.equal(s.state.outs,2)
  assert.equal(s.state.hitter,3)
  assert.equal(s.next().source,'simulated')
  assert.equal(s.next().savant,undefined)
  assert.equal(deliver(s,-130).play.title,'Strikeout')
  assert.equal(s.state.status,'tied')
})

test('the separate saved input log restores both sources, the original swings and the next pitch',()=>{
  const s=start(),store=memory()
  for(const ms of [null,null,-40,null])deliver(s,ms)
  assert.ok(saveMoment(s,store))
  assert.equal(store.items.size,1)
  const [key]=store.items.keys()
  assert.notEqual(key,'batterbox.session.v1')
  const inputs=JSON.parse(store.getItem(key))
  assert.deepEqual(inputs.map(i=>i.source),['recorded','recorded','simulated','simulated'])
  const restored=loadMoment(defaults,store)
  assert.deepEqual(restored.records,s.records)
  assert.deepEqual(restored.state,s.state)
  assert.deepEqual(snapshot(restored.next()),snapshot(s.next()))
  deliver(restored,-130)
  assert.equal(s.records.length,4)
  assert.equal(loadMoment(defaults,store).records.length,4)
})

test('saved 3D impact and stance survive a change to standard contact and a different camera',async()=>{
  const s=new MajorMoment({...defaults,boxUp:6,boxIn:-2,contactPhysics:true,mode:'Hard',camera:'Eyes',speed:.5,windup:1})
  const record=deliver(s,0,await initJolt())
  assert.ok(record.result.contact)
  assert.equal(record.pitch.hitTime,record.swing.impact.time)
  const store=memory()
  assert.ok(saveMoment(s,store))
  const restored=loadMoment(defaults,store)
  assert.deepEqual(restored.records,[record])
  assert.deepEqual(restored.state,s.state)
  assert.equal(restored.settings.camera,defaults.camera)
  assert.equal(restored.settings.batter,s.state.batter)
})

test('blocked storage, corrupt inputs and stale branches leave a playable attempt intact',()=>{
  const s=start()
  deliver(s,17)
  const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('quota')}}
  assert.equal(saveMoment(s,blocked),false)
  assert.equal(loadMoment(defaults,blocked),null)
  const store=memory()
  assert.equal(loadMoment(defaults,store),null)
  assert.ok(saveMoment(s,store))
  const [key]=store.items.keys()
  const [input]=JSON.parse(store.getItem(key))
  for(const value of ['{','null','[]',JSON.stringify([input,input]),
    JSON.stringify([{...input,source:'simulated'}]),JSON.stringify([{...input,swing:{time:'bad'}}])]){
    store.setItem(key,value)
    assert.equal(loadMoment(defaults,store),null)
  }
  assert.equal(s.state.status,'won')
  assert.equal(s.records.length,1)
})
