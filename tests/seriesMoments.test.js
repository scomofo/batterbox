import test from 'node:test'
import assert from 'node:assert/strict'
import { MajorMoment, loadMoment, saveMoment } from '../src/majorMoment.js'
import { moments, momentById } from '../src/momentCatalog.js'
import { la2024, tampa2020 } from '../src/seriesPitches.js'
import { situationPitch } from '../src/situations.js'
import { defaults, barrel } from '../src/practice.js'
import { evaluateSwing, ZONE_HEIGHT } from '../src/physics.js'
import { crossingTime } from '../src/box.js'

const snapshot=value=>JSON.parse(JSON.stringify(value))
function deliver(attempt,ms){
  const {mode,camera,stance,speed,batMph}=attempt.settings
  const pitch=Object.assign(attempt.next(),{mode,camera,stance,display:{speed}})
  const swing=ms==null?null:{
    time:crossingTime(pitch)+ms/1000,...barrel(pitch,'Simple'),batter:pitch.batter,batMph,
  }
  const result=evaluateSwing(pitch,swing)
  return attempt.commit(pitch,result,swing,attempt.plan(pitch,result))
}

test('the eight World Series starts set the score, occupancy, matchup and venue independently of practice',()=>{
  const starts=[
    ['game7',2025,7,10,4,4,0,'000','LR','Toronto'],
    ['la2024',2024,1,10,3,2,2,'111','LL','Canyon'],
    ['tampa2020',2020,4,9,7,6,2,'110','LR','Classic'],
    ['texas2023',2023,1,11,5,5,1,'000','RR','Classic'],
    ['la2018',2018,3,18,2,2,0,'000','LR','Canyon'],
    ['stl2011',2011,6,11,9,9,0,'000','RR','Harbor'],
    ['az2001',2001,7,9,2,2,1,'111','LR','Classic'],
    ['toronto1993',1993,6,9,6,5,1,'110','RL','Toronto'],
  ]
  const practice={...defaults,park:'Harbor',weather:'Rain',auto:true}
  const original=snapshot(practice)
  assert.equal(moments.length,starts.length)
  for(const [id,year,game,inning,away,home,outs,on,matchup,park] of starts){
    const m=momentById(id)
    assert.equal(m.year,year)
    assert.equal(m.game,game)
    const a=new MajorMoment(practice,id)
    assert.equal(a.state.moment,id)
    assert.deepEqual([a.state.inning,a.state.away,a.state.home,a.state.outs],[inning,away,home,outs])
    assert.equal(a.state.bases.map(Number).join(''),on)
    assert.equal(a.state.balls+a.state.strikes,0)
    const pitch=a.next()
    assert.equal(pitch.batter+pitch.hand,matchup)
    assert.equal(a.preview.hand,pitch.hand)
    assert.equal(Math.sign(a.preview.release.x),Math.sign(pitch.release.x))
    assert.equal(a.preview.savant,undefined)
    assert.equal(pitch.source,m.tracked?'recorded':'simulated')
    assert.equal(a.settings.auto,false)
    assert.equal(a.settings.park,park)
    assert.equal(a.settings.weather,'Clear')
    assert.equal(a.settings.lights,'Floodlights')
  }
  assert.deepEqual(practice,original)
})

test('five additional tracked pitches retain their path, speed and release through replay',()=>{
  assert.deepEqual([...la2024,...tampa2020].map(r=>
    [r.savant.game,r.savant.no,r.savant.id,r.savant.mph,r.balls,r.strikes,r.savant.spin]),[
    [775300,1,'four-seam',92.2,0,0,2373],
    [635897,1,'cutter',92.2,0,0,2555],
    [635897,2,'cutter',91.1,1,0,2563],
    [635897,3,'sinker',93.6,1,1,2277],
    [635897,4,'cutter',92.4,1,2,2561],
  ])
  for(const row of [...la2024,...tampa2020]){
    const p=situationPitch(row), r=row.savant
    const replay=situationPitch(snapshot(p))
    assert.ok(Math.abs(Math.hypot(r.vx,r.vy,r.vz)*3600/5280-r.mph)<.3)
    for(const t of [0,p.duration/2,p.duration]){
      const point=p.position(t)
      assert.ok(Math.abs(point.x-12*(r.x+t*(r.vx+r.ax*t/2)))<.01)
      assert.ok(Math.abs(point.y+ZONE_HEIGHT-12*(r.z+t*(r.vz+r.az*t/2)))<.01)
      assert.deepEqual(replay.position(t),point)
    }
  }
})

