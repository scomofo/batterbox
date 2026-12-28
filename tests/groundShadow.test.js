import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawFooting } from '../src/footing.js'
import { hitterPose } from '../src/hitterPose.js'
import { drawPitcher } from '../src/pitcher.js'
import { makePitch } from '../src/physics.js'
import { PitchView } from '../src/scene.js'

// Record the projected capsule centers without needing a browser or
// compositing a texture. The live draw methods also add dirt and scuffs.
function casts(paint,lights=2,bands=4){
  const masks=[]
  const noop=()=>{},gradient=()=>({addColorStop:noop})
  let points=[]
  paint({
    save:noop,restore:noop,scale:noop,rotate:noop,translate:noop,
    moveTo:noop,lineTo:noop,stroke:noop,closePath:noop,fillRect:noop,
    globalAlpha:1,createLinearGradient:gradient,createRadialGradient:gradient,
    beginPath(){points=[]},
    arc(x,y,r){
      assert.ok([x,y,r].every(Number.isFinite)&&r>0)
      points.push({x,y,r})
    },
    fill(){if(points.length)masks.push(points)}
  })
  assert.equal(masks.length,lights*bands)
  // Every layer of the penumbra surrounds the next, even on a lifted leg.
  const cores=[]
  for(let i=0;i<masks.length;i+=bands){
    for(let k=i;k<i+bands-1;k++){
      assert.equal(masks[k].length,masks[k+1].length)
      masks[k].forEach(({x,y,r},j)=>{
        const inner=masks[k+1][j]
        assert.ok(x===inner.x&&y===inner.y&&r>inner.r)
      })
    }
    cores.push(masks[i+bands-1])
  }
  return cores
}

test('the second floodlight bank crosses the first and Performance keeps only the primary shadow',()=>{
  for(const batter of ['L','R']){
    const p=hitterPose({settings:{batter},t:-1})
    p.night=true
    const [primary,cross]=casts(c=>drawFooting(c,p,8),3)
    const avg=path=>path.reduce((s,q)=>s+q.x,0)/path.length
    assert.ok((avg(primary)-avg(cross))*(p.mirror?-1:1)>0)
    p.fast=true
    const [fast]=casts(c=>drawFooting(c,p,8),1,2)
    assert.deepEqual(fast,primary)
  }
})

test('the low sun and high bank keep their direction when players switch sides',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720,drawFollow:()=>true})
  for(const t of [-1,-.2,0,.42,.8]){
    const pitchFor=hand=>makePitch({hand,seed:.2})
    function draw(hand){
      const pitch=pitchFor(hand)
      view.configure({camera:'Plate'},pitch)
      const p=hitterPose({pitch,settings:{batter:hand},swing:{time:.42,x:0,y:0,attack:8},t})
      const batter=casts(c=>drawFooting(c,p,8))
      const pitcher=casts(c=>drawPitcher(c,view,{pitch,t},0))
      return [batter,pitcher]
    }
    const right=draw('R'),left=draw('L')
    // Averaging opposite poses cancels the body position. Both casts
    // must fall to the right of the player, regardless of throwing hand.
    for(const player of [0,1])for(const light of [0,1]){
      const center=player?view.w/2:0
      const avg=path=>path.reduce((v,q)=>v+q.x,0)/path.length
      const a=avg(right[player][light]),b=avg(left[player][light])
      assert.ok((a+(player?b:-b))/2>center)
    }
  }
})
