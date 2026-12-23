import { test } from 'node:test'
import assert from 'node:assert/strict'
import { delivery } from '../src/delivery.js'
import { MAJORS } from '../src/roster.js'

// These times are relative to release, on the delivery clock. Test the
// order and spacing of landmarks visible in the recordings. The clips
// aren't calibrated for exact distances. X precedes left-hand mirroring.
const pose=(motion,time)=>delivery(time,MAJORS.find(p=>p.motion===motion))

test('Ryan tucks the heel high and the throwing hand comes back up before the wide kick drops',()=>{
  const tuck=pose('ryan',-.735),sweep=pose('ryan',.39)
  assert.ok(tuck.leadAnkle.y>tuck.hip.y+2&&tuck.leadToe.y>.15)
  assert.ok(sweep.leadAnkle.x-sweep.driveAnkle.x>30&&sweep.driveToe.x<-.7)
  const low=pose('ryan',.27),rise=pose('ryan',.43)
  assert.ok(rise.wrist.y>low.wrist.y+8&&rise.driveAnkle.y>rise.hip.y-2)
})

test('Maddux separates across the stride line and lands the short fielding hop on both feet',()=>{
  const reach=pose('maddux',-.4),settle=pose('maddux',.615)
  assert.ok(reach.leadAnkle.x<reach.driveAnkle.x-21)
  assert.ok(reach.glove.x<reach.driveAnkle.x-10&&reach.ball.x>reach.driveAnkle.x+3)
  for(const leg of ['leadAnkle','driveAnkle']){
    assert.ok(pose('maddux',.535)[leg].y>settle[leg].y+3)
    assert.deepEqual(settle[leg],pose('maddux',.69)[leg])
  }
})

test('Skenes lifts the glove then rebounds past the knee as the rear heel swings out',()=>{
  const reach=pose('skenes',-.2),high=pose('skenes',.21),wide=pose('skenes',.305)
  assert.ok(reach.glove.y>reach.chest.y+3&&reach.leadAnkle.x<reach.driveAnkle.x-13)
  assert.ok(wide.driveAnkle.y<high.driveAnkle.y-4&&wide.driveAnkle.x<high.driveAnkle.x-4)
  assert.ok(high.wrist.y>=high.leadKnee.y&&wide.wrist.y>wide.hip.y)
  const rebound=pose('skenes',.49)
  assert.ok(rebound.wrist.y>rebound.head.y&&Math.abs(rebound.wrist.x-rebound.head.x)<6)
})

test('Kikuchi pauses in the dip, then extends the trailing toe in line with the shin',()=>{
  const dip=pose('kikuchi',-.95),lift=pose('kikuchi',-.5),sweep=pose('kikuchi',.29)
  assert.ok(Math.abs(dip.leadAnkle.y-pose('kikuchi',-.81).leadAnkle.y)<.5)
  assert.ok(lift.leadAnkle.y>dip.leadAnkle.y+9&&lift.leadToe.y>dip.leadToe.y+.4)
  assert.ok(sweep.driveAnkle.y<sweep.hip.y-5&&sweep.driveToe.x<-.7)
  assert.ok(Math.abs(sweep.wrist.x-sweep.leadAnkle.x)<8&&sweep.wrist.y>sweep.hip.y+8)
})
