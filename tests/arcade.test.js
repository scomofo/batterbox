import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arcade, verifyArcade, utcDay } from '../src/arcade.js'
import { ArcadeRound, derbyPitches, pitchesPerRound } from '../src/arcadeScore.js'
import { defaults, barrel } from '../src/practice.js'
import { evaluateSwing } from '../src/physics.js'
import { SWING_LEAD } from '../src/pitchTiming.js'

function memory(){
  const values=new Map()
  return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}
}

const takes=()=>Array(pitchesPerRound).fill(null)
const today='2026-12-31'
function swingAt(round,offset){
  const pitch=round.next()
  const triggerMs=Math.round(1000*(pitch.duration-SWING_LEAD)+offset)
  const swing={...barrel(pitch,'Simple'),time:triggerMs/1000+SWING_LEAD,triggerMs,
    batter:pitch.batter,batMph:round.settings.batMph}
  const result=evaluateSwing(pitch,swing)
  const play=round.plan(pitch,result)
  const record=round.commit(pitch,result,swing,play)
  assert.equal(round.commit(pitch,result,swing,play),undefined)
  return record
}

test('a UTC date deals the same strikes and balls regardless of practice controls',()=>{
  const a=new ArcadeRound('daily',today,defaults)
  const b=new ArcadeRound('daily',today,{...defaults,speed:.5,boxIn:-8,batter:'L',batMph:90,mode:'Hard',contactPhysics:true})
  assert.deepEqual(a.sequence,b.sequence)
  assert.notDeepEqual(a.sequence,new ArcadeRound('daily','2027-01-01').sequence)
  assert.deepEqual(a.settings,b.settings)
  assert.equal(b.settings.batMph,80)
  const result=b.restore(takes())
  assert.deepEqual(result.records.map(r=>r.result.inZone).filter(v=>!v),[false,false])
  assert.equal(result.state.arcade.points,50)
  assert.equal(result.state.home,0)
  assert.equal(result.done,true)
  assert.equal(result.next(),null)
})

test('verification reproduces the live swing model, including chases, late swings and takes',()=>{
  for(const [mode,seed] of [['arena','ABC234'],['daily',today]]){
    const live=new ArcadeRound(mode,seed,defaults)
    for(const ms of [9,12,0,-12,5,18,23,-49])swingAt(live,ms)
    live.restore([null,600])
    const {points,hits,homers,best}=live.state.arcade
    assert.ok(points>0&&hits>=homers&&homers>0&&best>300)
    assert.deepEqual(verifyArcade(mode,seed,live.inputs),{points,hits,homers,best})
    const replay=new ArcadeRound(mode,seed,defaults).restore(live.inputs)
    assert.deepEqual(replay.records,live.records)
    assert.ok(live.records.every(r=>r.play.runs===0&&r.play.moves.length===0))
    assert.equal(live.records[0].play.before.arcade.points,0)
  }
})

test('only complete arrays of integer swing times or takes reach the scoreboard',()=>{
  for(const bad of [undefined,{},[],[...takes(),null],takes().slice(1),Array(10)]){
    assert.throws(()=>verifyArcade('daily',today,bad),RangeError)
  }
  for(const bad of ['100',-1,1.5,601,Infinity,NaN,false,{points:9999}]){
    assert.throws(()=>verifyArcade('arena','XYZ456',[bad,...takes().slice(1)]),RangeError)
  }
  assert.throws(()=>verifyArcade('derby',today,takes()),RangeError)
})

test('UTC streaks count one completion per date, preserve best and roll over at midnight',()=>{
  const storage=memory()
  let now=Date.parse(today+'T23:59:59.000Z')
  const reload=()=>new Arcade(defaults,storage,{},()=>now)
  const arcade=reload()
  const round=arcade.start()
  swingAt(round,12)
  arcade.save(round)
  assert.equal(arcade.streak,0)
  assert.deepEqual(reload().active('daily').records,round.records)
  arcade.save(round.restore(takes().slice(1)))
  const best=arcade.dailyBest.points
  assert.ok(best>0)
  arcade.save(arcade.start('daily',true).restore(Array(10).fill(0)))
  assert.equal(reload().dailyBest.points,best)
  assert.equal(reload().streak,1)
  now+=1000
  assert.equal(utcDay(now),'2027-01-01')
  assert.equal(arcade.active('daily'),null)
  assert.equal(arcade.streak,1)
  assert.equal(arcade.dailyBest,null)
  arcade.save(arcade.start().restore(takes()))
  assert.equal(reload().streak,2)
  assert.deepEqual(arcade.week.filter(d=>d.played).map(d=>d.day),[today,'2027-01-01'])
  now+=2*86400000
  assert.equal(arcade.streak,0)
})

