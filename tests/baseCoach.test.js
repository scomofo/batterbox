import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runnerCall, stealFrom } from '../src/baseCoach.js'
import { scoreAt, scorePlay } from '../src/situationScore.js'
import { advance } from '../src/runnerInset.js'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { League, loadLeague, saveLeague } from '../src/league.js'
import { defaults, barrel } from '../src/practice.js'

const first=[true,false,false],second=[false,true,false],third=[false,false,true]
const before={league:{},status:'live',away:1,home:1,inning:4,outs:0,balls:0,strikes:0,bases:first}
const strike={strike:true,outcome:'Called strike'}, ball={strike:false,outcome:'Ball'}
const steal={steal:true}, send={run:'send'},hold={run:'hold'}
const pitch=makePitch({mph:95,seed:.42})
const play=(coach,r=strike,state={},options={})=>scorePlay({...before,...state},{...pitch,...options,coach},r)
const runner=(play,from)=>play.moves.find(m=>m.from===from)

test('runner controls require a live home half with someone aboard and a legal destination',()=>{
  for(const state of [{league:null},{top:true},{before:{top:true}},{pitching:true},
      {status:'won'},{outs:3},{bases:[false,false,false]}]){
    assert.equal(runnerCall({...before,...state},steal),undefined)
  }
  assert.equal(stealFrom({bases:[true,false,true]}),1)
  assert.equal(stealFrom({bases:[true,true,false]}),2)
  for(const bases of [[true,true,true],[false,true,true],third]){
    assert.deepEqual(play(steal,strike,{bases}),play(undefined,strike,{bases}))
  }
  assert.deepEqual(runnerCall(before,{steal:true,jump:-20,run:'cheat',hook:1,out:false}),{steal:true,jump:-.85})
  assert.deepEqual(play(steal,strike,{top:true}),play(undefined,strike,{top:true}))
})

test('an early break reaches second, a late one is tagged and the pitch still counts',()=>{
  const safe=play({...steal,jump:-.83}), late=play({...steal,jump:-.31})
  assert.equal(safe.title,'Stolen base')
  assert.deepEqual(safe.after.bases,second)
  assert.equal(safe.after.strikes,1)
  assert.equal(late.title,'Caught stealing')
  assert.equal(late.after.outs,1)
  assert.equal(late.after.strikes,1)
  assert.deepEqual(late.after.bases,[false,false,false])
  const move=runner(late,1)
  assert.ok(advance(move,0)>1)
  assert.equal(advance(move,move.end),2)
  assert.equal(scoreAt(late,move.end-.001).outs,0)
  assert.equal(scoreAt(late,move.end).outs,1)
  assert.equal(late.throws[0].position,'2B')
  assert.ok(late.throws[0].arrival<move.end)
  const thirdPlay=play({...steal,jump:-.83},ball,{bases:[true,true,false]},{target:{x:11,y:-8}})
  assert.equal(thirdPlay.throws[0].position,'3B')
  assert.deepEqual(thirdPlay.after.bases,[true,false,true])
  assert.equal(thirdPlay.after.balls,1)
})

test('a hook can beat a close swipe but cannot rescue a late break',()=>{
  const straight=play(steal),hook=play({...steal,hook:true})
  assert.deepEqual(straight.throws,hook.throws)
  assert.equal(straight.title,'Caught stealing')
  assert.equal(hook.title,'Stolen base')
  assert.match(hook.detail,/hook slide/)
  assert.equal(play({...steal,hook:true,jump:-.25}).title,'Caught stealing')
})

test('walks advance forced runners once, with a live steal only for an unforced runner',()=>{
  const forced=play(steal,ball,{balls:3})
  assert.equal(forced.title,'Walk')
  assert.deepEqual(forced.throws,[])
  assert.deepEqual(forced.after.bases,[true,true,false])
  const unforced=play({...steal,jump:-.2},ball,{balls:3,bases:second})
  assert.equal(unforced.title,'Walk')
  assert.equal(unforced.after.outs,1)
  assert.deepEqual(unforced.after.bases,first)
  assert.equal(unforced.after.balls,0)
})

test('third strike beats the attempt with two out, and can start a strikeout double play with one out',()=>{
  const late={...steal,jump:-.3}
  const end=play(late,strike,{strikes:2,outs:2})
  assert.equal(end.title,'Strikeout')
  assert.deepEqual(end.throws,[])
  const both=play(late,strike,{strikes:2,outs:1})
  assert.equal(both.title,'Strikeout')
  assert.equal(both.after.outs,3)
  assert.equal(scoreAt(both,.5).outs,2)
  assert.equal(both.moves[1].out,'tag')
  const wild=play(steal,ball,{}, {dirtTime:.4})
  assert.equal(wild.title,'Wild pitch')
  assert.deepEqual(wild.throws,[])
  assert.deepEqual(wild.after.bases,second)
  for(const r of [{contact:true},{fair:true,hit:true,bases:1}]){
    assert.deepEqual(play(steal,r),play(undefined,r))
  }
})

const fly={fair:true,contact:true,hit:false,outcome:'Flyout',catchTime:4,
  fielding:{time:4,glove:{x:0,z:325}}}
