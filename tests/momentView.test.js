import { test } from 'node:test'
import assert from 'node:assert/strict'
import { momentComparison, momentIntro, momentLink } from '../src/momentView.js'

test('Game 7 has one entry point and a spoiler-free introduction',()=>{
  const link=momentLink(), intro=momentIntro()
  assert.match(link,/<button [^>]*data-action="moments"/)
  assert.match(link,/Major Moments.*2025 World Series · Game 7/s)
  assert.doesNotMatch(intro,/<button/)
  assert.doesNotMatch(link+intro,/cutter|splitter|curveball|91\.5|5–4|groundout|strikeout|flyout/i)
  const text=intro.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')
  assert.match(text,/2025 World Series Game 7 Series tied 3–3/)
  assert.match(text,/Los Angeles 4 Bottom 10th 4 Toronto/)
  assert.match(text,/Rogers Centre · Toronto · November 1, 2025/)
  assert.match(text,/One run wins the Series.*Bases empty, nobody out, 0–0 count/)
  assert.match(text,/recorded in Game 7.*simulated pitches for the rest of the inning/)
})

test('the 2025 outcome stays hidden until the attempt is over',()=>{
  assert.equal(momentComparison({done:false}),'')
})

test('postgame compares the original ending with a Toronto walk-off and counts both pitch sources',()=>{
  const records=['recorded','recorded','simulated'].map(source=>({pitch:{source}}))
  const html=momentComparison({done:true,state:{status:'won',home:7,away:4},records})
  assert.match(html,/What happened in 2025.*LA won 5–4 in 11.*Groundout, strikeout, flyout/s)
  assert.match(html,/Your result.*Toronto won 7–4.*2 recorded · 1 simulated/s)
  assert.doesNotMatch(html,/<button/)
})

test('matching the original inning leaves the game tied after ten',()=>{
  const records=Array.from({length:13},()=>({pitch:{source:'recorded'}}))
  const html=momentComparison({done:true,state:{status:'tied',home:4,away:4},records})
  assert.match(html,/Your result.*Tied 4–4.*11th.*13 recorded · 0 simulated/s)
  assert.doesNotMatch(html,/Toronto won/)
})
