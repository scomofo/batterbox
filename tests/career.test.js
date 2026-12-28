import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Career, saveCareer, loadCareer, clearCareer } from '../src/career.js'
import { defaults, barrel } from '../src/practice.js'
import { evaluateSwing } from '../src/physics.js'
import { scoreAt, scorePlay } from '../src/situationScore.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'
import { crossingTime } from '../src/box.js'

const snapshot=value=>JSON.parse(JSON.stringify(value))
const key='batterbox.career.v1'
function memory(){
  const items=new Map()
  return {items,getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)}
}

function deliver(game,offset,cast){
  const pitch=game.next()
  const {batMph,speed}=game.settings
  pitch.display={speed}
  const swing=offset==null?null:{
    time:crossingTime(pitch)+offset/1000,...barrel(pitch,'Simple'),batter:pitch.batter,batMph,
  }
  if(cast){
    swing.swept=true
    swing.impact=sweepContact(pitch,swing,cast)
    if(swing.impact)pitch.hitTime=swing.impact.time
  }
  const result=evaluateSwing(pitch,swing)
  const play=game.plan(pitch,result)
  return game.commit(pitch,result,swing,play)
}
function complete(game,offset){
  for(let i=0;i<60&&!game.done;i++)deliver(game,offset)
  assert.ok(game.done)
  assert.equal(game.next(),null)
  assert.equal(game.stats.pa,3)
}

test('the first swing can put the Foxes ahead without triggering a walk-off or mutating the replay',()=>{
  const career=new Career(defaults)
  assert.equal(career.next.game,1)
  const game=career.start(defaults)
  assert.equal(career.active,game)
  assert.deepEqual(snapshot(game.next()),snapshot(game.next()))
  const {pitch,result,play,swing}=deliver(game,18)
  assert.equal(pitch.mph,84)
  assert.equal(play.title,'Home run')
  assert.equal(play.after.status,'live')
  assert.equal(play.after.inning,1)
  assert.equal(scoreAt(play,play.endTime).home,1)
  assert.equal(game.state.inning,5)
  assert.equal(game.state.home,play.after.home+play.sim.home)
  assert.equal(game.state.away,play.after.away+play.sim.away)
  assert.equal(game.state.career.pa,2)
  assert.equal(game.stats.hr,1)
  assert.equal(career.stats.walkoffs,0)
  assert.equal(career.stats.wins,0)
  assert.equal(career.stats.avg,'1.000')
  assert.equal(career.stats.slg,'4.000')
  assert.equal(game.commit(pitch,result,swing,play),undefined)
  assert.equal(game.records.length,1)
  assert.ok(game.earned.some(e=>e.name==='First homer'))
})

test('the same bases-loaded double scores every runner early and stops at the winning run late',()=>{
  const state={home:3,away:3,outs:2,bases:[true,true,true],status:'live'}
  const hit={fair:true,contact:true,hit:true,bases:2,fielding:{distance:300}}
  for(const inning of [1,5,8]){
    const early=scorePlay({...state,inning},{},hit)
    assert.deepEqual([early.title,early.runs,early.after.status],['Double',3,'live'])
  }
  const late=scorePlay({...state,inning:9},{},hit)
  assert.deepEqual([late.title,late.runs,late.after.status],['Single',1,'won'])
})

test('a loose third strike with two outs ends only the current half-inning',()=>{
  const game=new Career(defaults).start(defaults)
  for(const inning of [1,5]){
    game.state={...game.state,inning,outs:2,bases:[true,true,true],strikes:2}
    const pitch={...game.next(),dirtTime:.35}
    const result={strike:true,swung:true,outcome:'Swing and miss'}
    const play=game.plan(pitch,result)
    assert.equal(play.after.outs,3)
    assert.equal(play.title,'Strikeout')
    assert.equal(play.runs,0)
    assert.equal(play.after.status,'live')
    assert.deepEqual(play.after.bases,[false,false,false])
    game.commit(pitch,result,null,play)
    assert.ok(game.state.inning>inning)
    assert.ok(game.state.outs<3)
    assert.equal(game.state.strikes,0)
    assert.ok(game.next())
  }
  assert.equal(game.stats.strikeouts,2)
  assert.equal(game.stats.rbi,0)
})

test('a mid-count reload retains the custom hitter and every 3D swing while controls can change',async()=>{
  const first={...defaults,jerseyNumber:'39',gear:'Forest',build:'Power',batter:'L',stance:'Open',
    batFinish:'Cherry',mode:'Hard',boxIn:2,boxUp:-3,camera:'Eyes',windup:1,speed:.5,contactPhysics:true}
  const career=new Career(first), store=memory()
  const game=career.start(first)
  const record=deliver(game,0,await initJolt())
  assert.equal(record.pitch.hitTime,record.swing.impact.time)
  deliver(game,null)
  assert.equal(game.state.career.pa,2)
  assert.equal(game.stats.pa,1)
  assert.equal(game.records.at(-1).play.between,undefined)
  assert.ok(saveCareer(career,store))
  const restored=loadCareer(defaults,store)
  const live=restored.start(defaults)
  assert.equal(live,restored.start(defaults))
  assert.equal(restored.games.length,1)
  assert.deepEqual(live.records,game.records)
  assert.deepEqual(live.state,game.state)
  assert.deepEqual(restored.player,career.player)
  assert.equal(live.settings.camera,defaults.camera)
  assert.equal(live.settings.batter,'L')
  assert.equal(live.settings.jerseyNumber,'39')
  assert.equal(live.settings.stance,'Open')
  assert.deepEqual(snapshot(live.next(first)),snapshot(game.next()))
  complete(live,18)
  const next=restored.start(defaults)
  assert.equal(next.state.career.game,2)
  assert.equal(next.settings.gear,first.gear)
  assert.equal(next.settings.batter,first.batter)
  assert.equal(next.settings.park,'Canyon')
  assert.equal(next.next().hand,'L')
  assert.deepEqual(loadCareer(defaults,store).active.records,game.records)
})

