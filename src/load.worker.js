// On slower renderers, prepare the hitter's stride during the windup.
// The ball itself always uses the current pitch clock on the main thread.
import { makeRenderer } from './player3d.js'
import { hitterPose } from './hitterPose.js'

let canvas, render
self.onmessage=({data})=>{
  if(data.maps){
    canvas=new OffscreenCanvas(1,1)
    // The worker only runs after the main renderer has missed deadlines.
    // Keep filtered jersey textures here without a second multisample buffer.
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false})
    if(!gl)throw Error('Offscreen WebGL unavailable')
    render=makeRenderer(gl,data.maps,data.number)
    data.maps.forEach(image=>image.close())
    return
  }
  const {t,duration,sight,batter,boxIn,boxUp,scale,stance,idleTime}=data
  const pose=hitterPose({pitch:{duration},sight,settings:{...data.player,batter,boxIn,boxUp,stance},t},idleTime)
  pose.night=data.lights==='Floodlights'
  const frame=render(null,pose,scale)
  if(!frame)throw Error('Stride renderer unavailable')
  const image=canvas.transferToImageBitmap()
  self.postMessage({frame,image,t,idleTime},[image])
}
