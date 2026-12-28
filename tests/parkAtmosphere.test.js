import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardInfo } from '../src/parkAtmosphere.js'
import { randomStream } from '../src/harbor.js'

test('the live boards never announce the next pitch or its speed',()=>{
  const game={count:{balls:2,strikes:1,outs:1},pitch:{name:'Slider',mph:86}}
  assert.deepEqual(boardInfo(game,'Harbor'),['HARBOR PARK','2 – 1','1 OUT'])
  assert.deepEqual(boardInfo(game,'Toronto'),['TORONTO','2 – 1','1 OUT'])
  assert.deepEqual(boardInfo({...game,replay:true},'Classic'),['REPLAY','2 – 1','1 OUT'])
})

test('the board shows a contact reading before it reveals a result',()=>{
  const game={result:{contact:true,exitMph:104.8,outcome:'Home run'}}
  assert.deepEqual(boardInfo(game,'Classic'),['BATTERBOX','EXIT VELOCITY','104.8 MPH'])
  game.resolved=true
  assert.deepEqual(boardInfo(game,'Classic'),['BATTERBOX','HOME RUN','104.8 MPH'])
})

test('a situation overrides the practice count and a walk-off changes the board',()=>{
  const game={count:{balls:1,strikes:2,outs:2},
    scoreState:{home:4,away:4,balls:0,strikes:1,outs:0,moment:'game7',status:'live'}}
  assert.deepEqual(boardInfo(game,'Toronto'),['GAME 7   /   TORONTO','LAD 4–4 TOR','0–1   •   0 OUTS'])
  game.scoreState.home=5
  game.scoreState.status='won'
  assert.deepEqual(boardInfo(game,'Toronto'),['GAME 7   /   TORONTO','SERIES WON','5 – 4'])
})

test('park art uses its own repeatable random stream independent of practice',()=>{
  const a=randomStream(71),b=randomStream(71)
  for(let i=0;i<50;i++)assert.equal(a(),b())
})
