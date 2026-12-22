import test from 'node:test'
import assert from 'node:assert/strict'
import { initJolt } from '../src/jolt.js'
import { batRadius,profile } from '../src/batProfile.js'

function near(actual,expected,tolerance=1e-4){
  assert.ok(Math.abs(actual-expected)<tolerance,`${actual} vs ${expected}`)
}

test('single Jolt instance detects the first crossing even when both endpoints clear the bat',async()=>{
  const [cast,again]=await Promise.all([initJolt(),initJolt()])
  assert.equal(cast,again)
  const hit=cast({x:30,y:0,z:21},{x:30,y:0,z:-21})
  near(hit.fraction,(21-1.45-1.34)/42)
  near(hit.normal.z,1)
  assert.equal(cast({x:30,y:2.8,z:21},{x:30,y:2.8,z:-21}),null)
  const graze=cast({x:30,y:2.78,z:-21},{x:30,y:2.78,z:21})
  near(graze.normal.y,2.78/2.79,.001)
  assert.ok(graze.normal.z<0)
})

test('bat profile narrows toward the handle and redirects impacts on the taper',async()=>{
  const cast=await initJolt()
  for(const [x,r] of profile)near(batRadius(x),r)
  assert.equal(cast({x:5,y:2,z:5},{x:5,y:2,z:-5}),null)
  const handle=cast({x:5,y:0,z:5},{x:5,y:0,z:-5})
  const taper=cast({x:20,y:0,z:5},{x:20,y:0,z:-5})
  assert.ok(handle.fraction>taper.fraction)
  const slope=(1.02-.79)/3
  near(taper.normal.x,-slope/Math.hypot(1,slope),.001)
  near(5-10*taper.fraction,batRadius(20)+1.45*Math.hypot(1,slope))
})

test('a finite barrel deflects off the rounded rim and ends 33 inches from the knob',async()=>{
  const cast=await initJolt()
  const rim=cast({x:34,y:5,z:0},{x:34,y:-5,z:0})
  assert.ok(rim.normal.x>.5&&rim.normal.y>.5)
  assert.equal(cast({x:34.46,y:5,z:0},{x:34.46,y:-5,z:0}),null)
  const tip=cast({x:40,y:0,z:0},{x:30,y:0,z:0})
  near(tip.normal.x,1)
  near(40-10*tip.fraction,33+1.45)
})
