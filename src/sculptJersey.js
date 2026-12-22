import { pt, mix, lerp } from './mesh.js'

const blue='#20488e'
const navy='#11254c'
const ivory='#f4f2e8'
const scarlet='#c54845'
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Cut of the pullover from the neckline down to the tuck. Distances below
// the shoulder, lateral radius and front-to-back radius in inches. The extra
// rings below the ribs let the fabric gather into the belt.
const rows=[
  [-2.05,2.28,2.35],[-2.15,2.85,2.93],[-2.05,4,3.38],[-1.80,5.7,3.75],
  [-1.37,7.5,4.13],[-.8,8.25,4.62],[0,8.7,5],[.8,8.96,5.49],
  [1.6,9.1,5.82],[2.4,9.14,6.08],[3.15,9.06,6.22],[3.9,8.98,6.33],
  [4.55,8.83,6.4],[5.2,8.66,6.38],[5.8,8.5,6.24],[6.4,8.38,6.12],
  [7,8.2,6.03],[7.6,8.05,5.97],[8.2,7.9,5.9],[8.8,7.77,5.82],
  [9.4,7.64,5.8],[10,7.5,5.76],[10.6,7.36,5.72],[11.2,7.2,5.68],
  [11.8,7.14,5.65],[12.4,7.07,5.62],[12.95,7.05,5.59],[13.5,7,5.59],
  [14,7,5.64],[14.5,7.04,5.63],[14.95,7.05,5.58],[15.4,7.03,5.56],
  [15.82,6.96,5.52],[16.13,6.83,5.45],[16.43,6.59,5.36],[17.3,6.5,5.36],
]

// A cloth valley with a rolled lip to one side, pulled diagonally as the
// shoulders and pelvis turn at different speeds.
function pleat(d) {
  return d*(2.1/(1+d*d)**2)
}

