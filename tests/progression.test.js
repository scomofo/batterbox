import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults,barrel } from '../src/practice.js'
import { evaluateSwing } from '../src/physics.js'
import { Career,saveCareer,loadCareer } from '../src/career.js'
import { exploit,readHitter } from '../src/scouting.js'
import { offers,rankAfter } from '../src/progression.js'

function complete(game,offset){
  for(let n=0;n<60&&!game.done;n++){
    const pitch=game.next()
    const swing={...barrel(pitch,'Simple'),time:pitch.duration+offset,batMph:game.settings.batMph,batter:pitch.batter}
    const result=evaluateSwing(pitch,swing)
    game.commit(pitch,result,swing,game.plan(pitch,result))
  }
  assert.ok(game.done)
}
const memory=()=>({setItem(k,v){this.value=v},getItem(){return this.value}})

test('an underperforming hitter can earn a delayed call-up and a qualifying contract',()=>{
  const career=new Career(defaults),store=memory()
  assert.equal(career.equip('gold'),false)
  for(let i=0;i<3;i++)complete(career.start(defaults),-.18)
  assert.equal(career.next.tier,'Rookie')
  assert.equal(career.badges.find(b=>b.name==='Triple-A').earned,false)
  for(let i=3;i<9;i++)complete(career.start(defaults),.015)
  assert.ok(career.games.some(g=>g.earned.some(b=>b.name==='Triple-A')))
  assert.ok(career.offers.some(o=>o.id==='comets'))
  assert.equal(career.nextSeason('unknown'),false)
  assert.ok(career.nextSeason('comets'))
  assert.equal(career.next.tier,'Triple-A')
  saveCareer(career,store)
  assert.deepEqual(loadCareer(defaults,store).next,career.next)
  assert.equal(offers({hits:0,walks:0,wins:8,hr:0}).length,1)
  assert.equal(offers({hits:11,walks:1,wins:5,hr:2}).length,4)
  assert.equal(rankAfter({games:5,hits:9,walks:1,hr:4}),1)
})

test('ratings and earned equipment change the next game without restyling prior replays',()=>{
  const career=new Career(defaults),store=memory()
  const first=career.start(defaults)
  complete(first,.018)
  assert.equal(career.equip('gold'),true)
  const second=career.start(defaults)
  assert.equal(career.equip('original'),false)
  assert.equal(first.next(),null)
  assert.equal(first.records[0].pitch.batFinish,'Natural')
  assert.equal(second.next().batFinish,'Gold')
  assert.ok(second.settings.batMph>first.settings.batMph)
  assert.deepEqual(defaults.batFinish,'Natural')
  saveCareer(career,store)
  const loaded=loadCareer(defaults,store)
  assert.deepEqual(loaded.games[0].records,first.records)
  assert.equal(loaded.active.next().batFinish,'Gold')
  assert.equal(loaded.active.settings.batMph,second.settings.batMph)
  assert.equal(barrel({target:{x:13,y:16},trainingReach:2},'Simple').x,12)
  assert.equal(barrel({target:{x:13,y:16},trainingReach:2},'Hard',{x:8,y:7}).x,10)
})

test('a pre-upgrade season restores the old pitch stream and receives new rules on rollover',()=>{
  const career=new Career(defaults),store=memory()
  career.adaptive=false
  for(let n=0;n<9;n++)complete(career.start(defaults),-.18)
  saveCareer(career,store)
  const legacy=JSON.parse(store.value)
  delete legacy.progress
  store.value=JSON.stringify(legacy)
  const loaded=loadCareer(defaults,store)
  assert.deepEqual(loaded.games.map(g=>g.records),career.games.map(g=>g.records))
  assert.ok(loaded.nextSeason())
  assert.ok(loaded.next.adaptive)
})

test('pitch plans follow repeated chases by batting side, protect three-ball counts and forget stale reads',()=>{
  const chase={pitch:{target:{x:13,y:0},batter:'L'},result:{swung:true,inZone:false}}
  const hit={...chase,result:{swung:true,hit:true}}
  const call={id:'cutter',target:{x:5,y:4}}
  const records=[chase,chase,chase]
  const read=readHitter(records,'L')
  assert.equal(read.lane,'inside')
  assert.equal(readHitter(records,'R').lane,undefined)
  assert.equal(readHitter([...records,hit],'L').lane,undefined)
  const away=exploit(call,read,{balls:2,strikes:2},()=>.2)
  assert.ok(away.target.x>10)
  assert.ok(exploit(call,read,{balls:3,strikes:2},()=>.2).target.x<9)
  assert.equal(call.target.x,5)
  assert.equal(readHitter([...records,...Array(24).fill({...chase,result:{swung:false,inZone:false}})],'L').lane,undefined)
})
