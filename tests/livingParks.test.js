import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flyoverLens } from '../src/flyover.js'
import { outdoorLight } from '../src/parkSky.js'
import { boardInfo, riseAt } from '../src/parkAtmosphere.js'
import { railPoint, warmup } from '../src/parkLife.js'
import { parkModes, venueSettings } from '../src/presentation.js'

test('dugouts and two regulation bullpen lanes lie entirely outside the foul lines',()=>{
  for(const side of [-1,1]){
    for(const pen of [true,false])for(const u of [-49,49])for(const v of [-8,13]){
      const [x,z]=railPoint(side,pen,u,v)
      assert.ok(x*side-z>30)
      assert.ok(Math.hypot(x,z)<320)
    }
    const [x,z]=railPoint(side,true,-30.25,0)
    const [a,b]=railPoint(side,true,30.25,0)
    assert.ok(Math.abs(Math.hypot(x-a,z-b)-60.5)<1e-6)
  }
})

test('spectators closest to a drive stand first and warmups follow each camera clock',()=>{
  assert.equal(riseAt(0,0),0)
  assert.equal(riseAt(.4,0),1)
  assert.equal(riseAt(.4,820),0)
  assert.equal(riseAt(1.5,820),1)
  assert.notDeepEqual(warmup(0,-1),warmup(0,1))
  for(const side of [-1,1]){
    const frames=Array.from({length:417},(_,i)=>warmup(i/100,side))
    assert.ok(frames.some(p=>p.lift>.99&&p.t<-.48))
    assert.ok(frames.some(p=>p.receive>.99&&p.t>.4))
    for(const p of frames)assert.equal(p.lift*p.receive,0)
    assert.deepEqual(warmup(.92,side),frames[92])
  }
})

test('Canyon keeps outdoor light and weather choices and has its own live board',()=>{
  assert.ok(parkModes.includes('Canyon'))
  const options={park:'Canyon',lights:'Sunset',weather:'Mist'}
  assert.equal(venueSettings(options),options)
  const game={count:{balls:1,strikes:2,outs:2}}
  assert.deepEqual(boardInfo(game,options.park),['CANYON PARK','1 – 2','2 OUTS'])
  game.result={contact:true,exitMph:105.2}
  assert.deepEqual(boardInfo(game,options.park),['CANYON PARK','EXIT VELOCITY','105.2 MPH'])
})

test('cloud shadow travels with the cloud away from the sun and both canopies lengthen at dusk',()=>{
  for(const park of ['Classic','Harbor','Canyon']){
    const a=outdoorLight(0,park,false),b=outdoorLight(45,park,false)
    assert.equal(b.shade-a.shade,b.x-a.x)
    assert.ok(b.shade>a.shade&&b.reach>a.reach&&b.veil>a.veil)
    assert.equal(Math.sign(a.shade-a.x),park==='Harbor'?-1:1)
    assert.deepEqual(a,outdoorLight(0,park,false))
  }
})

test('a descending stadium tour holds home and the mound in frame in both orientations',()=>{
  for(const [w,h] of [[1440,900],[896,414],[390,844],[1366,768],[1366,1024],[900,900]]){
    const start=flyoverLens(w,h,0)
    let height=start.origin.y
    for(let i=0;i<=100;i++){
      const camera=flyoverLens(w,h,i/100)
      assert.ok(camera.origin.y<=height)
      height=camera.origin.y
      for(const z of [0,60.5]){
        const p=camera.project(0,z)
        assert.ok(p.x>0&&p.x<w&&p.y>0&&p.y<h&&p.d>0)
      }
      assert.ok(camera.project(0,0).k>camera.project(0,398).k)
      assert.ok(camera.project(0,398,25).y<camera.project(0,398).y)
      assert.ok(camera.project(-60,60).x<camera.project(60,60).x)
    }
    const end=flyoverLens(w,h,1)
    assert.ok(end.scale>start.scale&&height<start.origin.y)
  }
})
