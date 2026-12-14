import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateSwing, makePitch } from '../src/physics.js'
import { caught, fieldPan, flightClock, flightEnd, flightPoint, playDistance } from '../src/flight.js'
import { trajectory } from '../src/trajectory.js'

const w=1280, h=720
const view={w,h,center:{x:w/2,y:h*.653},scale:h*.0103}
const pitch=makePitch()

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

test('glove catches end on the descent in live play, replay and the chart, preserving projected carry',()=>{
  for(const [ms,outcome,height] of [[1,'Lineout',4],[36,'Flyout',5.5],[60,'Popout',5.5]]){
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
    if(result.sprayAngle===45){
      const chalk=(.987-glove.ground/h)*w*.566/.482
      assert.ok(Math.abs(glove.x-view.center.x-chalk)<.0001)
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
