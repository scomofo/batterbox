import test from 'node:test'
import assert from 'node:assert/strict'
import { League,saveLeague,loadLeague } from '../src/league.js'
import { defaults } from '../src/practice.js'
import { cpuSwing, pitchMenu } from '../src/pitching.js'
import { evaluateSwing } from '../src/physics.js'
import { fieldChance,liveScore,visitorPlay } from '../src/defense.js'
import { highlights,commentary } from '../src/gameReel.js'
import { FRONT } from '../src/aero.js'

function start(play='both',mode='league',late=false){
  const league=new League()
  assert.ok(league.choose(mode,'play',play))
  if(late)assert.ok(league.choose(mode,'format','late'))
  const game=league.start({...defaults,mode:'Hard',contactPhysics:true},mode)
  return {league,game}
}
function score(game,result){
  const pitch=game.next()
  return game.commit(pitch,result,null,game.plan(pitch,result))
}
const hit=(bases=1)=>({fair:true,hit:true,contact:true,bases})
const out=()=>({fair:true,contact:true,outcome:'Flyout',catchTime:3,distance:105,fieldPoint:{x:0,z:100}})
function retire(game){
  const outs=game.state.outs
  for(let i=outs;i<3;i++)score(game,out())
}

test('aim, release and pitch selection are reproducible and change the flight',()=>{
  const {game}=start()
  assert.equal(game.settings.contactPhysics,false)
  assert.equal(game.settings.weather,'Live')
  assert.equal(game.state.top,true)
  const menu=pitchMenu(game.arm)
  assert.equal(menu.length,3)
  const deliver=miss=>game.next({command:{slot:1,x:7,y:5,miss}})
  const p=deliver(0)
  assert.equal(p.id,menu[1].id)
  assert.deepEqual(p.target,deliver(0).target)
  assert.ok(deliver(300).target.y<deliver(-300).target.y)
  assert.ok(deliver(300).mph<p.mph)
  assert.deepEqual(cpuSwing(game,p),cpuSwing(game,deliver(0)))
  assert.equal(game.arm.pitches,0)
})

test('top half credits road runners, then restores the home hitter, controls and opposing arm',()=>{
  const {game}=start()
  score(game,hit())
  const hr=score(game,hit(4))
  assert.equal(game.state.away,2)
  assert.equal(game.state.home,0)
  assert.equal(game.away.order[0].runs,1)
  assert.equal(game.away.order[1].rbi,2)
  assert.equal(liveScore(hr.play,14).away,1)
  assert.equal(liveScore(hr.play,14).home,0)
  retire(game)
  assert.equal(game.state.top,false)
  assert.equal(game.state.inning,1)
  assert.equal(game.settings.contactPhysics,true)
  assert.equal(game.settings.mode,'Hard')
  assert.equal(game.homeStaff[0].pitches,5)
  assert.equal(game.arm.pitches,0)
  assert.equal(game.arm,game.staff[0])
  assert.equal(game.next().command,undefined)
  retire(game)
  assert.equal(game.state.inning,2)
  assert.equal(game.state.league.hitter,game.away.order[5].name)
  assert.equal(game.arm.pitches,5)
})

test('a winning lead skips the bottom ninth and a visitor lead cannot win before the final home out',()=>{
  for(const lead of [true,false]){
    const {game}=start()
    for(let i=1;i<=8;i++){
      retire(game)
      if(i===1&&lead)score(game,hit(4))
      retire(game)
    }
    if(!lead)score(game,hit(4))
    assert.equal(game.state.inning,9)
    assert.equal(game.done,false)
    retire(game)
    if(lead){
      assert.equal(game.state.status,'won')
      assert.equal(game.lines[8].home,null)
    }else{
      assert.equal(game.done,false)
      score(game,hit(4))
      retire(game)
      assert.equal(game.state.inning,10)
      assert.ok(game.state.top)
      score(game,hit(4))
      retire(game)
      retire(game)
      assert.equal(game.state.status,'lost')
    }
  }
})

const ground=()=>({fair:true,contact:true,hit:false,bases:0,outcome:'Groundout',flightTime:.4,
  flight:()=>({x:-20*12,y:-28,z:112-FRONT}),fielding:{position:'SS',time:.95,distance:113}})
