import { pitchingSole as sole } from './cleats.js'
import { Mesh, stride, add, cross } from './mesh.js'
import { buildPitcher } from './pitcher.js'
import { renderMound } from './moundLight.js'
import { drawBaseball } from './ball.js'

// The side camera measures forward travel, so keep a fixed world scale
// when switching pitchers. Positive Z always runs down the slope.
const inch=4,foot=12*inch,margin=2.5*foot,ground=405,slope=.07
let mesh

function drawSlope(c,x,side){
  const width=c.canvas.width
  c.save()
  c.translate(x,ground)
  c.scale(side,1)
  const grid='#d3edff12'
  c.fillStyle=grid
  for(let i=-2;i<=10;i++)c.fillRect(foot*i,-ground,1,ground+slope*foot*i)
  for(let i=1;i<=8;i++)c.fillRect(-margin,-foot*i,width,1)

  c.save()
  c.transform(1,slope,0,1,0,0)
  c.fillStyle='#192737'
  c.fillRect(-margin,0,width,90)
  c.fillStyle='#65809b'
  c.fillRect(-margin,0,width,1.5)
  c.fillStyle='#e4e7ec'
  c.fillRect(-6*inch,-1,6*inch,5)
  c.restore()

  c.textAlign='center'
  c.font='600 17px Inter, sans-serif'
  for(let i=0;i<=8;i++){
    const z=i*foot
    c.fillStyle=i?'#8ba2b9':'#c0fa37'
    c.fillRect(z-1,z*slope+5,2,i%2?5:10)
    if(i%2)continue
    c.save()
    c.scale(side,1)
    c.fillStyle=i?'#d0dbe6':'#c0fa37'
    c.fillText(i?i+' ft':'Rubber',side*z,z*slope+34)
    c.restore()
  }
  c.restore()
}

function footShadow(c,ankle,toe,right,scale){
  const up=cross(toe,right)
  // Measure clearance at the heel, ball of the foot and toe so the
  // contact patch follows the rear spikes as the heel peels away.
  for(const [length,height,radius] of [[-1,3,5.3],[sole.ball,3,6.2],[sole.tip,sole.tipDepth,3.5]]){
    const point=add(add(ankle,toe,length),up,-height)
    const gap=Math.max(0,point.y+slope*point.z)
    if(gap>=12)continue
    c.save()
    c.translate(point.z*scale,0)
    c.scale((radius+.5*gap)*scale,(1.1+.08*gap)*scale)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#040812')
    g.addColorStop(1,'#04081200')
    c.fillStyle=g
    c.globalAlpha=.85*(1-gap/12)
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
}

function markFeet(c,p,scale){
  const a=p.leadAnkle.z*scale,b=p.driveAnkle.z*scale
  c.fillStyle='#84cdff'
  c.fillRect(b,-1.5,a-b,3)
  for(const [z,color] of [[b,'#84cdff'],[a,'#c0fa37']]){
    c.beginPath()
    c.arc(z,0,4.5,0,Math.PI*2)
    c.fillStyle=color
    c.fill()
  }
}

export function drawStride(c,{p,lens,aim},pitch,t,exposure){
  const side=lens.side,x=side===1?margin:c.canvas.width-margin,scale=inch*pitch.stature
  drawSlope(c,x,side)
  c.save()
  c.transform(side,slope,0,1,x,ground)
  footShadow(c,p.driveAnkle,p.driveToe,p.driveRight,scale)
  footShadow(c,p.leadAnkle,p.leadToe,p.leadRight,scale)
  if(t>=p.plant)markFeet(c,p,scale)
  c.restore()

  // Look in from the throwing side. Turn both vertices and normals
  // through 90 degrees, then mirror once for a left-handed pitcher.
  mesh??=new Mesh()
  buildPitcher(mesh,p)
  const v=mesh.vertices
  for(let i=0;i<mesh.count*stride;i+=stride){
    for(let j=i;j<=i+3;j+=3){
      const lateral=v[j]
      v[j]=v[j+2]
      v[j+2]=-lateral
    }
  }
  renderMound(c,mesh,{x,y:ground,scale,side,depth:1e6,eye:0,releaseZ:0})

  // Match the fingertips at release. In flight, depth is in feet and
  // height in inches. Neither scales with the pitcher's listed height.
  if(t>=0&&t<pitch.duration){
    const ball=pitch.position(t)
    const z=p.releaseZ*scale+(pitch.release.z-ball.z)*foot
    if(z>c.canvas.width-margin+p.radius*scale)return
    const y=ground-aim.y*scale-(ball.y-pitch.release.y)*inch
    drawBaseball(c,{x:x+side*z,y,r:p.radius*scale},pitch,t,false,exposure,null,false,side)
  }
}
