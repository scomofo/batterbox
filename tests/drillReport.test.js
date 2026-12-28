import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drillReport } from '../src/drillReport.js'

function swing(ms,x=0,y=0,outcome='Single') {
  return {
    pitch:{duration:.42,display:{speed:1},target:{x:0,y:0}},
    swing:{time:.42+ms/1000,x,y,triggerMs:300+ms},
    result:{swung:true,contact:outcome!=='Swing and miss',outcome},
  }
}

test('the report includes five attempts, including fouls, and compares the first error with the next four',()=>{
  const html=drillReport([swing(-103,3,2.5,'Swing and miss'),swing(62,.5,0,'Foul ball'),
    swing(24,-.5,-1,'Groundout'),swing(-14),swing(0)])
  assert.equal(html.match(/scope="row"/g).length,5)
  assert.match(html,/80% .*4 of 5/)
  assert.match(html,/Median timing error<b>24 ms/)
  assert.match(html,/swings 2–5 was <b>19 ms/)
  assert.match(html,/84 ms closer/)
  assert.match(html,/Miss.*103 ms early/s)
  assert.match(html,/Foul ball.*62 ms late/s)
  assert.match(html,/On time/)
  assert.match(html,/Centered/)
  assert.match(html,/3″ right<br>2.5″ high/)
  assert.match(html,/0.5″ left<br>1″ low/)
  assert.match(html,/cx="10.50" cy="-8.75"/)
})

test('a tie and a larger median error have distinct explanations',()=>{
  const four=[swing(-9),swing(11),swing(21),swing(-12)]
  assert.match(drillReport([swing(0),...four]),/11.5 ms farther/)
  assert.match(drillReport([swing(0),...Array.from({length:4},()=>swing(0))]),/matching swing 1/)
})

test('the report skips takes, handles missing saved data and escapes outcome text',()=>{
  assert.equal(drillReport([{swing:null,result:{swung:false}}]),'')
  const missing=swing(0,null,null,'<Unexpected>')
  missing.swing={time:-.2}
  const html=drillReport([missing,swing(0),swing(-800),swing(-10),swing(4)])
  assert.match(html,/Timing for swing 1 is unavailable/)
  assert.match(html,/&lt;Unexpected&gt;/)
  assert.doesNotMatch(html,/NaN|undefined|Infinity|<Unexpected>/)
})
