import { Mesh, pt, stride } from './mesh.js'
import { throwingHand } from './moundArms.js'
import { renderMound } from './moundLight.js'

// Rotate the throwing hand and ball together about the middle of the grip.
// Keep the lighting fixed as the camera goes from the palm to the fingertips.
let mesh,original,current
export function drawPitchGrip(ctx,degrees,kind){
  if(current!==kind){
    mesh??=new Mesh()
    mesh.clear()
    throwingHand(mesh,{
      knuckleball:kind==='knuckleball',cutter:kind==='cutter',detail:true,holdingBall:true,
      wrist:pt(0,0,0),ball:pt(0,4.5,0),radius:1.45,t:-.12
    })
    current=kind
    original=mesh.vertices.slice(0,mesh.count*stride)
  }
  const yaw=degrees*Math.PI/180,tilt=23*Math.PI/180
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(tilt),v=Math.sin(tilt)
  const a=mesh.vertices
  for(let i=0;i<mesh.count*stride;i+=stride){
    // Rotate the position and normal together.
    for(let j=i;j<=i+3;j+=3){
      const x=original[j],y=original[j+1]-(i===j?4.02:0),z=original[j+2]
      const depth=x*s+z*c
      a[j]=x*c-z*s
      a[j+1]=u*y-v*depth
      a[j+2]=u*depth+v*y
    }
  }
  renderMound(ctx,mesh,{x:320,y:240,scale:69,depth:21,eye:0,side:1,releaseZ:0,detail:true})
}
