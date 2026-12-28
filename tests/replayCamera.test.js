import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { defaults } from '../src/practice.js'
import { replayLens, fieldPlay } from '../src/replayCamera.js'
import { fieldCut } from '../src/telecast.js'
import { fielderAt, throwAt } from '../src/outfield.js'
import { bags } from '../src/runnerInset.js'
import { replayCameras, insetLayout, venueSettings } from '../src/presentation.js'
import { HittingDrill } from '../src/hittingDrill.js'
import { MajorMoment, loadMoment, saveMoment } from '../src/majorMoment.js'

const pitch=makePitch({seed:.3})
const hit=ms=>evaluateSwing(pitch,{time:pitch.duration+ms/1000})
const frame=(result,s,replayCamera='Broadcast')=>({
  settings:{...defaults,replayCamera},replay:true,live:true,
  pitch,result,t:pitch.duration+s,flightTime:s,runTime:s,
})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)

test('a broadcast cut never changes live play, impact, fouls or the accessibility view',()=>{
  const game=frame(hit(8),.7)
  assert.equal(fieldCut(game),true)
  for(const changes of [{replay:false},{live:false},{resolved:true},{reducedMotion:true},
    {t:pitch.duration+.1},{result:{contact:true,fair:false}},{settings:{replayCamera:'Original'}}]){
    assert.ok(!fieldCut({...game,...changes}))
  }
})

test('the camera follows the actual pickup, relay and runner at both bags',()=>{
  const r=hit(8)
  assert.equal(r.outfield.throws.length,2)
  for(const leg of r.outfield.throws){
    for(const t of [leg.release,(leg.release+leg.arrival)/2,leg.arrival]){
      const {defenders,runners,ball}=fieldPlay(frame(r,t))
      const actual=throwAt(r,t)
      near(ball.x,actual.x)
      near(ball.z,actual.z)
      const f=fielderAt(r,t)
      const player=defenders.find(p=>p.position===r.fielding.position)
      near(f.x,player.x)
      near(f.z,player.z)
      if(t>7.65)assertAt(runners[0],bags[2])
    }
  }
  function assertAt(point,bag){
    near(point.x,bag.x)
    near(point.z,bag.z)
  }
  assertAt(fieldPlay(frame(r,4.25)).runners[0],bags[1])
})

test('first and third base keep the ball in view throughout a drive or relay',()=>{
  for(const ms of [-30,-10,8,8.12,30]){
    const result=hit(ms)
    if(!result.fair)continue
    for(const replayCamera of replayCameras.slice(0,3)){
      const end=result.outfield?.endTime??result.flightTime
      for(let s=.37;s<=end;s+=.13){
        const game=frame(result,s,replayCamera)
        const play=fieldPlay(game)
        const {x,y,z}=play.ball
        for(const [w,h] of [[1366,768],[390,844],[844,390]]){
          const lens=replayLens(w,h,game,play)
          const p=lens.project(x,z,y)
          assert.ok(p.d>0&&p.x>w*.12&&p.x<w*.88&&p.y>h*.14&&p.y<h*.69)
          if(replayCamera!=='Broadcast')assert.equal(lens.angle,replayCamera)
        }
      }
    }
  }
})

test('camera overlay stays inside the screen and clear of the center on phones',()=>{
  for(const [w,h] of [[320,568],[568,320],[1024,760],[390,844],[800,800],[1800,1160]]){
    const {left,top,k}=insetLayout({w,h,telecast:true},'R')
    assert.ok(left>=0&&top>h*.53&&left+448*k<=w&&top+176*k<=h)
  }
})

test('Toronto selects indoor conditions without losing the outdoor settings',()=>{
  const outdoors={...defaults,weather:'Rain',park:'Harbor'}
  const indoors=venueSettings(outdoors,true)
  assert.deepEqual(indoors,{...outdoors,park:'Toronto',lights:'Floodlights',weather:'Clear'})
  assert.equal(outdoors.weather,'Rain')
  assert.equal(outdoors.lights,'Sunset')
  assert.equal(venueSettings(outdoors),outdoors)
})

test('old swings use Balanced and a saved Game 7 pitch keeps its original stance',()=>{
  const s=new MajorMoment({...defaults,stance:'High hands'})
  const p=s.next()
  p.stance=s.settings.stance
  const r=evaluateSwing(p,null)
  const first=s.commit(p,r,null,s.plan(p,r))
  const storage={setItem(key,data){this.data=data},getItem(){return this.data}}
  assert.ok(saveMoment(s,storage))
  assert.equal(loadMoment(defaults,storage).records[0].pitch.stance,'High hands')
  assert.equal(new HittingDrill(first,defaults).settings.stance,'High hands')
  assert.equal(new HittingDrill({pitch},{...defaults,stance:'Open'}).settings.stance,'Balanced')
})