test('a completed season has nine scorebooks, two promotions and lifetime carryover',()=>{
  const settings={...defaults,jerseyNumber:'81',auto:true}
  const store=memory(),career=new Career(settings)
  const opponents=new Set(),parks=new Set()
  assert.equal(career.nextSeason(),false)
  for(let n=1;n<=9;n++){
    const fixture=career.next
    const game=career.start(settings)
    assert.equal(game.settings.auto,false)
    assert.equal(fixture.game,n)
    assert.equal(fixture.tier,n<=3?'Rookie':n<=6?'Triple-A':'Majors')
    opponents.add(fixture.awayName)
    parks.add(game.settings.park)
    complete(game,18)
    const trips=game.records.filter(r=>r.play.between)
    assert.deepEqual(trips.map(r=>r.play.before.career.pa),[1,2,3])
    assert.equal(trips[0].play.before.inning,1)
    assert.equal(trips[1].play.before.inning,5)
    const late=trips[2].play.before
    assert.equal(late.inning,late.home>late.away?8:9)
    assert.equal(career.stats.games,n)
    assert.equal(career.stats.pa,n*3)
    assert.equal(career.active,null)
  }
  assert.equal(opponents.size,9)
  assert.equal(parks.size,4)
  assert.ok(career.games[2].earned.some(e=>e.name==='Triple-A'))
  assert.ok(career.games[5].earned.some(e=>e.name==='Majors'))
  assert.ok(career.seasonComplete)
  assert.equal(career.start(settings),null)
  assert.equal(career.stats.wins+career.stats.losses+career.stats.ties,9)
  assert.ok(saveCareer(career,store))
  const restored=loadCareer(defaults,store)
  for(const [i,game] of restored.games.entries()){
    assert.deepEqual(game.records,career.games[i].records)
    assert.deepEqual(game.earned,career.games[i].earned)
  }
  const lifetime=restored.lifetime
  assert.ok(restored.nextSeason())
  assert.equal(restored.games.length,0)
  assert.equal(restored.season,2)
  assert.equal(restored.stats.hits,0)
  assert.deepEqual(restored.lifetime,lifetime)
  assert.ok(saveCareer(restored,store))
  const next=loadCareer(defaults,store)
  assert.deepEqual(next.lifetime,lifetime)
  assert.equal(next.next.game,1)
  assert.equal(next.season,2)
  assert.equal(next.player.jerseyNumber,'81')
  const opener=next.start(defaults)
  assert.notEqual(opener.next().seed,career.games[0].records[0].pitch.seed)
  complete(opener,null)
  assert.equal(next.lifetime.games,10)
  assert.equal(next.lifetime.pa,30)
  assert.equal(next.stats.games,1)
  assert.ok(saveCareer(next,store))
  assert.deepEqual(loadCareer(defaults,store).lifetime,next.lifetime)
})

test('score opportunities change with real hits while the opposing lineup stays independent',()=>{
  const takes=new Career(defaults),swings=new Career(defaults)
  for(let i=0;i<9;i++){
    const no=takes.start(defaults),yes=swings.start(defaults)
    complete(no,null)
    complete(yes,18)
    assert.equal(no.state.away,yes.state.away)
  }
  assert.ok(swings.stats.wins>takes.stats.wins)
  assert.equal(takes.stats.pa,27)
  assert.equal(takes.stats.hits,0)
  assert.ok(takes.stats.walks>0)
  assert.equal(takes.stats.atBats,takes.stats.strikeouts)
  assert.equal(takes.stats.obp,(takes.stats.walks/27).toFixed(3).slice(1))
  assert.equal(takes.stats.walks+takes.stats.strikeouts,27)
  assert.equal(takes.games[8].state.status,'tied')
})

test('blocked storage, impossible saves and a career reset leave practice and moments intact',()=>{
  const store=memory(),career=new Career(defaults)
  assert.equal(loadCareer(defaults,store),null)
  const game=career.start(defaults)
  deliver(game,null)
  const blocked={setItem(){throw new Error('blocked')}}
  assert.equal(saveCareer(career,blocked),false)
  assert.equal(clearCareer(blocked),false)
  assert.equal(game.records.length,1)
  store.setItem('batterbox.game7.v1','[]')
  store.setItem('batterbox.session.v1','{}')
  assert.ok(saveCareer(career,store))
  const valid=JSON.parse(store.getItem(key))
  for(const data of [{...valid,season:2},{...valid,prior:{...valid.prior,hits:50}},
    {...valid,games:[[],[]]},{...valid,games:[[{swing:{time:'x'}}]]}]){
    store.setItem(key,JSON.stringify(data))
    assert.equal(loadCareer(defaults,store),null)
  }
  assert.ok(clearCareer(store))
  assert.equal(store.getItem(key),null)
  assert.equal(store.getItem('batterbox.session.v1'),'{}')
  assert.equal(store.getItem('batterbox.game7.v1'),'[]')
})
