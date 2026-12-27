import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateSwing, makePitch } from '../src/physics.js'
import { caught, fieldPan, flightClock, flightEnd, flightPoint, playDistance } from '../src/flight.js'
import { trajectory } from '../src/trajectory.js'

const w=1280, h=720
const view={w,h,center:{x:w/2,y:h*.653},scale:h*.0103}
const pitch=makePitch()

test('the ball leaves the barrel at the measured exit velocity in live play and replay',()=>{
  const plate={...view,behind:true,center:{x:w/2,y:h*.622}}
  const hard=evaluateSwing(pitch,{time:pitch.duration,batMph:74})
  const soft=evaluateSwing(pitch,{time:pitch.duration,batMph:45})
  const fly=evaluateSwing(pitch,{time:pitch.duration+.036,y:1})
  const chop=evaluateSwing(pitch,{time:pitch.duration,y:3})
  for(const r of [hard,soft,fly,chop]){
    const start=flightPoint(plate,pitch,r,0)
    for(const replay of [true,false])for(const dt of [1/120,1/60]){
      const {time}=flightClock(r,dt,replay)
      const next=flightPoint(plate,pitch,r,time)
      // Allow for drag and gravity within the first display frame.
      const mph=Math.hypot(next.d,next.high-start.high)/dt*3600/5280
      assert.ok(Math.abs(mph-r.exitMph)<1,`Expected ${r.exitMph} mph, saw ${mph}`)
    }
  }
  // The flight can be correct in feet but visually crawl under a flat lens.
  const start=flightPoint(plate,pitch,hard,0)
  const fast=flightPoint(plate,pitch,hard,.05),slow=flightPoint(plate,pitch,soft,.05)
  assert.ok(start.y-fast.y>4*start.r,'The hard liner should clear two ball widths in 50 ms')
  assert.ok(fast.y<slow.y && fast.r<slow.r && fast.r<.7*start.r)
})

test('long live flights ease into compressed time while replays and short hits keep their pace',()=>{
  const fly=evaluateSwing(pitch,{time:pitch.duration+.036,y:1})
  const end=flightEnd(fly)
  const live=t=>flightClock(fly,t,false).time
  assert.ok(end>4)
  for(const t of [0,.04,.12])assert.equal(live(t),t)
  // Compare playback rates on each side of both ends of the speed ramp.
  const dt=.001
  for(const join of [.12,.36]){
    const before=(live(join)-live(join-dt))/dt
    const after=(live(join+dt)-live(join))/dt
    assert.ok(Math.abs(after-before)<.01)
  }
  assert.ok(live(1)>1 && live(2.549)<end)
  assert.deepEqual(flightClock(fly,2.551,false),{time:end,finished:true})
  const short=evaluateSwing(pitch,{time:pitch.duration+.05,y:4})
  assert.ok(flightEnd(short)<2.55)
  for(const [r,replay] of [[fly,true],[short,false],[short,true]]){
    const duration=flightEnd(r)
    assert.deepEqual(flightClock(r,duration/2,replay),{time:duration/2,finished:false})
    assert.deepEqual(flightClock(r,duration,replay),{time:duration,finished:true})
  }
})

