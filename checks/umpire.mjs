// Exercise the real Web Audio path with the browser's audio clock running.
// The short PCM impacts and longer spoken calls share the same audio clock.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const url=process.env.PAGES_URL||'http://localhost:3000/'
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
try {
  const page=await browser.newPage({viewport:{width:1000,height:690}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1}))
    const samples=new WeakMap()
    window.decoded={voice:0,impact:0,stadium:0}
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const wav=String.fromCharCode(...new Uint8Array(bytes,0,4))==='RIFF'
      const audio=await decode.call(this,bytes)
      const type=wav?'impact':audio.duration>10?'stadium':'voice'
      samples.set(audio,type)
      window.decoded[type]++
      return audio
    }
    window.announcements=[]
    window.impacts=[]
    const play=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(when,...args){
      const type=samples.get(this.buffer)
      if(type==='voice')window.announcements.push(when-this.context.currentTime)
      if(type==='impact')window.impacts.push(this.playbackRate.value)
      return play.call(this,when,...args)
    }
  })
  await page.goto(url)
  await page.locator('#simple[aria-pressed=true]').waitFor()
  const calls=()=>page.evaluate(()=>window.announcements)
  const take=async (caption,n)=>{
    await page.click('#action')
    await page.locator('#game:not(.live) #result .ruling').waitFor({timeout:6000})
    assert.equal(await page.textContent('.ruling'),caption)
    assert.equal((await calls()).length,n)
  }
  const voice=async enabled=>{
    await page.keyboard.press('o')
    const toggle=page.locator('[data-toggle="umpire"]')
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'),String(enabled))
    await page.keyboard.press('Escape')
  }
  await take('Count 0–1',1)
  assert.deepEqual(await page.evaluate(()=>window.decoded),{voice:4,impact:7,stadium:2})
  await voice(false)
  await take('Count 0–2',1)
  assert.equal(await page.evaluate(()=>window.impacts.length),2)
  await voice(true)
  await take('Strike three',2)
  await page.keyboard.press('p')
  await page.selectOption('select[data-key="target"]',{label:'Wide right'})
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await take('Count 1–0',2)
  assert.equal(await page.evaluate(()=>window.impacts.length),3)
  await page.keyboard.press('m')
  await take('Count 2–0',3)
  await take('Count 3–0',4)
  await take('Ball four',5)
  await page.click('#log')
  await page.click('[data-review="0"]')
  await page.click('[data-action="replay"]')
  await page.locator('#game:not(.live)').waitFor({timeout:8000})
  assert.equal(await page.textContent('.ruling'),'Count 0–1')
  assert.equal(await page.textContent('#pitches'),'7')
  const times=await calls()
  assert.equal(times.length,6)
  assert.equal(await page.evaluate(()=>window.impacts.length),7)
  assert.ok(times.every(t=>t>0&&t<.3))
  assert.deepEqual(errors,[])
  console.log('Sample decoding, mitt, voice, mute, terminal counts and original replay call passed.')
} finally {
  await browser.close()
}
