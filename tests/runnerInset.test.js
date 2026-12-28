import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { base, runnerTime } from '../src/infield.js'
import { scorePlay } from '../src/situationScore.js'
import { runnerInset } from '../src/runnerInset.js'

const pitch=makePitch({seed:.42})
const before={home:3,away:4,inning:9,outs:1,balls:0,strikes:0,bases:[false,false,true],status:'live'}
const swing=ms=>evaluateSwing(pitch,{time:pitch.duration+ms/1000})
const desktop={w:1280,h:720}

// Capture the diagram's local feet-to-pixel projection and calls at a
// particular instant, without requiring WebGL or a running animation.
function draw(result,play,seconds,view=desktop,batter='R'){
  const labels=[],dots=[],origins=[]
  let depth=0,scale
  const c={
    save(){depth++},restore(){depth--},translate(x,y){origins.push([x,y])},scale(k){scale=k},
    beginPath(){},closePath(){},roundRect(){},clip(){},fill(){},stroke(){},fillRect(){},
    moveTo(){},lineTo(x,y){assert.ok(Number.isFinite(x+y))},
    fillText(text){labels.push(text)},
    arc(x,y,r){dots.push({x,y,r})},
  }
  runnerInset(c,view,{result,settings:{batter}},play,seconds)
  assert.equal(depth,0)
  const at=(r,x,y)=>dots.some(p=>p.r===r&&Math.hypot(p.x-x,p.y-y)<1e-6)
  return {labels,at,origin:origins[0],scale}
}

test('a double play traces both throws and erases a crossing only on the third out',()=>{
  const r=swing(-25)
  const play=scorePlay({...before,bases:[true,false,true]},pitch,r)
  const [second,first]=play.throws
  const t=(second.release+second.arrival)/2
  const during=draw(r,play,t)
  assert.equal(during.labels[0],'THROW TO SECOND')
  assert.ok(during.at(3.8,.73*second.from.x/2,-.73*(second.from.z/2+base)))
  // The forced runner still runs a 3.25 s leg while the defense beats him.
  assert.ok(during.at(6.7,.73*base*(1-t/3.25),-.73*base*(1+t/3.25)))
  assert.ok(during.at(6.7,.73*base*t/runnerTime,-.73*base*t/runnerTime))
  assert.doesNotMatch(during.labels.join(' '),/Force|Out at|DOUBLE PLAY|No run/)
  const across=draw(r,play,play.moves.find(m=>m.from===3).end)
  assert.equal(across.labels[0],'THROW TO FIRST')
  assert.ok(across.labels.includes('Crossed home'))
  assert.ok(across.at(8,0,-.73*base*2))
  assert.ok(!across.at(8,.73*base,-.73*base))
  const last=draw(r,play,first.arrival)
  assert.equal(last.labels[0],'DOUBLE PLAY')
  assert.ok(last.labels.includes('No run · force'))
  assert.ok(last.at(8,.73*base,-.73*base))
  assert.deepEqual(draw(r,play,30).labels,last.labels)
  assert.deepEqual(draw(r,play,t).labels,during.labels)
})

test('a tag-up starts at the catch, a tag is later than the throw, and held runners stay put',()=>{
  const r=swing(43),play=scorePlay(before,pitch,r)
  const [cut,home]=play.throws
  const waiting=draw(r,play,r.catchTime-.01)
  assert.ok(waiting.at(6.7,-.73*base,-.73*base))
  assert.ok(waiting.labels.includes('On third'))
  assert.ok(!waiting.labels.includes('Caught in air'))
  const relay=draw(r,play,cut.release+.3)
  assert.equal(relay.labels[0],'RELAY')
  assert.ok(relay.labels.includes('Caught in air'))
  assert.ok(!relay.at(6.7,-.73*base,-.73*base))
  assert.equal(draw(r,play,cut.arrival).labels[0],'CUTOFF')
  assert.equal(draw(r,play,home.release).labels[0],'THROW HOME')
  const received=draw(r,play,home.arrival)
  assert.equal(received.labels[0],'BALL AT HOME')
  assert.ok(!received.at(8,0,0))
  assert.ok(draw(r,play,play.endTime).at(8,0,0))
  const short=swing(-15),held=scorePlay(before,pitch,short)
  const end=draw(short,held,held.endTime)
  assert.ok(end.at(6.7,-.73*base,-.73*base))
  assert.ok(end.labels.includes('Held at third'))
})

test('on an extra-base hit the batter rounds first before reaching second',()=>{
  const r=swing(8),play=scorePlay(before,pitch,r)
  assert.ok(draw(r,play,runnerTime).at(6.7,.73*base,-.73*base))
  const end=draw(r,play,play.endTime)
  assert.ok(end.at(6.7,0,-.73*base*2))
  assert.ok(end.labels.includes('Safe at second'))
  assert.ok(end.labels.includes('Run from third'))
})

test('a grand slam clears the fence before the call and uses each batter split',()=>{
  const r=swing(11)
  const play=scorePlay({...before,bases:[true,true,true]},pitch,r)
  assert.equal(draw(r,play,r.wallTime-.01).labels[0],'BALL IN PLAY')
  assert.equal(draw(r,play,r.wallTime).labels[0],'HOME RUN')
  assert.ok(draw(r,play,7.65).at(6.7,0,-.73*base*2))
  assert.ok(draw(r,play,11.15).at(6.7,-.73*base,-.73*base))
  const end=draw(r,play,play.endTime)
  for(const run of ['Run from third','Run from second','Run from first','Batter scores']){
    assert.ok(end.labels.includes(run))
  }
})

test('ball four shows all forced runners and a loose third strike stops at the final out',()=>{
  const loaded={...before,bases:[true,true,true],balls:3,strikes:2,outs:2}
  const ball={contact:false,strike:false}
  const walk=scorePlay(loaded,pitch,ball)
  assert.equal(draw(ball,walk,1).labels[0],'BALL FOUR')
  const last=draw(ball,walk,walk.endTime)
  for(const call of ['Safe at first','Safe at second','Safe at third','Run from third']){
    assert.ok(last.labels.includes(call))
  }
  const strike={contact:false,strike:true,swung:true}
  const dropped=scorePlay(loaded,{...pitch,dirtTime:.4},strike)
  assert.equal(draw(strike,dropped,1).labels[0],'IN THE DIRT')
  assert.equal(draw(strike,dropped,dropped.throws[0].release).labels[0],'THROW TO FIRST')
  const out=draw(strike,dropped,dropped.endTime+1)
  assert.ok(out.labels.includes('Out at first'))
  assert.ok(out.labels.includes('No run · third out'))
  assert.doesNotMatch(out.labels.join(' '),/Safe at|Run from|Crossed home/)
})

test('the inset fits a phone and switches sides on wider screens',()=>{
  const r=swing(30),play=scorePlay(before,pitch,r)
  assert.deepEqual(draw(r,play,0).labels,[])
  for(const view of [desktop,{w:390,h:844},{w:844,h:390}]){
    const {origin:[x,y],scale}=draw(r,play,1,view)
    const left=draw(r,play,1,view,'L')
    assert.ok(x>0&&y>0&&x+448*scale<view.w&&y+176*scale<view.h)
    assert.ok(Math.abs(x+448*scale+left.origin[0]-view.w)<1e-6)
    if(view.w<view.h)assert.equal(x,left.origin[0])
    else assert.ok(x>left.origin[0])
  }
})
