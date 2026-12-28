// Exercise the same saved swing log and controls used by the public build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { loadLeague,saveLeague } from '../src/league.js'
import { defaults,barrel } from '../src/practice.js'
import { crossingTime } from '../src/box.js'
import { evaluateSwing } from '../src/physics.js'

const settings={...defaults,volume:0,graphics:'Performance',windup:1}
const url='http://localhost/batterbox/'
const html=await readFile(process.env.LEAGUE_HTML||new URL('../dist/index.html',import.meta.url))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({viewport:{width:1366,height:800},offline:true})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({body:html,contentType:'text/html'}))
  await page.clock.install()
  await page.addInitScript(config=>{
    localStorage['batterbox.options']=JSON.stringify(config)
  },settings)
  const tick=async ms=>{await page.clock.fastForward(ms);assert.deepEqual(errors,[])}
  const press=async key=>{await page.keyboard.press(key);await tick(48)}
  const button=async(name,extra='')=>{
    await page.focus('[open] [data-action='+name+']'+extra)
    await press('Enter')
  }
  const view=async name=>assert.ok(await page.isVisible('#panel[open][data-view='+name+']'),name)
  const text=selector=>page.textContent(selector)
  const board=()=>text('#situationBoard .sb-spoken')
  const saved=()=>page.evaluate(()=>localStorage['batterbox.league.v1'])
  const season=async()=>{
    const log=await saved()
    return loadLeague(settings,{getItem:()=>log})
  }
  const shot=async name=>{
    if(process.env.LEAGUE_OUT)await page.screenshot({path:process.env.LEAGUE_OUT+'/league-'+name+'.png',animations:'disabled'})
  }
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height})
    await tick(100)
    assert.ok(await page.locator('#panel .panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth))
  }
  const settle=async()=>{
    for(let i=0;i<66&&await page.isVisible('#game.live');i++)await tick(400)
    assert.ok(!await page.isVisible('#game.live'))
  }
  const swing=async(mode,offset)=>{
    const p=(await season()).current(mode).next()
    await page.keyboard.press('Enter')
    await tick(1000+Math.round(crossingTime(p)*1000)-120+offset)
    await page.keyboard.press('Space')
    await tick(140)
    await settle()
  }
  await page.goto(url,{timeout:75000})
  await page.waitForSelector('#simple')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const practice=()=>page.evaluate(()=>localStorage['batterbox.session.v1'])
  const original=await practice()
  await press('1')
  await view('league')
  await shot('setup')
  await resize(320,640)
  await shot('phone')
  await resize(1366,800)
  await button('chooseClub','[data-side=home][data-club=PNE]')
  await button('playLeague')
  assert.match(await board(),/Pines.*inning 1/)
  await swing('league',18)
  const opener=(await season()).current('league')
  assert.ok(opener.records[0].result.fair)
  assert.equal(opener.state.hitter,2)
  await swing('league',-150)
  const before=await saved(),count=await board()
  assert.match(count,/0–1 count/)
  await shot('batting')
  await page.reload({timeout:75000})
  await page.waitForSelector('#simple')
  await press('1')
  await view('league')
  await shot('resume')
  await button('playLeague')
  assert.equal(await board(),count)
  assert.equal(await saved(),before)
  await press('v')
  await view('scorebook')
  await page.locator('.lg-recap summary').press('Enter')
  await resize(320,640)
  await shot('box')
  await resize(1366,800)
  await button('situationReplay','[data-index="0"]')
  await settle()
  await view('scorebook')
  assert.equal(await saved(),before)
  await button('league')
  await button('resetLeague')
  await view('resetLeague')
  await button('league')
  assert.equal(await saved(),before)
  await button('close')
  await press('Escape')
  await press('2')
  await view('playoffs')
  await shot('playoffs')
  await resize(390,844)
  await shot('bracket')
  await resize(320,640)
  await resize(1366,800)
  await button('chooseClub','[data-side=format][data-club=late]')
  await button('playLeague')
  assert.match(await board(),/inning 7/)
  await press('Escape')

  // Stand one pitch away from the cup using only engine-generated pitches
  // and swings. Let the on-screen controls seal the win and celebrate it.
  const run=await season()
  for(let i=0;i<12;i++){
    const game=run.start(settings,'playoffs')
    for(let n=0;n<100&&!game.done;n++){
      const state=game.state
      if(i===11&&state.inning===8&&state.outs===2&&state.strikes===2)break
      const p=game.next()
      const swing=state.home<state.away+3?
        {time:crossingTime(p)+.018,...barrel(p,'Simple'),batter:p.batter,batMph:85}:null
      const result=evaluateSwing(p,swing)
      game.commit(p,result,swing,game.plan(p,result))
    }
    if(i<11)assert.equal(game.state.status,'won')
    else assert.equal(game.state.strikes,2)
  }
  let fixture
  assert.ok(saveLeague(run,{setItem:(_,v)=>{fixture=v}}))
  await page.evaluate(data=>{localStorage['batterbox.league.v1']=data},fixture)
  await page.reload({timeout:75000})
  await page.waitForSelector('#simple')
  await press('2')
  await shot('final')
  await button('playLeague')
  await swing('playoffs',-150)
  await view('scorebook')
  assert.match(await text('.lg-prize'),/Champions/)
  assert.equal((await season()).honors.cups,1)
  await shot('cup')
  await button('playoffs')
  await shot('champion')
  await button('leagueBook','[data-index="0"]')
  await view('scorebook')
  assert.match(await text('#panelTitle'),/Quarterfinal/)
  await button('playoffs')
  await button('resetLeague')
  await button('clearLeague')
  const fresh=await season()
  assert.equal(fresh.honors.cups,1)
  assert.equal(fresh.current('playoffs'),null)
  assert.equal(fresh.current('league').records.length,2)
  assert.equal(await practice(),original)
  assert.deepEqual(errors,[])
  console.log('Exhibition, batting order, resume, replay, playoff bracket, cup and separate resets passed.')
}finally{await browser.close()}