const situation={inning:10,top:true,away:4,home:4,outs:1,balls:0,strikes:0,bases:[true,false,true],status:'live'}
test('a throw to second can erase the run on a double play, while throwing home or waiting changes the race',()=>{
  function turn(bag,delay){
    const r=ground()
    const defense={...fieldChance(r).glove,bag,delay}
    return visitorPlay(situation,{defense},r)
  }
  const dp=turn(2,.26)
  assert.equal(dp.title,'Double play')
  assert.equal(dp.after.outs,3)
  assert.equal(dp.runs,0)
  assert.equal(dp.throws.length,2)
  assert.equal(dp.after.away,4)
  const tag=turn(4,0)
  assert.equal(tag.moves.find(m=>m.from===3).out,'tag')
  assert.equal(tag.runs,0)
  const late=turn(2,2.4)
  assert.equal(late.title,'Single')
  assert.equal(late.runs,1)
  assert.equal(late.after.outs,1)
  assert.equal(late.after.away,5)
})

test('movement decides a fly out or a base hit and the fielding decision stays with its replay',()=>{
  const r={...out(),flight:()=>({x:0,z:310-FRONT,y:33})}
  const {glove}=fieldChance(r)
  const attempt={defense:{...glove}}
  const before={...situation,bases:[false,false,false]}
  const caught=visitorPlay(before,attempt,{...r})
  assert.equal(caught.after.outs,2)
  assert.equal(attempt.defense.position,'CF')
  const miss={defense:{x:32,z:260}}
  const safe=visitorPlay(before,miss,{...r})
  assert.equal(safe.after.outs,1)
  assert.equal(safe.after.bases[0],true)
  assert.ok(miss.defense.missed)
})

test('a pitching-only postseason fixture simulates six innings, advances the bracket and restores every call',()=>{
  const {league,game}=start('pitch','playoffs',true)
  assert.equal(game.state.inning,7)
  assert.equal(game.state.top,true)
  assert.equal(game.arm.role,'Relief')
  while(!game.done&&game.records.length<180){
    const i=game.records.length
    const pitch=game.next({...game.settings,command:{slot:i%3,x:6,y:-8,miss:34}})
    const swing=cpuSwing(game,pitch)
    const result=evaluateSwing(pitch,swing)
    if(result.fair&&!result.clearsWall)pitch.defense={...fieldChance(result).glove,bag:1,delay:.25}
    game.commit(pitch,result,swing,game.plan(pitch,result))
  }
  assert.ok(game.done)
  assert.equal(league.bracket.next.game,2)
  assert.ok(game.records.every(r=>r.pitch.command&&r.play.before.top))
  assert.ok(game.records.some(r=>r.pitch.defense))
  const storage={setItem(k,v){this.log=v},getItem(){return this.log}}
  assert.ok(saveLeague(league,storage))
  const restored=loadLeague(defaults,storage)
  const same=restored.current('playoffs')
  assert.deepEqual(same.state,game.state)
  assert.deepEqual(same.lines,game.lines)
  assert.deepEqual(same.records,game.records)
  assert.deepEqual(restored.bracket,league.bracket)
})

test('the TV package ranks key decisions and preserves chronology, scores and the full pitch list',()=>{
  const {game}=start()
  for(let i=0;i<2;i++)score(game,{outcome:'Called strike',strike:true})
  score(game,{outcome:'Swing and miss',strike:true,swung:true})
  score(game,hit(4))
  score(game,hit(2))
  const snapshot=JSON.stringify(game.records)
  const clips=highlights(game.records)
  assert.deepEqual(clips,game.records.slice(2))
  assert.match(commentary(clips[0]),/Strike three/)
  assert.match(commentary(clips[1]),/Summit take the lead/)
  assert.equal(snapshot,JSON.stringify(game.records))
})

test('postseason archives preserve each game’s own weather when batting preferences change',()=>{
  const league=new League()
  league.choose('playoffs','format','late')
  const first=league.start({...defaults,weather:'Clear'},'playoffs')
  while(!first.done&&first.records.length<500){
    const pitch=first.next()
    const result=evaluateSwing(pitch,null)
    first.commit(pitch,result,null,first.plan(pitch,result))
  }
  assert.ok(first.done)
  const second=league.start({...defaults,weather:'Live'},'playoffs')
  const pitch=second.next(),result=evaluateSwing(pitch,null)
  second.commit(pitch,result,null,second.plan(pitch,result))
  const storage={setItem(k,v){this.log=v},getItem(){return this.log}}
  assert.ok(saveLeague(league,storage))
  const restored=loadLeague(defaults,storage)
  assert.ok(restored)
  assert.equal(restored.games('playoffs')[0].records[0].pitch.conditions,undefined)
  assert.deepEqual(restored.games('playoffs')[1].records[0].pitch.conditions,pitch.conditions)
  assert.ok(pitch.conditions)
})