export function sculptJersey(m,p) {
  const {neck,chest,hip,leadShoulder,trailShoulder}=p.world
  const slope=(leadShoulder.y-trailShoulder.y)/15.1
  const twist=p.hips-p.turn
  const sections=rows.map(([y,width,depth])=>{
    const a=clamp(y/17)
    // The shoulder rolls almost level as it reaches the sleeve. A blend by
    // width avoids compressing the raised side when the hitter dips.
    const neckBlend=y<0?1-smooth((width-2.28)/6.42):0
    const axis=lerp(lerp(chest,hip,a),neck,neckBlend)
    axis.y=y<0?chest.y+y:mix(chest.y,hip.y,y/17)
    const angle=mix(p.turn,p.hips,smooth((a-.14)/.86))
    const lean=slope*(1-smooth(a))*mix(1,.53,neckBlend)
    const cap=.46*smooth((width-2.85)/4.65)*(1-smooth((y+1.37)/4))
    return {y,width,depth,axis,lean,cap,co:Math.cos(angle),si:Math.sin(angle)}
  })

  // A single turn around both panels with matched side seams. Both shoulders
  // follow the tilt of the actual joints, while the hem remains horizontal.
  function point(row,side,front,extra=0) {
    const {y,width,depth,axis,lean,cap,co,si}=sections[row]
    const side2=side*side
    const seam=smooth((side2-.65)/.34)
    const vneck=smooth(-y/2)*Math.max(0,front)**7
    const tension=twist*side
    const wrinkle=smooth((y+.5)/3)*(1-smooth((y-15.25)/1.08))
    const pit=side2*(.9+side*.22)
    const diagonal=y+side*(1.8+1.3*twist)-1.6*side2
    const tuck=smooth((y-7)/7)
    // Tension radiates down from the armholes. Only the cloth near
    // the waist bunches up into a series of short, uneven folds.
    const pull=pleat((y-1.4-(1-side2)*7.1+.8*tension)*1.32)
    const drape=(.42*pit*pleat((y-6.3+side2*2.3-.9*tension)*1.24)
      +.28*seam*pull+.19*pleat((diagonal-6.7+4*side2)*1.5)
      -.37*pleat((y-11.3-2.55*side-.8*tension+.66*front)*1.45)
      +.48*pleat((diagonal-12.4+front*.8)*1.48)
      -.42*pleat((y-14.1-1.2*side2+.41*tension+.21*Math.sin(8*side))*1.94)
      +(.15*Math.sin(17*side+4*front+y*.38)+.095*Math.cos(19*front-8*side+y*.93))*tuck)*wrinkle
    const lateral=(width+drape+extra)*side*Math.sqrt(1-lean*lean)*(1+.09*front*front)
    const sag=front>0?.19*Math.cos(2*y+.45)*smooth(y/2)*(1-smooth((y-3)/5)):0
    const across=(depth+drape+extra+sag)*front*(1+.14*side2)
    const q=pt(axis.x+co*across-si*lateral,
      axis.y+side*width*lean+vneck*1.05-cap*side2,axis.z+si*across+co*lateral)
    // The trapezius rises into the collar on the high side of the swing.
    // Fill out the yoke here instead of leaving a valley beside the neck.
    const trap=(1-smooth((width-3)/5.5))*(1-smooth((y+1.8)/3.5))
    q.y-=trap*(.33+2.9*Math.max(0,-lean*side))
    const underarm=(1-smooth((y-3)/5))*seam
    q.tint=1+.63*drape-.26*underarm-.12*seam-.23*smooth((y-14)/2.7)
    return q
  }

  for(const face of [-1,1]){
    m.grid(42,rows.length-1,(u,v)=>{
      const theta=(u-.5)*Math.PI
      const i=Math.round(v*(rows.length-1))
      const q=point(i,face*Math.sin(theta),face*Math.cos(theta))
      // The neck & shoulder cap get very little texture area. The remaining
      // panel maps by height so the numbers do not stretch over the folds.
      q.uv=[u,.012+(rows[i][0]+2.15)*.0245+(face===1?.5:0)]
      return q
    },blue,'cloth',false)
  }

  // The compression layer starts inside the neck and flares into the
  // trapezius, closing the inside of the neckline even as the head turns.
  const inset=[[-.89,1.91],[-.78,2.39],[-.61,2.52],[-.1,2.59],[.8,2.94],[1.75,3.13]]
  m.grid(24,inset.length-1,(u,v)=>{
    const [height,radius]=inset[Math.round(v*(inset.length-1))]
    const t=u*Math.PI*2
    return pt(neck.x+radius*Math.cos(t),neck.y+height,neck.z+radius*Math.sin(t))
  },'#14274a')

  // Knit band sits above the shoulder cloth, wrapping into the V at front.
  function collar(u,v) {
    const theta=u*Math.PI*2
    const side=Math.sin(theta),front=Math.cos(theta)
    const q=point(0,side,front,v*.52)
    q.y-=.06+.18*Math.sin(v*Math.PI)+.07*v
    return q
  }
  m.grid(32,5,collar,navy)
  const edge=Array.from({length:33},(_,i)=>collar(i/32,.76))
  m.line(edge,.053,ivory)
  for(const row of [8,12,17,22,27,32]){
    m.ball(point(row,0,1,.06),.13,.13,.13,'#c2ceda','leather',null,6)
  }
}

