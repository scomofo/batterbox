import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, pt, stride } from '../src/mesh.js'
import { sculptHead } from '../src/sculptHead.js'
import { moundHead } from '../src/moundHead.js'
import { sculptHair } from '../src/playerHair.js'

// Face both neutral heads toward +Z with the ear line at y = 0.
function portrait(role, { blink=0, focus=0, eyeX=0, eyeY=0, seconds }={}){
  const m=new Mesh()
  if(role==='hitter'){
    sculptHead(m,{world:{head:pt(0,0,0),neck:pt(0,4.23,0)},look:Math.PI/2,
      turn:Math.PI/2,tilt:0,mirror:false,stride:focus,blink,eyeX,eyeY,sinceImpact:seconds})
  }else{
    moundHead(m,{head:pt(0,.71,0),chest:pt(0,-9.04,0),gloveShoulder:pt(8,0,0),
      shoulder:pt(-8,0,0),idleLift:Math.atan(.044)*180/Math.PI,blink,sign:focus,t:seconds},()=>{})
    for(let i=1;i<m.count*stride;i+=stride)m.vertices[i]*=-1
  }
  return m
}

// Read the frontmost triangle at a point on the face. This also catches
// a misplaced eye that is correctly colored but pokes through the cheek.
function sample(m,x,y){
  const v=m.vertices
  let front
  for(let j=0;j<m.elements;j+=3){
    const a=m.indices[j]*stride,b=m.indices[j+1]*stride,c=m.indices[j+2]*stride
    const bx=v[b]-v[a],by=v[b+1]-v[a+1],cx=v[c]-v[a],cy=v[c+1]-v[a+1]
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-9)continue
    const u=((x-v[a])*cy-(y-v[a+1])*cx)/det
    const w=((y-v[a+1])*bx-(x-v[a])*by)/det
    if(u<0||w<0||u+w>1)continue
    const value=k=>v[a+k]*(1-u-w)+v[b+k]*u+v[c+k]*w
    const z=value(2)
    if(!front||z>front.z)front={z,material:v[a+9],r:value(6),g:value(7),b:value(8)}
  }
  assert.ok(front&&front.z>2.9,'Gap at '+x+', '+y)
  return front
}

for(const role of ['hitter','pitcher']){
  test(role+' eyes show a dark pupil, iris and catchlight only inside the lids',()=>{
    const open=portrait(role),closed=portrait(role,{blink:1})
    for(const sign of [-1,1]){
      const x=sign*1.25
      const pupil=sample(open,x,-.11),iris=sample(open,x+.14,-.11)
      const white=sample(open,x+sign*.31,-.11),light=sample(open,x-.05,-.15)
      assert.ok(pupil.r<.12&&iris.r>pupil.r+.2&&iris.r>iris.g&&iris.g>iris.b)
      assert.ok(white.g>iris.g+.2&&light.b>white.b)
      assert.equal(sample(open,sign*1.48,.20).material,1)
      for(const dx of [-.26,-.05,0,.26]){
        assert.equal(sample(closed,x+dx,-.11).material,1)
      }
    }
  })

  test(role+' draws the brow down and tightens both lips without moving the collar',()=>{
    const rest=portrait(role),set=portrait(role,{focus:1})
    assert.equal(rest.count,set.count)
    let brow=0,upper=0,lower=0,jaw=0
    for(let i=0;i<rest.count*stride;i+=stride){
      const y=rest.vertices[i+1],delta=set.vertices[i+1]-y
      assert.ok(Math.abs(delta)<.1)
      if(y<-.35)brow=Math.max(brow,delta)
      if(y>2&&y<2.25)upper=Math.max(upper,delta)
      if(y>2.25&&y<2.5)lower=Math.max(lower,-delta)
      if(y>3.5)assert.equal(delta,0)
      const widening=Math.abs(set.vertices[i])-Math.abs(rest.vertices[i])
      if(y>1&&y<3)jaw=Math.max(jaw,widening)
      if(y<.4||y>3.5)assert.equal(widening,0)
    }
    assert.ok(brow>.05&&upper>.01&&lower>.01)
    assert.ok(jaw>.045&&jaw<.12)
    const crease=sample(set,.12,2.24)
    assert.ok(crease.r<sample(set,.12,2.41).r*.8)
  })
}

test('the hitter tracks left and right while both outer corners stay covered',()=>{
  for(const sign of [-1,1]){
    const m=portrait('hitter',{eyeX:.16*sign,eyeY:.04})
    for(const x of [-1.25,1.25]){
      assert.ok(sample(m,x+.16*sign,-.07).r<.13)
      assert.ok(sample(m,x,-.11).r>.2)
      sample(m,Math.sign(x)*1.77,-.13)
    }
  }
})

for(const role of ['hitter','pitcher']){
  test(role+' exhales through parted lips and resets before the held finish',()=>{
    const frame=seconds=>portrait(role,{seconds,focus:1})
    const closed=frame(0),open=frame(.15)
    const a=closed.vertices,b=open.vertices
    let drop=0
    for(let i=0;i<closed.count*stride;i+=stride){
      const dy=b[i+1]-a[i+1]
      if(a[i+1]<.4||a[i+1]>4.04||a[i+9]!==1)assert.equal(dy,0)
      if(a[i+1]>2.3&&a[i+1]<3.35&&Math.abs(a[i])<.7)drop=Math.max(drop,dy)
      assert.equal(a[i+10],b[i+10])
      assert.equal(a[i+11],b[i+11])
    }
    assert.ok(drop>.18&&drop<.26)
    assert.ok(sample(open,.12,2.4).r<sample(closed,.12,2.4).r*.8)
    assert.deepEqual(frame(.51).vertices,a)
  })

  test(role+' hair emerges below the rim without piercing the shell',()=>{
    const m=new Mesh(),cap=role==='pitcher'
    sculptHair(m,cap)
    let visible=0,tucked=0
    for(let i=0;i<m.count*stride;i+=stride){
      const x=m.vertices[i]/(cap?3.46:3.67)
      const y=m.vertices[i+1]*(cap?-1:1)
      const z=(m.vertices[i+2]+(cap?.08:.21))/(cap?4.45:4.64)
      const f=z/Math.hypot(x,z)
      const rim=cap?-1.08-.28*f:-1.32-4.18*Math.cos(1.83-.28*f)
      const radial=Math.hypot(x,z,cap?0:(y+1.32)/4.18)
      if(y<rim+.07){
        assert.ok(radial<.98)
        tucked++
      }else if(y>rim+.6&&radial>.82)visible++
    }
    assert.ok(tucked>0&&visible>0)
  })
}