test('a chopper meets the dirt continuously, skips and rolls without changing recorded carry',()=>{
  for(const batter of ['R','L']){
    const r=evaluateSwing(pitch,{time:pitch.duration+.025,y:4,batter})
    assert.equal(r.outcome,'Groundout')
    const end=flightEnd(r)
    const point=t=>flightPoint(view,pitch,r,end+t)
    const bounce=point(0),skip=point(.1),roll=point(.46)
    assert.equal(playDistance(r),Math.round(bounce.d))
    assert.ok(Math.abs(bounce.y+bounce.r-bounce.ground)<1e-6)
    for(const p of [point(-1e-6),point(1e-6)]){
      assert.ok(Math.hypot(p.x-bounce.x,p.y-bounce.y)<.01,'Position jumped at first bounce')
    }
    assert.ok(skip.y+skip.r<skip.ground && Math.abs(roll.y+roll.r-roll.ground)<1e-6)
    const side=batter==='R'?1:-1
    assert.ok(side*(skip.x-bounce.x)>0 && side*(roll.x-skip.x)>0)
    assert.ok(bounce.d<skip.d && skip.d<roll.d && roll.r<skip.r)
    assert.ok(point(1).d>roll.d)
    assert.deepEqual(point(r.rollTime+.5),point(r.rollTime))
    assert.ok(Math.abs(point(r.rollTime).d-r.fielding.distance)<1e-6)
    assert.deepEqual(flightClock(r,end+.1,false),{time:end,finished:true})
  }
})

test('phone camera tracks the arc, stays within the stadium crop and returns to the plate',()=>{
  const w=390,h=844
  const narrow={w,h,center:{x:w/2,y:h*.545},scale:w*.018}
  for(const batter of ['R','L']){
    const result=evaluateSwing(pitch,{time:pitch.duration+.04,batter})
    const game={pitch,result,flightTime:0}
    const direction=batter==='R'?1:-1
    let previous=0
    for(let i=0;i<=100;i++){
      game.flightTime=result.flightTime*i/100
      const p=flightPoint(narrow,pitch,result,game.flightTime)
      const pan=fieldPan(narrow,game)
      assert.ok(direction*pan>=previous && Math.abs(pan)<=(h*1.58-w)/2)
      assert.ok(p.x>p.r && p.x<w-p.r)
      assert.ok(p.y>h*.145 && p.y<=narrow.center.y)
      previous=direction*pan
    }
    assert.ok(previous>0)
    game.resetAt=1
    game.t=1.21
    assert.ok(Math.abs(fieldPan(narrow,game)*direction-previous/2)<1e-5)
    game.t=1.5
    assert.equal(fieldPan(narrow,game),0)
  }
})

// Sample the same clock the game uses, including the accelerated live view.
function frames(result,replay) {
  const points=[]
  for(let i=0;i<=Math.ceil(result.flightTime*60);i++){
    const {time,finished}=flightClock(result,i/60,replay)
    points.push(flightPoint(view,pitch,result,time))
    if(finished)return points
  }
  assert.fail('Flyout clock never reached the end of the play')
}

function checkArc(points,halfway,direction,replay) {
  let previous, maxTurn=0
  for(let i=1;i<points.length;i++){
    const dx=direction*(points[i].x-points[i-1].x)
    const dy=points[i].y-points[i-1].y
    assert.ok(dx>=0,`Ball reversed sideways at frame ${i}`)
    const tangent=Math.atan2(dy,dx)
    if(previous!==undefined)maxTurn=Math.max(maxTurn,Math.abs(tangent-previous)*180/Math.PI)
    previous=tangent
  }
  assert.ok(maxTurn<(replay?8:12),`Sharpest turn was ${maxTurn.toFixed(1)}° per frame`)

  const end=points.at(-1)
  const peakY=Math.min(...points.map(p=>p.y))
  assert.ok(peakY>0 && peakY<Math.min(points[0].y,end.y)-h*.08,'Expected a visible rise and descent')
  const total=direction*(end.x-points[0].x)
  const remaining=direction*(end.x-halfway.x)
  assert.ok(total>0 && remaining>=total*.2,
    `Only ${(100*remaining/total).toFixed(1)}% of lateral travel remained halfway through flight`)
}

