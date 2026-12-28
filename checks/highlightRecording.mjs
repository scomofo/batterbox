// Use a real MediaRecorder and the unmodified AudioContext clock on a saved
// at-bat. The game must deliver a clip, then return to the same scorebook.
import { chromium } from 'playwright'
import { readFile, stat } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { MajorMoment,saveMoment } from '../src/majorMoment.js'
import { defaults,barrel } from '../src/practice.js'
import { crossingTime } from '../src/box.js'
import { evaluateSwing } from '../src/physics.js'

const settings={...defaults,volume:85,graphics:'Auto',gear:'Forest',batFinish:'Walnut',jerseyNumber:'42',stance:'High hands',replayCamera:'Third base'}
const attempt=new MajorMoment(settings)
const pitch=Object.assign(attempt.next(),{mode:'Simple',camera:'Plate',stance:settings.stance,display:{speed:1}})
const swing={time:crossingTime(pitch)+.017,...barrel(pitch,'Simple'),batter:pitch.batter,batMph:74}
const result=evaluateSwing(pitch,swing)
attempt.commit(pitch,result,swing,attempt.plan(pitch,result))
const storage={'batterbox.options':JSON.stringify(settings)}
saveMoment(attempt,{setItem:(k,v)=>storage[k]=v})
const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await p.addInitScript(data=>{
    Object.assign(localStorage,data)
    const play=AudioBufferSourceNode.prototype.start
    window.calls=[]
    AudioBufferSourceNode.prototype.start=function(when,offset,...rest){
      if(this.buffer?.duration>10)window.calls.push([Math.round(this.buffer.duration),offset])
      return play.call(this,when,offset,...rest)
    }
  },storage)
  await p.goto(url+'#moments',{timeout:60000})
  await p.click('[data-action=resumeMoment]')
  await p.waitForSelector('[data-action=saveHighlight]')
  const recorded=p.waitForEvent('download',{timeout:50000})
  await p.click('[data-action=saveHighlight]')
  const video=await recorded
  assert.match(video.suggestedFilename(),/^BatterBox-Highlight-.*\.(webm|mp4)$/)
  assert.ok((await stat(await video.path())).size>100000)
  if(process.env.MOVIE_OUT)await video.saveAs(process.env.MOVIE_OUT)
  const calls=await p.evaluate(()=>window.calls)
  assert.ok(calls.some(([length])=>length===12),'missing cheer')
  assert.deepEqual(calls.filter(([length])=>length===24).map(([,offset])=>offset),[18.3,21.7])
  assert.ok(await p.isVisible('#panel[open][data-view=scorebook]'))
  assert.equal(await p.evaluate(()=>localStorage['batterbox.game7.v1']),storage['batterbox.game7.v1'])
  assert.deepEqual(errors,[])
  console.log('Recorded a walk-off with crowd, wall and game-ending announcements. Original scorebook intact.')
}finally{await browser.close()}
