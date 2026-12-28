// Exercise the same saved swing log and controls used by the public build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { loadLeague } from '../src/league.js'
import { defaults } from '../src/practice.js'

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
    if(process.env.LEAGUE_OUT)await page.screenshot({path:process.env.LEAGUE_OUT+'/twoWay-'+name+'.png',animations:'disabled'})
  }
  await page.goto(url+'#pitching',{timeout:75000})
  await page.waitForSelector('[open] [data-action=playLeague]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await view('league')
  assert.ok(await page.isVisible('[data-club=both][aria-pressed=true]'))
  await shot('setup')
  await button('playLeague')
  assert.match(await board(),/Top of inning 1/)
  for(const [w,h] of [[390,844],[844,390],[1366,800]]){
    await page.setViewportSize({width:w,height:h})
    await tick(500)
    await shot('mound'+w)
  }
  let fields=0,throws=0
  for(let i=0;i<20;i++){
    await press(String(i%3+1))
    await press('ArrowLeft')
    await page.keyboard.press('Space')
    await tick(570)
    if(!i)await shot('release')
    await tick(190)
    await page.keyboard.press('Space')
    await tick(1440)
    await tick(460)
    for(let j=0;j<55&&await page.isVisible('#game.live');j++){
      if(await page.isVisible('#glove[data-stage=chase]')){
        if(!fields)await shot('chase')
        fields++
        await page.keyboard.press('Space')
      }
      if(await page.isVisible('#glove[data-stage=throw]')){
        if(!throws)await shot('throw')
        throws++
        await page.keyboard.press('1')
      }
      await tick(290)
    }
    const g=(await season()).current('league')
    assert.equal(g.records.length,i+1)
    console.log(g.records.at(-1).play.title,await board())
    if(!g.state.top)break
    if(!i)await shot('result')
  }
  assert.match(await board(),/Bottom of inning 1/)
  assert.ok(fields&&throws)
  const before=await saved()
  await press('t')
  await view('scorebook')
  await shot('scorebook')
  await button('reel')
  const clips=new Set(),angles=new Set()
  for(let i=0;i<150&&await page.isVisible('#game.highlight');i++){
    const clip=await text('#closeHighlight span')
    clips.add(clip)
    const angle=await page.getAttribute('#field','data-angle')
    if(angle&&!angles.has(angle)){
      angles.add(angle)
      await shot('cut'+angles.size)
    }
    await tick(350)
  }
  assert.equal(clips.size,3)
  assert.ok(angles.has('Bag'))
  await view('scorebook')
  assert.equal(await saved(),before)
  await button('reel')
  await press('Escape')
  await view('scorebook')
  assert.equal(await saved(),before)
  await page.reload({timeout:75000})
  await page.waitForSelector('[open] [data-action=playLeague]')
  await button('playLeague')
  assert.match(await board(),/Bottom of inning 1/)
  assert.equal((await season()).current('league').records.length,6)
  console.log('Completed the visiting half, replayed three clips without rescoring, and resumed at bat.')
}finally{await browser.close()}
