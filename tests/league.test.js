import { test } from 'node:test'
import assert from 'node:assert/strict'
import { League, saveLeague, loadLeague } from '../src/league.js'
import { Bracket, clubs } from '../src/leagueSchedule.js'
import { barrel, defaults } from '../src/practice.js'
import { evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'

const snapshot=value=>JSON.parse(JSON.stringify(value))
const store=()=>({setItem(key,value){this.data=value},getItem(){return this.data}})
const sum=(order,key)=>order.reduce((a,b)=>a+b[key],0)
const strike={outcome:'Called strike',strike:true,inZone:true,swung:false}
const homer={outcome:'Home run',fair:true,hit:true,bases:4,contact:true}

function score(game,result){
  const pitch=game.next()
  return game.commit(pitch,result,null,game.plan(pitch,result))
}

function pitch(game,hit=false,cast){
  const p=game.next()
  p.display={speed:1,retries:0}
  const swing=hit?{time:crossingTime(p)+(cast?0:.018),...barrel(p,'Simple'),batMph:85,batter:p.batter}:null
  if(cast){
    swing.swept=true
    swing.impact=sweepContact(p,swing,cast)
    if(swing.impact)p.hitTime=swing.impact.time
  }
  const result=evaluateSwing(p,swing)
  return game.commit(p,result,swing,game.plan(p,result))
}

function checkBox(game){
  const {state,lines,home,away,records,staff}=game
  assert.equal(lines.length,state.inning)
  assert.equal(sum(lines,'away'),state.away)
  assert.equal(sum(lines,'home'),state.home)
  assert.equal(sum(home.order,'runs'),state.home)
  assert.equal(sum(away.order,'runs'),state.away)
  assert.equal(sum(staff,'pitches'),records.length)
  assert.equal(sum(away.order,'atBats')-sum(away.order,'hits'),state.inning*3)
}

test('all home outs are played and every road half is simulated in a full game',()=>{
  const league=new League(), game=league.start(defaults,'league')
  assert.equal(game.state.inning,1)
  assert.equal(game.state.hitter,1)
  assert.deepEqual(snapshot(game.next()),snapshot(game.next()))
  const sides=new Set(),types=new Set(),pitchers=new Set()
  for(let n=0;n<81;n++){
    assert.equal(game.state.inning,1+Math.floor(n/9))
    assert.equal(game.state.hitter,1+Math.floor(n/3)%9)
    assert.equal(game.state.outs,Math.floor(n/3)%3)
    const {play,pitch}=score(game,strike)
    assert.equal(play.before.batter,pitch.batter)
    assert.equal(play.before.league.hand,pitch.hand)
    sides.add(pitch.batter)
    types.add(pitch.id)
    pitchers.add(pitch.profile)
    assert.equal(!!play.between,n%3===2)
    if(n%9===8&&n!==80){
      assert.equal(play.after.outs,3)
      assert.equal(game.state.outs,0)
      assert.equal(game.state.away,play.after.away+play.sim.away)
      assert.equal(game.state.balls+game.state.strikes,0)
      assert.deepEqual(game.state.bases,[false,false,false])
    }
  }
  assert.equal(sides.size,2)
  assert.ok(types.size>=5)
  assert.equal(pitchers.size,4)
  assert.equal(game.state.status,'lost')
  assert.equal(game.next(),null)
  assert.ok(game.home.order.every(b=>b.pa===3&&b.strikeouts===3))
  checkBox(game)
})

test('a lead through top nine skips the last half without fabricating a walk-off',()=>{
  const game=new League().start(defaults)
  for(let i=0;i<4;i++){
    const {play}=score(game,homer)
    assert.equal(play.after.status,'live')
  }
  while(!game.done)score(game,strike)
  assert.equal(game.state.status,'won')
  assert.equal(game.state.home,4)
  assert.equal(game.lines[8].home,null)
  assert.equal(game.records.at(-1).play.after.inning,8)
  assert.equal(game.records.at(-1).play.after.status,'live')
  assert.equal(game.records.length,76)
  checkBox(game)
})

test('a ninth inning tie extends play, and only the winning run counts on an extra-inning hit',()=>{
  const game=new League().start(defaults)
  for(let i=0;i<3;i++)score(game,homer)
  while(game.state.inning<10)score(game,strike)
  assert.equal(game.records.at(-1).play.after.status,'tied')
  assert.equal(game.state.status,'live')
  assert.equal(game.state.outs,0)
  while(game.state.home<game.state.away)score(game,homer)
  score(game,{...homer,bases:3})
  const p=game.next(),hit={...homer,bases:2},play=game.plan(p,hit)
  const rec=game.commit(p,hit,null,play)
  assert.equal(rec.play.title,'Single')
  assert.equal(rec.play.after.status,'won')
  assert.equal(game.state.home-game.state.away,1)
  assert.equal(game.state.inning,10)
  assert.equal(game.commit(p,hit,null,play),undefined)
  assert.equal(sum(game.home.order,'doubles'),0)
  assert.equal(sum(game.home.order,'triples'),1)
  checkBox(game)
})

test('walks and wild pitches credit the right runners and preserve the batter mid-count',()=>{
  const game=new League().start(defaults)
  for(let i=0;i<16;i++)score(game,{strike:false,outcome:'Ball'})
  assert.equal(game.state.home,1)
  assert.equal(game.home.order[0].runs,1)
  assert.equal(game.home.order[3].rbi,1)
  const loose={...game.next(),dirtTime:.3},result={strike:false,outcome:'Ball'}
  game.commit(loose,result,null,game.plan(loose,result))
  assert.equal(game.home.order[1].runs,1)
  assert.equal(game.state.hitter,5)
  assert.equal(game.home.order[4].rbi,0)
  assert.equal(game.state.balls,1)
  score(game,result)
  score(game,result)
  const fourth={...game.next(),dirtTime:.3}
  game.commit(fourth,result,null,game.plan(fourth,result))
  assert.equal(game.state.home,3)
  assert.equal(game.home.order[4].walks,1)
  assert.equal(game.home.order[4].rbi,0)
  checkBox(game)
})

test('independent saves rebuild every pitch including swept contact, kit and new controls',async()=>{
  const settings={...defaults,batter:'L',jerseyNumber:'7',gear:'Crimson',mode:'Hard',boxIn:2,boxUp:-3,auto:true}
  const league=new League(),storage=store()
  assert.equal(league.choose('league','home','SUM'),true)
  assert.equal(league.league.away,'SFN')
  const game=league.start(settings,'league')
  assert.equal(game.settings.auto,false)
  assert.equal(game.settings.batter,'L')
  assert.equal(new Set(game.home.order.map(b=>b.kit.jerseyNumber)).size,9)
  assert.equal(league.choose('league','away','JTS'),false)
  const record=pitch(game,true,await initJolt())
  assert.equal(record.swing.impact.time,record.pitch.hitTime)
  for(let n=0;n<15;n++)pitch(game,n%3===1)
  const playoffs=league.start(settings,'playoffs')
  pitch(playoffs)
  assert.equal(saveLeague(league,storage),true)
  const restored=loadLeague(defaults,storage)
  const live=restored.start(defaults,'league')
  assert.deepEqual(live.state,game.state)
  assert.equal(live.settings.mode,defaults.mode)
  assert.deepEqual(live.records,game.records)
  assert.deepEqual(live.home,game.home)
  assert.deepEqual(snapshot(live.next(settings)),snapshot(game.next()))
  assert.deepEqual(restored.current('playoffs').records,playoffs.records)
  assert.equal(restored.start({...defaults,mode:'Hard',speed:.5},'league'),live)
  assert.equal(live.settings.mode,'Hard')
  assert.equal(live.settings.speed,.5)
  assert.equal(live.settings.park,'Canyon')
  restored.reset('league')
  assert.equal(restored.current('league'),null)
  assert.equal(restored.games('playoffs').length,1)
})

test('all eight seeds can play a deciding game seven in each round',()=>{
  for(const {code} of clubs){
    const bracket=new Bracket(code,3)
    for(let round=1;round<=3;round++){
      for(let g=1;g<=7;g++){
        assert.equal(bracket.next.round,round)
        assert.equal(bracket.next.game,g)
        assert.notEqual(bracket.next.away,code)
        bracket.advance(g%2===1)
      }
    }
    assert.equal(bracket.champion,code)
    assert.equal(bracket.next,null)
    assert.ok(bracket.rounds.flat().every(series=>series.winner&&series.score.includes(4)))
  }
})

test('a playoff sweep advances three times, keeps scorebooks and awards each honor only once',()=>{
  const league=new League(),storage=store()
  assert.ok(league.choose('playoffs','format','late'))
  for(let g=0;g<12;g++){
    const game=league.start(defaults,'playoffs')
    assert.equal(game.state.inning,7)
    assert.equal(game.scenario.round,1+Math.floor(g/4))
    assert.equal(game.scenario.game,g%4+1)
    assert.equal(league.choose('playoffs','format','full'),false)
    for(let i=0;i<100&&!game.done;i++)pitch(game,game.state.home<game.state.away+3)
    assert.equal(game.state.status,'won')
    assert.equal(game.clinched,g%4===3)
    assert.equal(game.champion,g===11)
    if(game.champion)assert.equal(game.records.at(-1).play.champion,true)
    checkBox(game)
  }
  assert.equal(league.finished,true)
  assert.equal(league.start(defaults,'playoffs'),null)
  assert.equal(league.bracket.champion,league.playoffs.home)
  assert.equal(saveLeague(league,storage),true)
  const copy=loadLeague(defaults,storage)
  assert.deepEqual(copy.bracket,league.bracket)
  assert.deepEqual(copy.honors,{pennants:1,finals:1,cups:1})
  assert.equal(copy.games('playoffs').length,12)
  assert.deepEqual(copy.games('playoffs')[6].records,league.games('playoffs')[6].records)
  copy.reset('playoffs')
  assert.equal(copy.finished,false)
  assert.equal(copy.games('playoffs').length,0)
  saveLeague(copy,storage)
  assert.deepEqual(loadLeague(defaults,storage).honors,league.honors)
})

test('elimination simulates the rest of the field and restores the same winners',()=>{
  const league=new League(),storage=store()
  for(let i=0;i<4;i++){
    const game=league.start(defaults,'playoffs')
    assert.equal(game.state.inning,1)
    while(!game.done)pitch(game)
    assert.equal(game.losses,i+1)
    checkBox(game)
  }
  assert.equal(league.finished,true)
  assert.notEqual(league.bracket.champion,league.playoffs.home)
  assert.equal(league.honors.cups,0)
  saveLeague(league,storage)
  const restored=loadLeague(defaults,storage)
  assert.deepEqual(restored.bracket,league.bracket)
  assert.equal(restored.start(defaults,'playoffs'),null)
})

test('bad input, invalid seeds and impossible progress are rejected',()=>{
  const league=new League(),storage=store()
  pitch(league.start(defaults,'playoffs'))
  for(const alter of [
    data=>data.playoffs.home='<script>',
    data=>data.league.seed=-1,
    data=>data.playoffs.games[0][0].swing={time:'early'},
    data=>data.playoffs.games.push([]),
    data=>data.league.format='late',
    data=>data.honors.cups=-5,
  ]){
    saveLeague(league,storage)
    const data=JSON.parse(storage.data)
    alter(data)
    storage.data=JSON.stringify(data)
    assert.equal(loadLeague(defaults,storage),null)
  }
  const denied={getItem(){throw Error()},setItem(){throw Error()}}
  assert.equal(loadLeague(defaults,denied),null)
  assert.equal(saveLeague(league,denied),false)
})
