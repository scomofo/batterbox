import test from 'node:test'
import assert from 'node:assert/strict'
import { approach, departure } from '../src/broadcast.js'
import { calls, stadiumCall, crowdLevel, roar } from '../src/stadiumMix.js'
import { defaults } from '../src/practice.js'
import { playerSettings,playerDefaults } from '../src/playerStyle.js'
import { HittingDrill } from '../src/hittingDrill.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)

test('highlight eases to one eighth speed exactly through the collision and returns to real time',()=>{
  for(const impact of [.257,.38,.44,.61]){
    const end=2*impact+.69
    near(approach(end,impact).time,impact)
    near(approach(end,impact).rate,.125)
    near(approach(end-.08,impact).time,impact-.01)
    near(approach(.12,impact).time,.06)
    for(let ms=0;ms<end*1000;ms++){
      const real=ms/1000
      const dt=approach(real+.001,impact).time-approach(real,impact).time
      assert.ok(dt>0&&dt<=.00050001)
    }
  }
  near(departure(.08),.01)
  near(departure(.4),.05)
  near(departure(.72),.23)
  near(departure(2.72),2.23)
})

test('the current score determines crowd pressure and the terminal call beats the hit',()=>{
  const single={hit:true,fair:true,bases:1}
  const homeRun={...single,clearsWall:true,bases:4}
  const win={after:{status:'won'},runs:1}
  assert.equal(stadiumCall(single),'single')
  assert.equal(stadiumCall(single,{title:'Force out',after:{status:'live'}}),undefined)
  assert.equal(stadiumCall(homeRun),'homer')
  assert.equal(stadiumCall(homeRun,win),'win')
  assert.equal(stadiumCall({fair:false,contact:true}),undefined)
  assert.equal(roar({fair:false}),undefined)
  assert.ok(roar(homeRun,win).level>roar(homeRun).level)
  assert.ok(crowdLevel({moment:'game7',strikes:2,bases:[true,true,true]})>crowdLevel({}))
  let end=0
  for(const [start,duration] of Object.values(calls)){
    assert.ok(start>=end&&duration>0)
    end=start+duration
  }
  assert.ok(end<=23.75)
})

test('drills restore the original gear and ignore invalid saved style inputs',()=>{
  const pitch={jerseyNumber:'8',build:'Lean',gear:'Forest',batFinish:'Cherry',skinTone:'Honey',routine:'Still'}
  const replay=new HittingDrill({pitch},defaults)
  assert.deepEqual(playerSettings(replay.settings),pitch)
  assert.deepEqual(playerSettings({jerseyNumber:'-2',gear:'old',build:0}),playerDefaults)
  assert.deepEqual(playerSettings(new HittingDrill({pitch:{}},{...defaults,...pitch}).settings),playerDefaults)
})
