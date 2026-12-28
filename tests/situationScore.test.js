import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, barrel } from '../src/practice.js'
import { evaluateSwing, BALL_RADIUS, ZONE_HEIGHT } from '../src/physics.js'
import { scoreAt, scorePlay, settlePlay } from '../src/situationScore.js'
import { openingState, Situation, situations, situationPitch } from '../src/situations.js'
import { playClock } from '../src/flight.js'
import { runnerClock } from '../src/runnerClock.js'

const scenario=id=>situations.find(s=>s.id===id)
const start=id=>new Situation(scenario(id),defaults)
const third=openingState(scenario('walkoff'))
const loaded=openingState(scenario('loaded'))
const ball={strike:false,outcome:'Ball'}
const hit=bases=>({fair:true,hit:true,contact:true,bases})
function deliver(attempt,ms){
  const pitch=attempt.next()
  const swing=ms==null?null:{time:pitch.duration+ms/1000,...barrel(pitch,'Simple')}
  const result=evaluateSwing(pitch,swing)
  const play=attempt.plan(pitch,result)
  const record=attempt.commit(pitch,result,swing,play)
  return {pitch,swing,result,play,record}
}

test('a walk-off sacrifice fly or a game-saving relay can end the same inning',()=>{
  for(const [ms,status,outs,home] of [[42,'won',2,4],[43,'tied',3,3]]){
    const s=start('walkoff')
    const {record,play}=deliver(s,ms)
    assert.equal(s.state.status,status)
    assert.equal(s.state.outs,outs)
    assert.equal(s.state.home,home)
    assert.equal(s.next(),null)
    assert.deepEqual(record.play,play)
    assert.deepEqual(play.before,third)
    assert.throws(()=>scorePlay(s.state,{},ball),/inning is over/)
  }
})

test('the force at second and relay to first erase a runner who crossed in between',()=>{
  const {play}=deliver(start('corners'),-25)
  assert.equal(play.title,'Double play')
  assert.equal(play.runs,0)
  assert.equal(play.after.status,'lost')
  assert.equal(play.after.home,3)
  assert.equal(play.after.outs,3)
  assert.deepEqual(play.after.bases,[false,false,false])
  assert.match(play.detail,/No run counted.*before reaching first/)
  const relay=scoreAt(play,3.25)
  assert.equal(relay.outs,2)
  assert.equal(relay.home,3)
  assert.deepEqual(scoreAt(play,play.endTime),play.after)
})

test('a defense facing the winning run goes home when a single out at first cannot help',()=>{
  const {play}=deliver(start('walkoff'),-61)
  assert.equal(play.title,'Safe at home')
  assert.equal(play.after.status,'won')
  assert.equal(play.after.outs,1)
  assert.equal(play.throws[0].position,'C')
  assert.ok(play.moves.every(m=>!m.out))
})

test('the score strip shows a catch before the run, then scores the runner at the plate',()=>{
  const {play,result}=deliver(start('walkoff'),42)
  const tag=scoreAt(play,result.catchTime)
  assert.equal(tag.outs,2)
  assert.equal(tag.home,3)
  assert.deepEqual(tag.bases,[false,false,true])
  assert.equal(scoreAt(play,result.catchTime+4).home,4)
  assert.equal(play.before.outs,1)
})

test('a third-out tag is a time play while a third-out force always cancels the run',()=>{
  const before={...third,away:4,outs:2,bases:[true,false,true]}
  const play=(out,end)=>settlePlay(before,{title:'Close play',detail:'',throws:[],moves:[
    {from:3,to:4,start:0,end:3},{from:1,to:2,start:0,end,out},
  ]})
  assert.equal(play('tag',2.99).runs,0)
  assert.equal(play('tag',3).runs,0)
  assert.equal(play('tag',3.01).after.status,'tied')
  assert.match(play('tag',3.01).detail,/counted.*before the third-out tag/)
  assert.equal(play('force',3.01).runs,0)
  assert.match(play('force',3.01).detail,/force made the third out/)
})

test('a full-count walk ties the game before a grand slam scores every runner',()=>{
  const s=start('loaded')
  const walk=deliver(s).play
  assert.equal(walk.title,'Walk')
  assert.equal(walk.runs,1)
  assert.deepEqual(s.state,{...loaded,home:5,balls:0,strikes:0})
  const {play:homer,result}=deliver(s,10)
  const clock=playClock(result,1.8,false)
  assert.equal(runnerClock(result,1.8,false,clock),clock.time)
  assert.ok(runnerClock(result,6,false,playClock(result,6,false))>=homer.endTime)
  assert.equal(homer.runs,4)
  assert.equal(homer.after.home,9)
  assert.equal(homer.after.status,'won')
  assert.equal(homer.endTime,15)
  assert.deepEqual(homer.after.bases,[false,false,false])
})

