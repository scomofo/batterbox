import { test } from 'node:test'
import assert from 'node:assert/strict'
import { situationBoard, situationRecap } from '../src/situationBoard.js'

const initial={inning:9,away:3,home:3,bases:[false,false,true],balls:0,strikes:1,outs:1,status:'live'}
const name='Bring him home'

test('the live score strip shows the count, outs and occupied bases in first-to-third order',()=>{
  const html=situationBoard({...initial,balls:3,strikes:2,outs:2,bases:[true,true,false]})
  assert.match(html,/Away 3, Home 3\. Bottom of inning 9\./)
  assert.match(html,/3–2 count, 2 outs\. Runners on first and second\./)
  assert.deepEqual(html.match(/class="(occupied|empty)"/g),['class="occupied"','class="occupied"','class="empty"'])
  assert.equal(html.match(/class="lit"/g).length,2)
})

test('the opening recap describes how to win without a verdict or replay',()=>{
  const html=situationRecap({name,state:{...initial,away:4},records:[]})
  assert.match(html,/Runner on third · 1 out\. Score 2 runs to win\./)
  assert.doesNotMatch(html,/Walk-off win|Loss|Still tied|Pitch log|situationReplay/)
})

test('newest pitch replays first using its original index and pre-pitch count',()=>{
  const before={...initial,balls:1}
  const state={...before,bases:[false,false,false],balls:0,strikes:0,home:4,outs:2,status:'won'}
  const records=[
    {pitch:{id:'slider',mph:86},play:{before:initial,after:before,title:'Ball',runs:0}},
    {pitch:{id:'four-seam',mph:95},play:{before,after:state,title:'Sacrifice fly',runs:1,
      detail:'The runner tagged up & beat the throw.'}},
  ]
  const html=situationRecap({name,state,records})
  assert.match(html,/Walk-off win/)
  assert.match(html,/Away 3, Home 4/)
  assert.match(html,/The runner tagged up &amp; beat the throw\./)
  const [,last,first]=html.split('data-action="situationReplay"')
  assert.match(last,/data-index="1".*Sacrifice fly.*1–1 · 4-Seam Fastball · 95 mph.*1 run.*1 out/s)
  assert.match(first,/data-index="0".*Ball.*0–1 · Slider · 86 mph/s)
  assert.equal(records[0].play.title,'Ball')
})

test('a third out distinguishes a tie from a loss, and a live pitch log has no verdict',()=>{
  function recap(status,away){
    const before={...initial,away}
    const state={...before,outs:status==='live'?2:3,status}
    const records=[{pitch:{id:'cutter',mph:92},play:{before,after:state,title:'<Out>',runs:0}}]
    return situationRecap({name,state,records})
  }
  assert.match(recap('tied',3),/Still tied.*2 outs/s)
  assert.match(recap('lost',4),/Loss.*2 outs/s)
  assert.doesNotMatch(recap('live',3),/Walk-off win|Loss|Still tied|<Out>/)
  assert.match(recap('live',3),/Pitch log.*&lt;Out&gt;/s)
})
