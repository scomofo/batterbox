import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { trajectory } from '../src/trajectory.js'
import { playPosition } from '../src/battedFlight.js'
import { fielderAt, runnerAt, throwAt } from '../src/outfield.js'
import { FRONT } from '../src/aero.js'

const pitch = makePitch({seed:.5,contactModel:6})
const swing = (ms,y=0) => ({time:pitch.duration+ms/1000,y})
const snapshot = obj => JSON.parse(JSON.stringify(obj))

// Check the actual SVG samples. Both paths must meet at the glove, and
// the ball must wait through each transfer before the next throw starts.
function motion(chart) {
  return [...chart.matchAll(/<animateTransform [^>]+>/g)].map(([tag]) => {
    const values = tag.match(/values="([^"]+)"/)[1].split(';').map(p=>p.split(' ').map(Number))
    const times = tag.match(/keyTimes="([^"]+)"/)?.[1].split(';').map(Number)
    const duration = Number(tag.match(/dur="([^"]+)s"/)[1])
    if (times) {
      assert.equal(times.length,values.length)
      assert.equal(times[0],0)
      assert.equal(times.at(-1),1)
      assert.ok(times.slice(1).every((t,i)=>t>times[i]))
    }
    return {values,times,duration}
  })
}

test('review tracks a catch, a wall relay and a direct throw on the play clock',()=>{
  for (const [ms,y,legs] of [[1,0,0],[8,0,2],[-8,1,1]]) {
    const cut = swing(ms,y)
    const result = evaluateSwing(pitch,cut)
    const {fielding:play,outfield:{throws,reboundTime}} = result
    assert.equal(throws.length,legs)
    const chart = trajectory(pitch,result)
    assert.doesNotMatch(chart,/NaN|Infinity|undefined/)
    const [,ball,route,runner] = motion(chart)
    const end = throws.at(-1)?.arrival ?? play.time
    const {x,z} = result.outfield.start
    const scale = Math.hypot(...route.values[0])/Math.hypot(x,z)
    const close = ([a,b],{x,z}) => assert.ok(Math.hypot(a-x*scale,b+z*scale)<.2)
    assert.ok(Math.abs(ball.duration/end-route.duration/play.time)<1e-8)
    route.times.forEach((u,i)=>close(route.values[i],fielderAt(result,u*play.time)))
    if(legs) {
      const {endTime} = result.outfield
      assert.ok(Math.abs(ball.duration/end-runner.duration/endTime)<1e-8)
      runner.values.forEach((point,i)=>close(point,runnerAt(result,endTime*i/(runner.values.length-1))))
    } else assert.equal(runner,undefined)
    ball.times.forEach((u,i)=>{
      const t = u*end
      const p = playPosition(result,t)
      close(ball.values[i],throwAt(result,t) ?? {x:p.x/12,z:p.z+FRONT})
    })
    const events = [play.time,...throws.flatMap(leg=>[leg.release,leg.arrival])]
    if(ms===8) {
      assert.ok(reboundTime>0)
      events.push(reboundTime)
      assert.match(chart,/Cutoff/)
    }
    for(const t of events) assert.ok(ball.times.includes(t/end))
    for(const t of [play.time,...throws.map(leg=>leg.arrival)]) assert.ok(chart.includes(t.toFixed(2)+' s'))
    const saved = makePitch(snapshot(pitch))
    const replay = trajectory(saved,evaluateSwing(saved,snapshot(cut)))
    assert.deepEqual(motion(replay),motion(chart))
  }
})

test('reduced motion leaves the field diagram and relay timing visible',t=>{
  const original = globalThis.matchMedia
  t.after(()=>{if(original)globalThis.matchMedia=original;else delete globalThis.matchMedia})
  globalThis.matchMedia = () => ({matches:true})
  const result = evaluateSwing(pitch,swing(8))
  const chart = trajectory(pitch,result)
  assert.doesNotMatch(chart,/animateTransform/)
  assert.match(chart,/Off the wall/)
  assert.match(chart,/Cutoff/)
  assert.match(chart,/Pickup at/)
  assert.ok(chart.includes(result.outfield.throws.at(-1).arrival.toFixed(2)+' s'))
})