test('ball four only pushes a chain of forced runners unless the pitch gets away',()=>{
  const walk=bases=>scorePlay({...third,balls:3,bases},{},ball)
  assert.deepEqual(walk([true,false,true]).after.bases,[true,true,true])
  assert.deepEqual(walk([false,true,true]).after.bases,[true,true,true])
  assert.equal(walk([true,true,true]).after.status,'won')
  const wild=scorePlay({...third,balls:3},{dirtTime:.4},ball)
  assert.equal(wild.runs,1)
  assert.deepEqual(wild.after.bases,[true,false,false])
})

test('a walk-off hit is limited to the winning run, with deeper two-out hits scoring from second',()=>{
  const win=scorePlay(third,{},hit(3))
  assert.equal(win.title,'Single')
  assert.equal(win.runs,1)
  assert.deepEqual(win.after.bases,[true,false,false])
  const double=scorePlay(loaded,{},hit(2))
  assert.equal(double.runs,2)
  assert.equal(double.title,'Double')
  assert.equal(double.after.status,'won')
  assert.deepEqual(double.after.bases,[false,true,true])
  const single={...hit(1),fielding:{distance:260}}
  assert.equal(scorePlay(loaded,{},single).runs,2)
  assert.equal(scorePlay({...loaded,outs:1},{},single).runs,1)
})

test('a splitter lands before the plate, bounces above ground and sends the runner to third',()=>{
  const {pitch,record,play}=deliver(start('dirt'))
  assert.ok(pitch.dirtTime>0&&pitch.dirtTime<pitch.duration)
  const ground=BALL_RADIUS-ZONE_HEIGHT
  assert.ok(Math.abs(pitch.position(pitch.dirtTime).y-ground)<1e-6)
  const replay=situationPitch(record.pitch)
  assert.ok(replay.position(pitch.duration).y>ground)
  assert.deepEqual(replay.position(pitch.catchTime),pitch.position(pitch.catchTime))
  assert.equal(play.title,'Wild pitch')
  assert.equal(play.after.balls,1)
  assert.deepEqual(play.after.bases,[false,false,true])
})

test('an uncaught third strike ends the inning at first with two outs, even with first occupied',()=>{
  const dirt={dirtTime:.4}, miss={strike:true,swung:true}
  const thirdStrike=scorePlay(loaded,dirt,miss)
  assert.equal(thirdStrike.throws.length,1)
  assert.equal(thirdStrike.endTime,thirdStrike.throws[0].arrival)
  assert.equal(thirdStrike.runs,0)
  assert.equal(thirdStrike.after.status,'lost')
  const earlier=scorePlay({...loaded,outs:1},dirt,miss)
  assert.deepEqual(earlier.throws,[])
  assert.equal(earlier.runs,1)
  assert.equal(earlier.after.outs,2)
})

test('a full count survives a foul and resets on a strikeout',()=>{
  const foul=scorePlay(loaded,{},{contact:true,fair:false,strike:true})
  assert.deepEqual(foul.after,loaded)
  const call=scorePlay(foul.after,{},{strike:true})
  assert.equal(call.title,'Strikeout')
  assert.equal(call.after.status,'lost')
  assert.equal(call.after.balls+call.after.strikes,0)
})

test('retry and replay preserve the original pitch and each planned play commits only once',()=>{
  const settings={...defaults,auto:true,boxIn:2,batter:'L',speed:.75}
  const s=new Situation(scenario('walkoff'),settings)
  assert.equal(s.settings.auto,false)
  assert.equal(settings.auto,true)
  const first=s.next()
  const {pitch,result,swing,record,play}=deliver(s)
  assert.deepEqual(first.position(.23),pitch.position(.23))
  assert.equal(s.commit(pitch,result,swing,play),undefined)
  assert.equal(s.records.length,1)
  assert.equal(s.next().id,'slider')
  assert.equal(s.state.strikes,1)
  const replay=situationPitch(record.pitch)
  assert.deepEqual(replay.position(.23),pitch.position(.23))
  assert.deepEqual(scorePlay(record.play.before,replay,evaluateSwing(replay,record.swing)),play)
  assert.equal(s.initial.strikes,0)
  assert.equal(new Situation(s.scenario,settings).next().seed,pitch.seed)
})

test('the infield clock keeps advancing after contact and uses actual elapsed time on replay',()=>{
  const {result,play}=deliver(start('corners'),-25)
  for(const replay of [false,true]){
    const clock=playClock(result,play.endTime,replay)
    assert.ok(clock.finished)
    const time=runnerClock(result,play.endTime,replay,clock)
    assert.ok(replay?Math.abs(time-play.endTime)<1e-6:time>play.endTime)
  }
})
