import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync,rmSync } from 'node:fs'
import { createArena } from '../server/arena.mjs'
import { verifyArcade } from '../src/arcadeScore.js'

const day='2026-04-16',takes=Array(10).fill(null),swings=Array(10).fill(0)
const home='a'.repeat(64),away='b'.repeat(64),guest='c'.repeat(64)
async function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'batterbox-test-'))
  let clock=Date.parse(day),arena
  const reopen=()=>{
    arena?.close()
    arena=createArena({file:join(dir,'board.sqlite'),now:()=>clock})
  }
  reopen()
  const server=createServer((req,res)=>arena(req,res))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{
    server.close()
    arena.close()
    rmSync(dir,{recursive:true,force:true})
  })
  async function send(key,action,args={},status=200){
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/arena',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...args})})
    const body=await res.text()
    assert.equal(res.status,status,body)
    assert.doesNotMatch(body,/[a-f0-9]{64}/)
    return JSON.parse(body)
  }
  return {send,reopen,advance:ms=>clock+=ms}
}

test('daily ranks a single best score per browser, recalculated from ten inputs, and resets at UTC midnight',async t=>{
  const {send,reopen,advance}=await setup(t)
  await send(guest,'daily',{day,inputs:[1],score:99999},400)
  await send(home,'daily',{day,inputs:takes,score:99999})
  await send(away,'daily',{day,inputs:swings})
  reopen()
  const board=await send(home,'daily',{day,inputs:swings})
  assert.equal(board.rows.length,2)
  assert.equal(board.rows[0].name,board.me.name)
  assert.equal(board.me.score,verifyArcade('daily',day,takes).points)
  assert.equal(board.rows[1].score,0)
  assert.equal((await send(guest,'board',{day})).me,null)
  advance(86400000)
  await send(home,'daily',{day,inputs:takes},400)
  assert.deepEqual((await send(home,'board',{day:'2026-04-17'})).rows,[])
})

test('two seats share one deck, survive restarts and each submit one final score',async t=>{
  const {send,reopen,advance}=await setup(t)
  const {code,seed,opponent}=await send(home,'create')
  assert.match(code,/^[A-Z0-9]{6}$/)
  assert.equal(seed,code)
  assert.equal(opponent,null)
  await send(away,'match',{code},403)
  const joined=await send(away,'join',{code})
  await send(guest,'join',{code},403)
  await send(guest,'submit',{code,inputs:takes},403)
  const first=await send(home,'submit',{code,inputs:takes})
  assert.equal(first.done,false)
  assert.equal(first.opponent.name,joined.you.name)
  await send(home,'submit',{code,inputs:swings},409)
  reopen()
  const second=await send(away,'submit',{code,inputs:swings})
  assert.equal(second.done,true)
  assert.deepEqual(second.opponent,first.you)
  assert.deepEqual((await send(home,'match',{code})).opponent,second.you)
  assert.deepEqual((await send(home,'submit',{code,inputs:takes})).you,first.you)
  advance(86400000)
  await send(home,'match',{code},404)
})