test('the derby only scores home runs and tracks both records across sessions',()=>{
  const storage=memory(),arcade=new Arcade(defaults,storage)
  const game=arcade.start('derby')
  assert.ok(game.sequence.every(p=>p.id==='four-seam'&&p.mph>=84&&p.mph<=88))
  for(let i=0;i<derbyPitches;i++)swingAt(game,i%2?15:-10)
  arcade.save(game)
  const {points,homers,best}=game.state.arcade
  assert.equal(points,homers)
  assert.equal(homers,derbyPitches/2)
  assert.ok(best>400)
  arcade.save(arcade.start('derby',true).restore(Array(derbyPitches).fill(null)))
  assert.deepEqual(new Arcade(defaults,storage).derbyBest,{homers,best})
  assert.equal(arcade.streak,0)
})

test('local handoff repeats the opening deck even when player one scores zero',()=>{
  const storage=memory(),arcade=new Arcade(defaults,storage)
  const first=arcade.save(arcade.start('versus').restore(Array(10).fill(0)))
  const second=arcade.start('versus')
  assert.equal(second.state.arcade.target,0)
  assert.deepEqual(first.sequence,second.sequence)
  arcade.save(second.restore(takes()))
  const reload=new Arcade(defaults,storage).active('versus')
  assert.equal(reload.state.arcade.points,50)
  assert.equal(reload.state.arcade.target,0)
  assert.equal(arcade.start('versus',true).state.arcade.target,null)
})

test('room joins normalize the invitation, resume after reload, and post only on request',async()=>{
  const storage=memory(),calls=[]
  const room={code:'ABC123',seed:'ABC123',you:{name:'Slugger'},opponent:null,done:false}
  const client={
    joinMatch:async code=>{calls.push(code);return room},
    getMatch:async code=>{calls.push(code);return room},
    submitMatch:async(code,inputs)=>{calls.push(inputs);return {...room,you:{name:'Slugger',score:50}}},
    submitDaily:async(day,inputs)=>{calls.push([day,inputs]);return {rows:[],me:{name:'Fox',score:50}}},
  }
  const arcade=new Arcade(defaults,storage,client)
  assert.equal(arcade.start('arena'),null)
  await arcade.loadRoom(' abc123 ')
  const attempt=arcade.start('arena').restore([null,null])
  arcade.save(attempt)
  assert.deepEqual(calls,[room.code])
  const reload=new Arcade(defaults,storage,client)
  await reload.refreshRoom()
  reload.save(reload.start('arena').restore(takes().slice(2)))
  await reload.postMatch()
  assert.deepEqual(calls,[room.code,room.code,takes()])
  assert.equal(reload.start('arena'),null)
  reload.save(reload.start('daily').restore(takes()))
  assert.equal(calls.length,3)
  await reload.leaderboard(true)
  assert.deepEqual(calls.at(-1),[reload.day,takes()])
  assert.equal(reload.board.me.score,50)
})

test('local rounds survive blocked storage and an unavailable server',async()=>{
  const storage={getItem(){throw Error()},setItem(){throw Error()}}
  const offline=async()=>{throw Error('Offline')}
  const arcade=new Arcade(defaults,storage,{createMatch:offline,leaderboard:offline})
  await arcade.createRoom()
  await arcade.leaderboard()
  assert.equal(arcade.roomError,'Offline')
  assert.equal(arcade.boardError,'Offline')
  const first=arcade.save(arcade.start('versus').restore(takes()))
  assert.ok(arcade.temporary)
  assert.equal(arcade.start('versus').state.arcade.target,first.state.arcade.points)
})
