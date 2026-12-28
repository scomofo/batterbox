import { samePlayer,playerDefaults } from './playerStyle.js'
import { grip,wood } from './batProfile.js'
import { Mesh,stride,basis,pt,sub,unit,add } from './mesh.js'
import { sculptHead } from './sculptHead.js'
import { sculptJersey, jerseyMap } from './sculptJersey.js'
import { sculptArms } from './sculptArms.js'
import { sculptLegs } from './sculptLegs.js'
import { playerSurface } from './playerSurface.js'
import { depthVertex,depthFragment,playerVertex,playerFragment } from './stadiumLight.js'

function brand(){
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=1024
  const c=canvas.getContext('2d')
  c.translate(128,796)
  c.scale(-1,1)
  c.rotate(-Math.PI/2)
  c.fillStyle='#371806'
  c.textAlign='center'
  c.font='italic 900 33px Barlow,sans-serif'
  c.fillText('BATTERBOX',0,5,155)
  c.font='bold 11px sans-serif'
  c.fillText('PRO MAPLE   •   33',0,20)
  return canvas
}

function sculptBat(m,p){
  const {knob,tip}=p.world
  const axis=unit(sub(tip,knob))
  const [a,b]=basis(axis,pt(0,1,0))
  function lathe(rows,color,material){
    m.grid(24,rows.length-1,(u,v)=>{
      const [offset,r]=rows[Math.round(v*(rows.length-1))]
      // The grain and barrel stamp rotate with the gloves.
      // Clock the stamp toward the plate camera in the loaded stance.
      // An integer number of facets preserves the barrel's silhouette.
      const angle=2*Math.PI*(u-.5+9/24)-1.57-p.batRoll
      const q=add(add(add(knob,axis,offset),a,r*Math.cos(angle)),b,r*Math.sin(angle))
      q.uv=[u,offset/33]
      if(offset>32.25&&r<.9)q.tint=.57
      return q
    },color,material,false)
  }
  lathe(grip,'#211e21','rubber')
  m.barrelStart=m.elements
  lathe(wood,p.style.finish.wood,'wood')
  m.barrelCount=m.elements-m.barrelStart
  m.tube(add(knob,axis,8.18),add(knob,axis,8.46),.526,.526,'#bb9d69','metal',14)
}

export function buildPlayer(m,p){
  m.clear()
  sculptLegs(m,p)
  sculptJersey(m,p)
  sculptHead(m,p)
  sculptArms(m,p)
  sculptBat(m,p)
  return m
}

function program(gl,vs,fs,uniforms){
  const handle=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(handle,s)
    gl.deleteShader(s)
  }
  gl.linkProgram(handle)
  if(!gl.getProgramParameter(handle,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(handle))
  const out={handle}
  for(const key of uniforms)out[key]=gl.getUniformLocation(handle,key)
  return out
}

