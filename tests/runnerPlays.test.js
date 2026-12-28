import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { base, runnerTime } from '../src/infield.js'
import { outPlay } from '../src/runnerPlays.js'

const pitch=makePitch({seed:.42})
const hit=ms=>evaluateSwing(pitch,{time:pitch.duration+ms/1000})
const third={inning:9,home:3,away:3,outs:1,bases:[false,false,true]}
const corners={...third,away:4,bases:[true,false,true]}
const snapshot=x=>JSON.parse(JSON.stringify(x))
const runner=(play,from)=>play.moves.find(m=>m.from===from)

test('on a deep catch the runner leaves third at first touch and beats the relay home',()=>{
  const r=hit(30)
  const play=outPlay(third,r)
  assert.equal(play.title,'Sacrifice fly')
  assert.equal(runner(play,0).out,'catch')
  assert.equal(runner(play,3).start,r.catchTime)
  assert.equal(runner(play,3).out,null)
  assert.equal(play.throws.length,2)
  const [relay,home]=play.throws
  assert.deepEqual(relay.from,r.outfield.glove)
  assert.deepEqual(relay.to,home.from)
  assert.equal(home.release,relay.arrival+.75)
  assert.deepEqual(home.to,{x:0,z:0})
  assert.ok(runner(play,3).end<home.arrival+.25)
  assert.deepEqual(outPlay(third,snapshot(r)),play)
})

test('adjacent fly balls either score the winner or produce the final tag at home',()=>{
  const safe=outPlay(third,hit(42))
  const out=outPlay(third,hit(43))
  assert.equal(safe.title,'Sacrifice fly')
  assert.equal(out.title,'Double play')
  assert.equal(runner(out,3).out,'tag')
  for(const [i,play] of [safe,out].entries()){
    const lead=play.throws.at(-1).arrival+.25-runner(play,3).start-4
    assert.ok(Math.abs(lead)<.05)
    assert.equal(lead<0,Boolean(i))
    assert.ok(play.detail.includes(Math.abs(lead).toFixed(2)+' s'))
  }
})

test('shallow catches hold the runner and a third-out catch allows no tag-up',()=>{
  for(const ms of [-15,45]){
    const play=outPlay(third,hit(ms))
    assert.equal(play.moves.length,1)
    assert.match(play.detail,/held at third/)
    assert.deepEqual(play.throws,[])
  }
  const twoOut=outPlay({...third,outs:2},hit(30))
  assert.equal(twoOut.moves.length,1)
  assert.equal(twoOut.moves[0].out,'catch')
  assert.deepEqual(twoOut.throws,[])
  const toThird=outPlay({...third,bases:[false,true,false]},hit(30))
  assert.equal(runner(toThird,2).to,3)
  assert.deepEqual(toThird.throws.at(-1).to,{x:-base,z:base})
})

test('a force at second and the final out at first bracket a potential tying run',()=>{
  const r=hit(-25)
  const play=outPlay(corners,r)
  assert.equal(play.title,'Double play')
  const batter=runner(play,0),first=runner(play,1),lead=runner(play,3)
  assert.equal(first.out,'force')
  assert.equal(batter.out,'first')
  assert.ok(first.end<lead.end && lead.end<batter.end && batter.end<runnerTime)
  const [a,b]=play.throws
  assert.equal(a.arrival,first.end)
  assert.deepEqual(a.to,{x:0,z:2*base})
  assert.deepEqual(a.to,b.from)
  assert.equal(b.arrival,batter.end)
  assert.deepEqual(b.to,{x:base,z:base})
  assert.deepEqual(outPlay(corners,snapshot(r)),play)
})

test('a slower grounder forces only the lead runner, and two outs need only a throw to first',()=>{
  const choice=outPlay({...third,bases:[true,false,false]},hit(-54))
  assert.equal(choice.title,'Fielder’s choice')
  assert.deepEqual(choice.moves.map(m=>m.out),['force',null])
  assert.equal(choice.throws.length,1)
  const twoOut=outPlay({...corners,outs:2},hit(-34))
  assert.equal(twoOut.title,'Groundout')
  assert.deepEqual(twoOut.moves.filter(m=>m.out).map(m=>m.out),['first'])
  assert.ok(runner(twoOut,3).end<runner(twoOut,0).end)
  assert.equal(twoOut.throws.length,1)
})

test('on the right side the shortstop covers second and first can be taken unassisted',()=>{
  const left=makePitch({seed:.42,batter:'L'})
  const grounder=evaluateSwing(left,{time:left.duration-.025})
  const play=outPlay(corners,grounder)
  assert.equal(grounder.fielding.position,'2B')
  assert.equal(play.throws[0].position,'SS')
  const inside=makePitch({seed:.42,batter:'L',target:{x:4,y:0}})
  const close=evaluateSwing(inside,{time:inside.duration-.045,aim:inside.target})
  const carry=outPlay({...third,bases:[false,false,false]},close)
  assert.equal(close.fielding.position,'1B')
  assert.deepEqual(carry.throws,[])
  assert.equal(runner(carry,0).end,close.fielding.firstTime)
})

test('the defense can play for a tag, a force at home or take the out at first',()=>{
  const hold=outPlay(third,hit(-17))
  assert.equal(runner(hold,3),undefined)
  assert.equal(runner(hold,0).out,'first')
  const tagged=outPlay(third,hit(-22))
  assert.equal(runner(tagged,3).out,'tag')
  assert.equal(runner(tagged,0).out,null)
  const scored=outPlay(third,hit(-25))
  assert.equal(runner(scored,3).out,null)
  assert.equal(scored.title,'Safe at home')
  const force=outPlay({...third,bases:[true,true,true]},hit(-54))
  assert.equal(runner(force,3).out,'force')
  assert.equal(runner(force,3).end,force.throws[0].arrival)
  assert.equal(force.moves.length,4)
  assert.equal(runner(outPlay({...corners,outs:0},hit(-22)),3).out,'tag')
})

test('a live or saved play never duplicates runners, outs or occupied bags',()=>{
  for(const ms of [-60,-54,-34,-25,-16,-12,0,39,42,43,45,54]){
    const r=hit(ms)
    for(let occupied=0;occupied<8;occupied++)for(let outs=0;outs<3;outs++){
      const bases=[1,2,4].map(bit=>Boolean(occupied&bit))
      const before={...third,outs,bases}
      const play=outPlay(before,r)
      assert.deepEqual(outPlay(before,snapshot(r)),play)
      const {moves,throws}=play
      const pending=new Set([0,...[1,2,3].filter(n=>bases[n-1])])
      for(const m of moves){
        assert.ok(pending.delete(m.from))
        assert.ok(m.start>=0&&m.end>m.start&&m.to===m.from+1)
      }
      assert.ok(!pending.has(0))
      for(const m of moves.filter(m=>!m.out)){
        assert.ok(!pending.has(m.to))
        pending.add(m.to)
      }
      assert.ok(outs+moves.filter(m=>m.out).length<=3)
      for(const t of throws)assert.ok(t.arrival>t.release)
    }
  }
})