test('a first-pitch slam wins the 2024 opener while a take branches to the same left-handed matchup',()=>{
  const a=new MajorMoment(defaults,'la2024')
  const homer=deliver(a,11)
  assert.equal(homer.pitch.playId,la2024[0].playId)
  assert.equal(homer.play.runs,4)
  assert.match(homer.play.detail,/Los Angeles wins Game 1 .*grand slam/)
  assert.deepEqual([a.state.status,a.state.home,a.state.away],['won',6,3])
  assert.equal(a.next(),null)

  const b=new MajorMoment(defaults,'la2024')
  assert.equal(deliver(b,null).play.title,'Called strike')
  const branch=b.next()
  assert.equal(branch.hand,'L')
  assert.equal(branch.source,'simulated')
  assert.equal(branch.savant,undefined)
  assert.deepEqual(snapshot(b.next()),snapshot(branch))
  deliver(b,-130)
  deliver(b,-130)
  assert.equal(b.state.status,'lost')
})

test('Tampa can stay on the recorded sequence with two swings or diverge on a borderline take',()=>{
  const a=new MajorMoment(defaults,'tampa2020')
  const records=[null,-130,-130,11].map(ms=>deliver(a,ms))
  assert.deepEqual(records.map(r=>r.pitch.playId),tampa2020.map(r=>r.playId))
  assert.equal(a.state.status,'won')
  assert.equal(a.state.home,9)
  assert.match(records.at(-1).play.detail,/Tampa Bay wins Game 4/)
  const b=new MajorMoment(defaults,'tampa2020')
  deliver(b,null)
  deliver(b,null)
  assert.equal(b.state.balls,2)
  assert.equal(b.next().source,'simulated')
  assert.equal(b.next().hand,'R')
})

test('the simulated 1993 sequence follows the documented count and can yield the championship score',()=>{
  const a=new MajorMoment(defaults,'toronto1993')
  const rows=[null,null,null,-130,10].map(ms=>deliver(a,ms))
  assert.deepEqual(rows.map(({play:{before:s}})=>[s.balls,s.strikes]),[[0,0],[1,0],[2,0],[2,1],[2,2]])
  for(const {pitch} of rows){
    assert.equal(pitch.source,'simulated')
    assert.equal(pitch.hand,'L')
    assert.equal(pitch.savant,undefined)
    assert.equal(pitch.playId,undefined)
  }
  assert.match(rows.at(-1).play.detail,/Toronto wins the Series/)
  assert.deepEqual([a.state.status,a.state.home,a.state.away],['won',8,6])
  const b=new MajorMoment(defaults,'toronto1993')
  for(let i=0;i<3;i++)deliver(b,-130)
  assert.equal(b.state.hitter,2)
  assert.equal(b.next().batter,'L')
  assert.equal(b.state.onSequence,false)
  assert.equal(b.next().hand,'L')
})

test('saved logs and alternate outcomes coexist across all eight games and survive changing gear',()=>{
  const items=new Map()
  const store={getItem:k=>items.get(k),setItem:(k,value)=>items.set(k,value)}
  const plays={texas2023:[null,null],la2018:[null,null,null],az2001:[-125],stl2011:[null,null],game7:[17],la2024:[-24],tampa2020:[null,-130],toronto1993:[null,null,null,-130]}
  const attempts=moments.map(({id},i)=>{
    const attempt=new MajorMoment({...defaults,jerseyNumber:String(10+i),stance:'Open'},id)
    for(const ms of plays[id])deliver(attempt,ms)
    assert.ok(saveMoment(attempt,store))
    return attempt
  })
  assert.equal(items.size,8)
  assert.equal(items.has('batterbox.game7.v1'),true)
  assert.equal(loadMoment(defaults,store,'unknown'),null)
  for(const attempt of attempts){
    const loaded=loadMoment(defaults,store,attempt.scenario.id)
    assert.deepEqual(loaded.state,attempt.state)
    assert.deepEqual(loaded.records,attempt.records)
    if(!loaded.done){
      const next=loaded.next()
      assert.equal(next.jerseyNumber,defaults.jerseyNumber)
      assert.deepEqual(next.position(.12),attempt.next().position(.12))
    }
  }
  items.set('batterbox.la2024.v1','{')
  assert.equal(loadMoment(defaults,store,'la2024'),null)
  assert.deepEqual(loadMoment(defaults,store).records,attempts[0].records)
})
