import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { battedFlight } from '../src/battedFlight.js'
import { outfieldPath } from '../src/outfieldPath.js'
import { ArcadeRound, pitchesPerRound } from '../src/arcadeScore.js'
import { League, loadLeague, saveLeague } from '../src/league.js'
import { defaults, barrel } from '../src/practice.js'
import { weatherAt, weatherLabel } from '../src/weather.js'
import { weatherModes, venueSettings } from '../src/presentation.js'

const live={park:'Classic',weather:'Live'}
const origin={x:0,y:0,z:0}
const copy=value=>JSON.parse(JSON.stringify(value))

test('live weather varies by fixture and pitch, leaving damp ground after a shower',()=>{
  const sequence=Array.from({length:128},(_,i)=>weatherAt(live,i))
  assert.deepEqual(new Set(sequence.map(c=>c.sky)),new Set(['Clear','Mist','Rain']))
  assert.ok(sequence.some(c=>c.sky==='Clear'&&c.wet>.5))
  assert.ok(sequence.some(c=>c.out>8)&&sequence.some(c=>c.out< -8))
  assert.ok(sequence.some(c=>c.cross>8)&&sequence.some(c=>c.cross< -8))
  const settings={...live,weatherSeed:125311}
  assert.notDeepEqual(weatherAt(settings,0),sequence[0])
  for(let i=127;i>=0;i--){
    const c=weatherAt(settings,i)
    assert.deepEqual(c,weatherAt(copy(settings),i))
    assert.deepEqual(sequence[i],weatherAt(live,i))
    for(const v of [c.cloud,c.rain,c.wet])assert.ok(v>=0&&v<=1)
    assert.match(weatherLabel(c),/^(Clear|Mist|Rain) · (Calm|\d+ mph )/)
  }
})

test('the closed roof and all static weather choices preserve still air and a dry field',()=>{
  assert.ok(weatherModes.includes('Live'))
  const indoor={...live,park:'Toronto'}
  assert.equal(venueSettings(indoor).weather,'Clear')
  assert.equal(weatherAt(indoor,15),undefined)
  for(const weather of [undefined,'Clear','Mist','Rain'])assert.equal(weatherAt({...live,weather},15),undefined)
  assert.equal(weatherLabel(), '')
})

test('recorded conditions drive standard and swept contact independently of subsequent weather',()=>{
  const first=makePitch({conditions:weatherAt(live,0)})
  const later=makePitch({conditions:weatherAt(live,15)})
  const legacy=makePitch()
  assert.equal('conditions' in legacy,false)
  const calm=makePitch({conditions:{sky:'Clear',cross:0,out:0,wet:0}})
  const standard={time:first.duration,x:0,y:0}
  const swept={time:first.duration,swept:true,impact:{origin,exitVelocity:100,launchAngle:30,sprayAngle:0,
    spinAxis:{x:-1,y:0,z:0},spinRpm:2400,quality:1}}
  for(const swing of [standard,swept]){
    const a=evaluateSwing(first,swing),b=evaluateSwing(later,swing),dry=evaluateSwing(legacy,swing)
    assert.ok(a.distance>dry.distance&&dry.distance>b.distance)
    assert.deepEqual(copy(dry),copy(evaluateSwing(calm,swing)))
    const replay=makePitch(copy(later))
    assert.deepEqual(copy(evaluateSwing(replay,copy(swing))),copy(b))
    assert.deepEqual(replay.conditions,later.conditions)
    assert.notEqual(replay.conditions,later.conditions)
    assert.deepEqual(first.position(first.duration),later.position(later.duration))
  }
  assert.equal(evaluateSwing(first,swept).outcome,'Home run')
  assert.equal(evaluateSwing(later,swept).clearsWall,false)
})

test('opposing crosswinds bend a center-field drive equally toward opposite gaps',()=>{
  const drive=cross=>battedFlight(origin,{exitMph:94,launchAngle:29,sprayAngle:0,quality:1},null,()=>false,6,{cross})
  const left=drive(-10),right=drive(10)
  assert.equal(left.distance,right.distance)
  assert.equal(left.bendFt,-right.bendFt)
  assert.ok(right.bendFt>12)
  assert.equal(drive(0).bendFt,0)
})

test('wet dirt and grass damp the first hop and shorten the roll without changing carry',()=>{
  const contact={exitMph:72,launchAngle:-12,sprayAngle:0,quality:.8}
  const ground=wet=>battedFlight(origin,contact,null,()=>false,6,{wet})
  const dry=ground(0),wet=ground(1)
  assert.equal(dry.flightTime,wet.flightTime)
  assert.ok(wet.roll(.1).y<dry.roll(.1).y)
  assert.ok(wet.roll(12).z<dry.roll(12).z)
  assert.ok(wet.fielding.time>dry.fielding.time)

  const path={flight:()=>({x:0,y:-30,z:210}),flightTime:2}
  const grass=wet=>outfieldPath(path,contact,{vx:0,vy:-24,vz:31,wet})
  assert.deepEqual(grass(0).sample(2),grass(1).sample(2))
  assert.ok(grass(1).sample(2.1).y<grass(0).sample(2.1).y)
  assert.ok(grass(1).sample(20).z<grass(0).sample(20).z)
  assert.ok(grass(1).stopTime<grass(0).stopTime)
})

test('changing practice options cannot alter a resumed league game or add wind to older logs',()=>{
  for(const dynamic of [true,false]){
    const league=new League()
    const storage={setItem(key,value){this.data=JSON.parse(value)},getItem(){return JSON.stringify(this.data)}}
    const settings=dynamic?{...defaults,weather:'Live'}:defaults
    const game=league.start(settings)
    for(let i=0;i<19;i++){
      const p=game.next()
      const swing={...barrel(p,'Simple'),time:p.duration,batMph:79,batter:p.batter}
      const result=evaluateSwing(p,swing)
      game.commit(p,result,swing,game.plan(p,result))
      assert.equal(!!p.conditions,dynamic)
    }
    assert.ok(saveLeague(league,storage))
    if(!dynamic){
      for(const mode of ['league','playoffs']){
        delete storage.data[mode].live
        delete storage.data[mode].sky
        delete storage.data[mode].play
      }
    }
    const nextSettings={...defaults,weather:dynamic?'Clear':'Live'}
    const resumed=loadLeague(nextSettings,storage).start(nextSettings)
    assert.deepEqual(resumed.records.map(r=>r.pitch.conditions),game.records.map(r=>r.pitch.conditions))
    assert.deepEqual(resumed.records.map(r=>r.result.distance),game.records.map(r=>r.result.distance))
    assert.deepEqual(resumed.state,game.state)
    assert.deepEqual(resumed.next().conditions,game.next().conditions)
  }
})

test('daily and arena scores stay independent of the live weather preference',()=>{
  for(const [mode,seed] of [['daily','2026-12-01'],['arena','ABC234']]){
    const inputs=Array.from({length:pitchesPerRound},(_,i)=>253+9*i)
    const play=weather=>new ArcadeRound(mode,seed,{...defaults,weather}).restore(inputs)
    const a=play('Live'),b=play('Clear')
    assert.ok(a.records.every(r=>!r.pitch.conditions))
    assert.deepEqual(a.state,b.state)
    assert.deepEqual(copy(a.records),copy(b.records))
  }
})
