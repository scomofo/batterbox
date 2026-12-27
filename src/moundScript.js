// Original brush lettering. Draw once in shirt space, then sample the
// same artwork on the game's main thread and in the follow-through worker.
let letters
export function shirtInk(samplesPerInch){
  // The print covers about 16 inches across the chest. Use the sample
  // density of the supersampled layer, keeping one level for the full
  // shirt as it bends and rotates to avoid seams between triangles.
  letters??=drawLetters()
  return letters?.[samplesPerInch<6?2:samplesPerInch<12?1:0]
}

function drawLetters(){
  if(!globalThis.Path2D||(!globalThis.OffscreenCanvas&&!globalThis.document))return null
  const canvas=globalThis.OffscreenCanvas?new OffscreenCanvas(256,128):document.createElement('canvas')
  canvas.width=256;canvas.height=128
  const c=canvas.getContext('2d',{willReadFrequently:true})
  if(!c)return null
  c.fillStyle='#fff'
  c.fillRect(0,0,256,128)
  // Brush strokes, crossbar and a tapered return under the word.
  const art=[
    'M19 99 Q35 94 81 22 Q87 12 96 14 L84 88 L69 92 L80 39 Q47 100 19 108Z',
    'M34 77 Q58 65 99 61 L96 67 Q56 74 35 85Z',
    'M124 53 C134 30 97 43 92 73 C88 95 117 91 138 66 L136 60 Q116 81 107 77 C98 72 117 44 118 53 L115 61 Q123 62 124 53Z',
    'M143 61 C173 56 176 26 153 32 C128 40 118 88 153 76 Q170 70 186 46 L183 41 Q145 84 143 61Z M144 55 C159 34 166 38 155 49Z',
    'M168 60 Q182 37 188 24 L200 21 Q194 32 202 45 Q208 52 228 32 L228 40 Q216 54 204 55 Q198 74 178 70 C155 63 187 50 192 53 Q193 50 188 40 L173 63Z M190 58 Q177 59 181 63 Q185 65 190 58Z',
    'M36 110 Q119 74 222 64 L216 77 Q142 78 36 114Z'
  ].map(d=>new Path2D(d))
  c.lineJoin='round'
  for(const [width,color] of [[6,'#be2639'],[2.6,'#fff4da']]){
    c.strokeStyle=color
    c.lineWidth=width
    for(const path of art)c.stroke(path)
  }
  c.fillStyle='#0c2048'
  for(const path of art)c.fill(path,'evenodd')
  // The seam splits the embroidery between the two halves of the jersey.
  c.fillStyle='#fff'
  c.fillRect(127,0,2,128)
  const levels=[c.getImageData(0,0,256,128)]
  for(const w of [128,64]){
    c.drawImage(canvas,0,0,w*2,w,0,0,w,w/2)
    levels.push(c.getImageData(0,0,w,w/2))
  }
  return levels
}

// Filter the four surrounding ink samples in the shirt's own coordinates.
// The white margins leave the existing lighting and folds untouched.
export function applyInk(pixels,at,{width:w,height:h,data},u,v){
  const x=Math.max(0,Math.min(w-1,u*w-.5)),y=Math.max(0,Math.min(h-1,v*h-.5))
  const i=Math.min(w-2,Math.floor(x)),j=Math.min(h-2,Math.floor(y))
  const dx=x-i,dy=y-j
  const a=4*(j*w+i),b=a+4*w
  for(let k=0;k<3;k++){
    const top=data[a+k]*(1-dx)+data[a+4+k]*dx
    const bottom=data[b+k]*(1-dx)+data[b+4+k]*dx
    pixels[at+k]*=(top*(1-dy)+bottom*dy)/255
  }
}
