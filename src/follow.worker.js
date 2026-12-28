import { Mesh } from './mesh.js'
import { buildPitcher } from './pitcher.js'
import { delivery } from './delivery.js'
import { renderMound } from './moundLight.js'

const mesh=new Mesh()
self.onmessage=async({data})=>{
  try{
    const {index,lens,options}=data
    const p=data.pose??delivery(index/120,options)
    p.handDetail=options.handDetail
    const {image,w,h,left,top,width,height}=renderMound(null,buildPitcher(mesh,p),lens)
    // Keep the supersampling in the render but transfer only a small
    // anti-aliased crop. Cap retained memory even with extreme zoom.
    const ratio=Math.min(lens.dpi*1.25,Math.sqrt(98000/(width*height)))
    const bitmap=await createImageBitmap(image,0,0,w,h,{
      resizeWidth:Math.ceil(width*ratio),resizeHeight:Math.ceil(height*ratio),resizeQuality:'high'
    })
    self.postMessage({job:data.job,index,bitmap,left,top,width,height},[bitmap])
  }catch{self.postMessage({error:true})}
}