// Identical late swings on a middle fastball send opposite-field flyouts
// to RF for a righty and LF for a lefty. The physical peaks are 76–102 ft.
for(const [lateMs,y] of [[30,.5],[36,1],[42,1.5]]){
  for(const replay of [true,false]){
    test(`Mirrored RF and LF flyouts follow smooth arcs at 60 Hz (${lateMs} ms late, ${replay?'replay':'live'})`,()=>{
      const [right,left]=['R','L'].map(batter=>{
        const result=evaluateSwing(pitch,{time:pitch.duration+lateMs/1000,x:0,y,attack:8,batter})
        assert.equal(result.outcome,'Flyout')
        const direction=batter==='R'?1:-1
        const spray=direction*result.sprayAngle
        assert.ok(spray>=20 && spray<=33)
        const points=frames(result,replay)
        const halfway=flightPoint(view,pitch,result,flightEnd(result)/2)
        checkArc(points,halfway,direction,replay)
        return points
      })
      assert.equal(right.length,left.length)
      for(let i=0;i<right.length;i++){
        assert.ok(Math.abs(right[i].x+left[i].x-w)<1e-6,`Asymmetric X at frame ${i}`)
        assert.ok(Math.abs(right[i].y-left[i].y)<1e-6,`Asymmetric Y at frame ${i}`)
      }
    })
  }
}

test('a pop drifting foul crosses the painted line smoothly and stays in frame',()=>{
  for(const batter of ['R','L']){
    const result=evaluateSwing(pitch,{time:pitch.duration+.059,batter})
    assert.ok(!result.fair&&Math.abs(result.sprayAngle)<45)
    const halfway=flightPoint(view,pitch,result,flightEnd(result)/2)
    const margin=p=>p.ground-405.5-.596*Math.min(p.x,w-p.x)
    for(const replay of [true,false]){
      const points=frames(result,replay)
      checkArc(points,halfway,batter==='R'?1:-1,replay)
      assert.ok(points.every(p=>p.x>p.r&&p.x<w-p.r))
      assert.ok(margin(halfway)<0&&margin(points.at(-1))>0)
    }
  }
})

test('glove catches end on the descent in live play, replay and the chart, preserving projected carry',()=>{
  for(const [ms,outcome,height] of [[1,'Lineout',4],[36,'Flyout',5.5],[58,'Popout',5.5]]){
    const result=evaluateSwing(pitch,{time:pitch.duration+ms/1000})
    assert.equal(result.outcome,outcome)
    assert.ok(caught(result))
    const end=flightEnd(result)
    const glove=flightPoint(view,pitch,result,end)
    assert.ok(end>result.flightTime/2 && end<result.flightTime)
    assert.ok(Math.abs(glove.high-height)<.001)
    assert.ok(glove.high<flightPoint(view,pitch,result,end-.01).high)
    assert.ok(glove.y+glove.r<glove.ground)
    assert.deepEqual(flightPoint(view,pitch,result,result.flightTime),glove)
    for(const replay of [true,false])assert.deepEqual(frames(result,replay).at(-1),glove)

    const projected=result.flight(result.flightTime)
    assert.ok(Math.abs(projected.y+30)<.001)
    assert.equal(playDistance(result),result.distance)
    assert.ok(glove.d<result.distance)
    const chart=trajectory(pitch,result)
    assert.ok(chart.includes(`Caught at ${Math.round(glove.d*10)/10} ft`))
    assert.ok(chart.includes(`Projected carry ${result.distance} ft`))
    if(outcome==='Popout'){
      // The 58 ms popup is just fair. Its shadow is inside the chalk.
      assert.ok(result.fieldAngle>44&&result.fieldAngle<45)
      assert.ok(glove.ground<405.5+.596*(w-glove.x))
    }
  }
})

test('uncaught hits and foul balls retain the full flight or wall impact',()=>{
  for(const [ms,y] of [[0,-1],[8,0],[75,0]]){
    const result=evaluateSwing(pitch,{time:pitch.duration+ms/1000,y})
    assert.ok(result.contact && !caught(result))
    assert.equal(flightEnd(result),result.clearsWall?result.flightTime:result.wallTime??result.flightTime)
    assert.ok(!trajectory(pitch,result).includes('Caught at'))
  }
})
