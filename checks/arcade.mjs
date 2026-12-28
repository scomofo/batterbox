// Run against Vite or the server edition with a disposable database, for
// example BATTERBOX_ARENA_FILE=:memory: npm run dev. Every action below
// goes through the game UI, including the timed swings and score uploads.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { ArcadeRound, verifyArcade } from '../src/arcadeScore.js'
import { SWING_LEAD } from '../src/pitchTiming.js'

const url=process.env.ARCADE_URL??'http://127.0.0.1:3000/'
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname),'Use a local test server')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
const desktop={width:1366,height:768},mobile={width:360,height:800}
const errors=[]
const panel='#panel[open] '
const step=async(p,ms)=>{await p.clock.fastForward(ms);assert.deepEqual(errors,[])}
async function page(route,viewport){
  const p=await browser.newPage({viewport})
  p.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
  p.setDefaultTimeout(30000)
  await p.clock.install()
  await p.clock.pauseAt(new Date(Date.now()+2000))
  await p.addInitScript(()=>{
    localStorage['batterbox.options']=JSON.stringify({graphics:'Performance',volume:0,windup:1,batter:'L',mode:'Hard',speed:.5})
  })
  await p.goto(url+'#'+route,{timeout:60000})
  await p.waitForSelector(panel+'.ar-panel')
  await step(p,64)
  return p
}
async function shot(p,name){
  assert.ok(await p.locator('.panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth),name+' overflows')
  if(process.env.ARCADE_OUT)await p.screenshot({path:process.env.ARCADE_OUT+'/'+name+'.png',animations:'disabled'})
}
async function choose(p,selector){
  await p.focus(panel+selector)
  await p.keyboard.press('Enter')
  await step(p,64)
}
async function api(p,action,selector){
  const response=p.waitForResponse(r=>r.url().endsWith('/api/arena')&&r.request().postDataJSON().action===action)
  await choose(p,selector)
  const r=await response
  assert.equal(r.status(),200)
  return r.json()
}
async function finish(p){
  for(let i=0;i<40&&await p.isVisible('#game.live');i++)await step(p,750)
  assert.ok(!await p.isVisible('#game.live'),'pitch unresolved')
}
async function play(p,mode,seed,swing){
  await choose(p,'[data-action=playArcade][data-mode='+mode+']')
  assert.equal(await p.getAttribute('#game','data-hitter'),'R')
  const round=new ArcadeRound(mode,seed)
  const inputs=[]
  for(let i=0;i<round.sequence.length;i++){
    const pitch=round.next()
    const chase=Math.abs(pitch.target.x)>10||Math.abs(pitch.target.y)>14
    const ms=swing&&!chase?Math.round((pitch.duration-SWING_LEAD)*1000)+13:null
    inputs.push(ms)
    round.restore([ms])
    await p.keyboard.press('Enter')
    await step(p,1600+(ms??120))
    if(ms!=null)await p.keyboard.press('Space')
    await step(p,450)
    await finish(p)
    const save=await p.evaluate(mode=>JSON.parse(localStorage['batterbox.arcade.v1.'+mode]),mode)
    assert.deepEqual(save.inputs,inputs)
    assert.equal(await p.textContent('#situationBoard .ar-strip b'),round.state.arcade.points+' pts')
  }
  assert.equal(await p.locator('.sb-replay').count(),10)
  return verifyArcade(mode,seed,inputs)
}

try{
  const host=await page('arena',desktop)
  await shot(host,'arena')
  const {code}=await api(host,'create','[data-arcade=create]')
  await host.waitForSelector('[data-arcade=invite]')
  const guest=await page('derby',mobile)
  await guest.goto(url+'#match/'+code)
  await guest.waitForSelector('[data-action=playArcade][data-mode=arena]')
  await shot(guest,'join')
  const expected=await play(host,'arena',code,true)
  assert.ok(expected.homers>0)
  const first=await api(host,'submit','[data-arcade=postMatch]')
  assert.equal(first.you.score,expected.points)
  const second=await play(guest,'arena',code,false)
  const final=await api(guest,'submit','[data-arcade=postMatch]')
  assert.ok(final.done)
  assert.equal(final.you.score,second.points)
  assert.equal(final.opponent.score,first.you.score)
  await guest.getByText('Opponent wins').waitFor()
  await shot(guest,'guest-score')
  await api(host,'match','[data-arcade=check]')
  await host.getByText('You win').waitFor()
  await shot(host,'host-score')
  await choose(host,'[data-index="0"]')
  await finish(host)
  assert.equal(await host.locator('.sb-replay').count(),10)
  await choose(guest,'.panel-bottom [data-action=arena]')
  await choose(guest,'[data-action=daily]')
  await shot(guest,'daily')
  const day=await guest.evaluate(()=>new Date().toISOString().slice(0,10))
  const daily=await play(guest,'daily',day,true)
  const board=await api(guest,'daily','[data-arcade=postDaily]')
  assert.equal(board.me.score,daily.points)
  await guest.getByText(/Posted as/).waitFor()
  await shot(guest,'daily-score')
  await choose(guest,'.panel-bottom [data-action=daily]')
  await guest.waitForSelector('.ar-ranks .ar-me')
  await shot(guest,'daily-leaders')
  await guest.setViewportSize({width:320,height:568})
  await choose(guest,'[data-action=derby]')
  await shot(guest,'derby')
  await choose(guest,'[data-action=arena]')
  await shot(guest,'rematch')
  await choose(guest,'[data-mode=versus][data-action=playArcade]')
  assert.match(await guest.textContent('#situationBoard'),/Player 1/)
  assert.deepEqual(errors,[])
  console.log('Room, invitation, two live rounds, score verification, replay, daily leaderboard and mobile panels passed.')
}finally{await browser.close()}
