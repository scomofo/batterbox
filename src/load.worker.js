// On slower renderers, prepare the hitter's stride during the windup.
// The ball itself always uses the current pitch clock on the main thread.
import { makeRenderer } from './player3d.js'
import { hitterPose } from './hitterPose.js'

let canvas, render
self.onmessage=({data})=>{
  if(data.maps){
    canvas=new OffscreenCanvas(1,1)
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false})
    if(!gl)throw Error('Offscreen WebGL unavailable')
    render=makeRenderer(gl,data.maps)
    data.maps.forEach(image=>image.close())
    return
  }
  const {index,count,duration,y,batter,boxIn,boxUp,scale}=data
  const t=duration*index/count
  const pose=hitterPose({pitch:{duration,target:{y}},settings:{batter,boxIn,boxUp},t})
  const frame=render(null,pose,scale)
  if(!frame)throw Error('Stride renderer unavailable')
  const image=canvas.transferToImageBitmap()
  self.postMessage({frame,image,index},[image])
}