// The atlas contains only surface graphics. The same cloth lighting,
// creases and cast shadows therefore fall across the sewn-on numerals.
export function jerseyMap(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=1280
  const c=canvas.getContext('2d')
  c.scale(2,2)
  function seam(d,base='#0a1b43a0',edge='#dceaff4d',width=3){
    const path=new Path2D(d)
    c.lineWidth=width
    c.strokeStyle=base
    c.stroke(path)
    c.lineWidth=1
    c.strokeStyle=edge
    c.setLineDash([3,1])
    c.stroke(path)
    c.setLineDash([])
  }
  function number(x,y,w,h){
    // Varsity twill, with a cut-out in the four.
    const digits=new Path2D('M0 25V10L10 0H40L50 10V39L16 74V85H34V73H50V100H0V68L34 33V15H16V25Z M91 0H108V63H115V78H108V100H92V78H58V62Z M92 28L74 63H92Z')
    c.save()
    c.translate(x-w/2,y)
    c.scale(w/115,h/100)
    for(const [width,shade] of [[8,'#091533'],[4.3,scarlet]]){
      c.strokeStyle=shade
      c.lineWidth=width
      c.stroke(digits)
    }
    c.fillStyle=ivory
    c.fill(digits,'evenodd')
    c.setLineDash([1.4,.85])
    c.lineWidth=.9
    c.strokeStyle='#aaa8a3'
    c.stroke(digits)
    c.restore()
  }
  // Underarm gussets and double stitching continue over both panels.
  for(const y of [0,256]){
    for(const side of [1,-1]){
      c.save()
      c.translate(side===1?0:512,y)
      c.scale(side,1)
      c.fillStyle='#061c493e'
      c.fill(new Path2D('M0 6H72Q64 78 22 102L34 252H0Z'))
      seam('M72 6Q64 78 22 102L34 252')
      seam('M66 6Q57 76 17 100L28 252')
      c.restore()
    }
  }
  seam('M59 44Q256 60 453 44')
  c.fillStyle=ivory
  c.fillRect(240,16,32,11)
  c.fillStyle=scarlet
  c.fillRect(241,17,14,9)
  c.fillStyle=blue
  c.fillRect(257,17,14,9)
  c.font='700 29px "Barlow Condensed",sans-serif'
  c.textAlign='center'
  for(const [i,letter] of [...'BATTERBOX'].entries()){
    const offset=(i-4)*27
    c.save()
    c.translate(256+offset,79+offset*offset*.00087)
    c.rotate(offset*.00165)
    c.scale(1.41,1.02)
    c.fillStyle=navy
    c.fillText(letter,0,2)
    c.fillStyle=ivory
    c.fillText(letter,0,0)
    c.restore()
  }
  number(256,98,245,109)

  // Button placket, chest monogram and small front number.
  seam('M246 272V506M266 272V506')
  seam('M257 272V506',navy,scarlet,5)
  c.fillStyle=ivory
  c.fillRect(253,272,2,234)
  c.save()
  c.translate(162,357)
  c.scale(1.54,1)
  c.font='italic 900 49px Barlow,sans-serif'
  c.strokeStyle=navy
  c.lineWidth=6
  c.strokeText('BB',0,0)
  c.fillStyle=scarlet
  c.fillText('BB',0,3)
  c.fillStyle=ivory
  c.fillText('BB',0,0)
  c.restore()
  number(339,374,101,46)
  // The lower strip of the atlas is a stitched, raised sleeve badge.
  c.save()
  c.translate(256,576)
  c.scale(3.84,.91)
  sleeveBadge(c)
  c.restore()
  return canvas
}

// The badge is symmetric so it reads from either box in both renderers.
export function sleeveBadge(c){
  const shield=new Path2D('M0 -57 L49 -39 L46 14 Q38 39 0 60 Q-38 39 -46 14 L-49 -39Z')
  c.lineJoin='round'
  c.lineWidth=8
  c.strokeStyle='#091738'
  c.stroke(shield)
  c.fillStyle=navy
  c.fill(shield)
  c.strokeStyle=ivory
  c.lineWidth=4
  c.stroke(shield)
  c.strokeStyle='#dd5643'
  c.lineWidth=6
  c.stroke(new Path2D('M-37 9Q-30 31 0 47Q30 31 37 9'))
  c.fillStyle=ivory
  c.fill(new Path2D('M0 -39L8 -16L34 -16L13 -1L21 23L0 8L-21 23L-13 -1L-34 -16L-8 -16Z'))
}