// The Performance and worker paths keep a 512px pair of shadow maps.
// Size the cropped color pass in pixels per inch, bounded for tall and
// high-DPI displays. Detail can spend more on a clean final downsample.
export function playerSampling(scale,dpr,msaa,detail,limited){
  const samples=detail?(msaa?1.75:2):(msaa?1.2:1.55)
  const density=Math.min(detail?22:18,scale*Math.max(dpr,samples))
  return {density:limited?Math.min(8,density):density,shadow:detail?1024:512}
}
function texture(gl,i){
  gl.activeTexture(gl.TEXTURE0+i)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
}
export const playerMaps=number=>[jerseyMap(number),brand()]
let slowFrames=0
export const slowRenderer=()=>slowFrames>=6
export function makeRenderer(gl,maps=playerMaps(),number=playerDefaults.jerseyNumber){
  const m=new Mesh()
  // Multisampling already covers narrow edges. Keep a little extra
  // resolution for lettering, or supersample more if MSAA is unavailable.
  const msaa=gl.getContextAttributes()?.antialias
  const joints=['head','chest','waist','elbowA','elbowB','grip','kneeA','kneeB']
  const surface=program(gl,playerVertex,playerFragment,['box','jersey','barrel','depth','detail','side','night',
    'exposure','knobDelta','tipDelta','finePass',...joints])
  const shadow=program(gl,depthVertex,depthFragment,['side','sunPass','night'])
  gl.useProgram(surface.handle)
  const anisotropic=gl.getExtension('EXT_texture_filter_anisotropic')
  function upload(map){
    // Filter translucent stitching in premultiplied space. ImageBitmaps
    // supplied to a worker are premultiplied at creation by default.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  for(const [index,name,map] of [[0,'jersey',maps[0]],[1,'barrel',maps[1]]]){
    texture(gl,index)
    // Filter inside each mip level too. Nearest texels make thin
    // lettering shimmer as the shoulders turn through a swing.
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    // Keep the narrow strokes legible when the back is nearly edge-on.
    if(anisotropic)gl.texParameterf(gl.TEXTURE_2D,anisotropic.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4,gl.getParameter(anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    upload(map)
    gl.uniform1i(surface[name],index)
  }
  // Keep the material detail mipmapped. At game distance the entire
  // stitch can fit inside one pixel, especially during a stride.
  const size=128
  texture(gl,3)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,playerSurface(size))
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(surface.detail,3)
  texture(gl,2)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  let shadowSize=512
  function allocateShadow(size){
    // Unit 2 remains bound to this depth atlas throughout the draw loop.
    gl.activeTexture(gl.TEXTURE2)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,2*size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
    shadowSize=size
  }
  allocateShadow(shadowSize)
  gl.uniform1i(surface.depth,2)
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,m.vertices.byteLength,gl.DYNAMIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices.byteLength,gl.DYNAMIC_DRAW)
  let offset=0
  for(const [i,n] of [3,3,3,1,2].entries()){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,4*stride,offset)
    offset+=4*n
  }
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  let last
  function composite(c,{x0,y0,w,h,density}){
    c.drawImage(gl.canvas,0,gl.canvas.height-h,w,h,x0/density,y0/density,w/density,h/density)
    return true
  }
  // The main WebGL canvas preserves its last draw. While a slow worker
  // starts, reuse only a planted stance from the same batter's box.
  // The destination context already applies the current camera scale.
  draw.stance=(c,settings)=>{
    const {batter,boxIn,boxUp,lights,stance='Balanced'}=settings
    if(!last||last.night!==(lights==='Floodlights')||gl.isContextLost())return false
    const p=last.pose
    return samePlayer(p.style,settings)&&p.tau===-.12&&!p.lift&&!p.stride&&p.mirror===(batter==='L')&&
      p.boxIn===boxIn&&p.boxUp===boxUp&&p.stance===stance&&composite(c,last)
  }
  function draw(c,p,scale,previous){
    if(gl.isContextLost())return false
    // While holding the finish, reuse the layer until the head turns
    // enough to move the tip of the visor by about half a pixel.
    const side=p.mirror?-1:1,night=!!p.night
    const detail=!!p.detail&&!p.fast
    if(last&&last.detail===detail&&night===last.night&&side===last.side&&scale===last.scale&&p.tau===.51&&last.pose.tau===.51&&
      Math.hypot(p.look-last.pose.look,p.tilt-last.pose.tilt)*scale<.065&&
      p.head.y===last.pose.head.y&&samePlayer(last.pose.style,p.style)&&p.boxIn===last.pose.boxIn&&p.boxUp===last.pose.boxUp)return composite(c,last)
    const start=performance.now()
    if(number!==p.style.jerseyNumber){
      // Reuse the texture object. A personalized number is painted once
      // per selection, never per stride or per sampled replay frame.
      gl.activeTexture(gl.TEXTURE0)
      upload(jerseyMap(p.style.jerseyNumber))
      number=p.style.jerseyNumber
      gl.activeTexture(gl.TEXTURE2)
    }
    buildPlayer(m,p)
    // Supersample cloth and lettering as well as the silhouette. Drop
    // back to a smaller layer on browsers doing the rendering in software.
    const limited=!detail&&(p.fast||slowFrames>=6)&&p.tau!==0
    const samples=playerSampling(scale,globalThis.devicePixelRatio||1,msaa,detail,limited)
    const density=c?samples.density:scale
    if(shadowSize!==samples.shadow)allocateShadow(samples.shadow)
    const pad=previous?Math.ceil(Math.min(4.5,Math.hypot(previous.tip.x-p.tip.x,previous.tip.y-p.tip.y))*density)+2:2
    const x0=Math.floor(m.left*density)-pad,y0=Math.floor(m.top*density)-pad
    const w=Math.ceil(m.right*density)-x0+pad,h=Math.ceil(m.bottom*density)-y0+pad
    if(w>gl.canvas.width)gl.canvas.width=Math.ceil(w/256)*256
    if(h>gl.canvas.height)gl.canvas.height=Math.ceil(h/256)*256
    gl.bufferSubData(gl.ARRAY_BUFFER,0,m.vertices,0,m.count*stride)
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,m.indices,0,m.elements)
    gl.useProgram(shadow.handle)
    gl.uniform1f(shadow.side,side)
    gl.uniform1i(shadow.night,night)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    // The second view follows the low sun or the outfield light bank.
    // Both shadow maps still fit in the same atlas.
    for(let pass=0;pass<2;pass++){
      gl.viewport(pass*shadowSize,0,shadowSize,shadowSize)
      gl.uniform1i(shadow.sunPass,pass)
      gl.drawElements(gl.TRIANGLES,m.elements,gl.UNSIGNED_SHORT,0)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.useProgram(surface.handle)
    gl.uniform1f(surface.side,side)
    gl.uniform1i(surface.night,night)
    gl.uniform1i(surface.finePass,detail)
    gl.uniform4f(surface.box,(x0+w*.5)/density,(y0+h*.5)/density,2*density/w,-2*density/h)
    const body=p.world
    const points=[body.head,body.chest,body.hip,body.leadElbow,body.trailElbow,body.leadHand,
      body.leadKnee,body.pivotKnee]
    for(let i=0;i<points.length;i++){
      const q=points[i]
      gl.uniform3f(surface[joints[i]],q.x,q.y,q.z)
    }
    gl.viewport(0,0,w,h)
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
    gl.drawElements(gl.TRIANGLES,m.elements,gl.UNSIGNED_SHORT,0)
    if(previous){
      // Sweep only the maple. Keep the depth buffer from the main pass
      // so the blur disappears behind the player's shoulders and gloves.
      const delta=(key)=>{
        const d=sub(previous.world[key],body[key])
        gl.uniform3f(surface[key+'Delta'],d.x,d.y,d.z)
      }
      delta('knob')
      delta('tip')
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      for(let i=5;i>=1;i--){
        gl.uniform1f(surface.exposure,i/5)
        gl.drawElements(gl.TRIANGLES,m.barrelCount,gl.UNSIGNED_SHORT,m.barrelStart*2)
      }
      gl.uniform1f(surface.exposure,0)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
    }
    if(!c)return {x0,y0,w,h,density}
    last={pose:p,scale,side,night,detail,x0,y0,w,h,density}
    composite(c,last)
    if(slowFrames<6){
      // A synchronous draw that lasts an entire fastball flight needs
      // the pose cache immediately. Brief stalls still need to repeat.
      const ms=performance.now()-start
      slowFrames=ms>=350?6:Math.max(0,slowFrames+(ms>180?3:ms>30?1:-1))
    }
    return true
  }
  return draw
}

export function drawStance(c,settings){
  return render?.stance(c,settings)??false
}

// WebGL is an enhancement. When it is unavailable or the browser reclaims
// the context, the existing Canvas2D renderer still follows the same pose.
let render
export function drawPlayer3d(c,p,scale,previous){
  if(render===undefined){
    render=null
    const layer=document.createElement('canvas')
    const gl=layer.getContext('webgl2',{alpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:true})
    if(gl){
      layer.addEventListener('webglcontextlost',e=>e.preventDefault())
      const number=p.style.jerseyNumber
      const init=()=>{
        try{render=makeRenderer(gl,playerMaps(number),number)}
        catch(error){render=null;console.warn('Using the canvas hitter',error)}
      }
      layer.addEventListener('webglcontextrestored',init)
      init()
    }
  }
  return render?.(c,p,scale,previous)??false
}