const single=z=>({fair:true,contact:true,hit:true,outcome:'Single',bases:1,
  fielding:{time:2.6,distance:z,glove:{x:0,z}}})

test('hold and send override the tag-up decision, never a third-out catch',()=>{
  const held=play(hold,fly,{bases:third}),go=play(send,fly,{bases:third})
  assert.equal(held.runs,0)
  assert.deepEqual(held.after.bases,third)
  assert.equal(go.title,'Sacrifice fly')
  assert.equal(go.runs,1)
  assert.equal(runner(go,3).start,fly.catchTime)
  assert.equal(go.throws.length,2)
  const shallow={...fly,fielding:{glove:{x:0,z:145}}}
  const risky=play(send,shallow,{bases:second})
  assert.equal(risky.title,'Double play')
  assert.equal(risky.after.outs,2)
  assert.match(risky.detail,/out at third/)
  assert.equal(play(send,fly,{outs:2,bases:third}).moves.length,1)
  assert.equal(play(send,fly,{outs:2,bases:third}).runs,0)
})

test('a send on a single races the lead runner against the relay, preserving hit credit',()=>{
  const close=play(send,single(300)),deep=play(send,single(374))
  assert.equal(close.title,'Single')
  assert.equal(runner(close,1).out,'tag')
  assert.equal(runner(close,1).to,3)
  assert.ok(advance(runner(close,1),5)>2)
  assert.deepEqual(close.after.bases,first)
  assert.deepEqual(deep.after.bases,[true,false,true])
  assert.deepEqual(deep.throws[0].from,{x:0,z:374})
  assert.equal(deep.throws.at(-1).position,'3B')
  const two={outs:2,bases:second}
  assert.equal(play(undefined,single(340),two).runs,1)
  assert.equal(play(hold,single(340),two).runs,0)
  const game=play(send,single(340),{inning:9,bases:second})
  assert.equal(game.after.status,'won')
  assert.equal(game.throws.at(-1).position,'C')
  const earlier=play(send,single(340),{inning:9,bases:[true,false,true]})
  assert.equal(earlier.after.status,'won')
  assert.deepEqual(earlier.throws,[])
  assert.equal(runner(earlier,1).to,2)
})

test('holding a runner cannot break a force chain or override a home run',()=>{
  const ground={fair:true,outcome:'Groundout',fielding:{time:1,glove:{x:-6,z:50}}}
  const loaded={bases:[true,true,true]}
  for(const action of [hold,send]){
    const p=play(action,ground,loaded)
    assert.ok(runner(p,3))
    assert.ok(runner(p,2))
    assert.equal(play(action,{fair:true,hit:true,bases:4},loaded).runs,4)
  }
  assert.equal(runner(play(hold,ground,{bases:third}),3),undefined)
  assert.equal(runner(play(send,ground,{bases:third}),3).out,'tag')
})

test('recorded pickup and pitch data reproduce a close tag without a flight function',()=>{
  const p=makePitch({seed:.42})
  const result=evaluateSwing(p,{time:p.duration-.008})
  const coach={...send,hook:true}
  const actual=play(coach,result)
  const replay=play(coach,JSON.parse(JSON.stringify(result)))
  assert.deepEqual(replay,actual)
  assert.equal(actual.title,'Single')
  assert.equal(runner(actual,1).slide,'hook')
})

test('saved signs reproduce the stolen base and preserve the same runner and hitter',()=>{
  const league=new League(),game=league.start(defaults)
  const p=game.next()
  const swing={time:crossingTime(p)-.037,...barrel(p,'Simple'),batMph:85,batter:p.batter}
  const r=evaluateSwing(p,swing)
  assert.equal(r.bases,1)
  game.commit(p,r,swing,game.plan(p,r))
  const next=game.next()
  next.coach={steal:true,hook:true,jump:-.79}
  const take=evaluateSwing(next,null)
  const record=game.commit(next,take,null,game.plan(next,take))
  assert.equal(record.play.title,'Stolen base')
  const storage={setItem(key,value){this.data=value},getItem(){return this.data}}
  assert.ok(saveLeague(league,storage))
  const resumed=loadLeague(defaults,storage).current('league')
  assert.deepEqual(resumed.records.at(-1).play,record.play)
  assert.equal(resumed.home.runners[1],resumed.home.order[0])
  assert.equal(resumed.home.slot,1)
  assert.equal(resumed.home.order[1].pa,0)
})

test('a third out caught stealing preserves the pending hitter and clears the count in playoffs',()=>{
  const game=new League().start(defaults,'playoffs')
  const pitch=(r,coach)=>{
    const p={...game.next(),coach,dirtTime:null}
    return game.commit(p,r,null,game.plan(p,r))
  }
  for(let i=0;i<6;i++)pitch(strike)
  pitch(single(267))
  const slot=game.home.slot
  const {play}=pitch(ball,{steal:true,jump:-.05})
  assert.equal(play.title,'Caught stealing')
  assert.equal(play.after.outs,3)
  assert.equal(game.home.slot,slot)
  assert.equal(game.state.inning,2)
  assert.equal(game.state.balls+game.state.strikes,0)
  assert.deepEqual(game.home.runners,[null,null,null])
})
