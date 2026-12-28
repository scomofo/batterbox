import { test } from 'node:test'
import assert from 'node:assert/strict'
import {playerDefaults,playerChoices,playerSettings,playerStyle,samePlayer} from '../src/playerStyle.js'
import {hitterPose} from '../src/hitterPose.js'
import {swingPose} from '../src/swing.js'
import {Mesh,stride,length,unit,sub,add,dot} from '../src/mesh.js'
import {buildPlayer} from '../src/player3d.js'
import {stances} from '../src/presentation.js'

const look={gear:'Forest',jerseyNumber:'88',routine:'Bat waggle',skinTone:'Deep',build:'Power',batFinish:'Ebony'}

test('saved player fields are plain data, validate independently and default on older pitches',()=>{
  assert.equal(playerChoices.jerseyNumber.length,100)
  assert.deepEqual(playerSettings({gear:'<b>',build:42,jerseyNumber:'111',skinTone:'__proto__',routine:null}),playerDefaults)
  assert.deepEqual(playerSettings({...look,jerseyNumber:'0',batFinish:'Other'}),{...look,jerseyNumber:'0',batFinish:'Natural'})
  const active={...look,batter:'L',mph:89}
  const record=playerSettings(active)
  assert.deepEqual(structuredClone(record),look)
  active.skinTone='Fair'
  assert.deepEqual(record,look)
  assert.ok(!samePlayer(active,record)&&samePlayer({},playerDefaults))
  for(const [key,list] of Object.entries(playerChoices)){
    assert.ok(list.includes(playerDefaults[key]))
    for(const value of list)assert.equal(playerStyle({[key]:value})[key],value)
  }
})

test('each routine changes idle timing while preserving bat length, grip, helmet clearance and footwork',()=>{
  for(const stance of stances){
    const tips=[]
    for(const routine of playerChoices.routine){
      const at=now=>hitterPose({t:-1,settings:{stance,routine,batter:'R'}},now).world
      const set=at(0)
      tips.push(at(1150).tip)
      for(let n=0;n<9000;n+=67){
        const w=at(n)
        for(const k of ['leadAnkle','trailHeel'])assert.deepEqual(w[k],set[k])
        const shaft=sub(w.tip,w.knob)
        assert.ok(Math.abs(length(shaft)-33)<1e-6)
        const axis=unit(shaft)
        const q=add(w.knob,axis,dot(sub(w.head,w.knob),axis))
        assert.ok(length(sub(w.head,q))>7)
        for(const side of ['lead','trail']){
          const d=length(sub(w[side+'Wrist'],w[side+'Elbow']))
          assert.ok(Math.abs(d-11.5)<1e-6)
        }
      }
    }
    for(let i=1;i<tips.length;i++)for(const other of tips.slice(0,i)){
      assert.ok(length(sub(tips[i],other))>.25)
    }
  }
})

test('personalized hitters preserve collision geometry and the first-person barrel across both boxes',()=>{
  const pitch={duration:.42,target:{x:2,y:3}}
  const view={w:1366,h:768,scale:7.91,center:{x:683,y:502}}
  for(const batter of ['R','L'])for(const stance of stances){
    const game={t:.42,pitch,swing:{time:.42,x:2,y:3,attack:8},settings:{stance,batter},connects:true}
    const body=hitterPose(game).world,eye=swingPose(view,game,0)
    for(const routine of playerChoices.routine){
      const custom={...game,settings:{...game.settings,...look,routine}}
      assert.deepEqual(hitterPose(custom,1150).world,body)
      const shot=swingPose(view,custom,1150)
      for(const key of ['hands','tip','sweet'])assert.deepEqual(shot[key],eye[key])
    }
  }
})

test('the mesh follows build, glove, helmet, skin and bat changes and reverts on both sides',()=>{
  const mesh=new Mesh()
  function sample(batter,style){
    const p=hitterPose({settings:{batter,...style},t:-.51})
    buildPlayer(mesh,p)
    const colors=new Map()
    let width=0
    assert.ok(mesh.count*stride<=mesh.vertices.length)
    for(let i=0;i<mesh.count*stride;i+=stride){
      const v=mesh.vertices
      const material=v[i+9]
      colors.set(material,(colors.get(material)??0)+v[i+6]+v[i+7]+v[i+8])
      if(material===0&&v[i+1]<p.world.hip.y)width+=Math.hypot(v[i]-p.world.chest.x,v[i+2]-p.world.chest.z)
    }
    assert.ok(Number.isFinite(width))
    return {colors,width}
  }
  for(const side of ['R','L']){
    const base=sample(side,{}),custom=sample(side,look)
    assert.ok(custom.width>base.width&&base.width>sample(side,{build:'Lean'}).width)
    for(const material of [1,2,3,6])assert.notEqual(custom.colors.get(material),base.colors.get(material))
    assert.deepEqual(sample(side,{}),base)
  }
})
