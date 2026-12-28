// An original closed-roof postseason park. Draw once on the same 1672×941
// panorama grid as the light layer, so the tiers pan with the playing field.
export function createDome(){
  const roof=document.createElement('canvas')
  roof.className='dome'
  roof.width=1672
  roof.height=470
  roof.setAttribute('aria-hidden','true')
  const c=roof.getContext('2d')
  c.translate(836,0)
  let seed=813024
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function rect(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function shade(top,bottom,...colors){
    const g=c.createLinearGradient(0,top,0,bottom)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function line(x,y,u,v,width,color){
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  function glow(x,y,r,bright){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,bright)
    g.addColorStop(.38,'#549dff39')
    g.addColorStop(1,'#2964e900')
    rect(x-r,y-r,2*r,2*r,g)
  }

  // Retain the field, the lower bowl and the dark batter's eye.
  c.beginPath()
  c.moveTo(-836,0)
  c.lineTo(836,0)
  c.lineTo(836,201)
  c.quadraticCurveTo(590,301,355,337)
  c.lineTo(348,401)
  c.lineTo(325,419)
  c.lineTo(151,450)
  c.lineTo(151,402)
  c.lineTo(-151,402)
  c.lineTo(-151,450)
  c.lineTo(-325,419)
  c.lineTo(-348,401)
  c.lineTo(-355,337)
  c.quadraticCurveTo(-590,301,-836,201)
  c.closePath()
  c.clip()
  rect(-836,0,1672,470,shade(0,280,'#17283f','#345475','#304867','#0a1527'))

  // Corrugated panels, radial girders and concentric steel trusses.
  const arc=(x,y)=>y-175*(x/836)**2
  for(let i=-230;i<=230;i++){
    const x=5*i
    const y=arc(x,258)
    const w=i%12===0?6:i%4===0?2:1
    line(x*1.38,-10,x,y,w,w===6?'#091730bb':'#07101e4a')
    line(x*1.38+w,-10,x+w,y,w*.32,'#b6e5ff36')
  }
  function ring(y,width,color){
    c.beginPath()
    c.moveTo(-836,arc(-836,y))
    c.quadraticCurveTo(0,y+175,836,arc(836,y))
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  for(const y of [23,108,171,219]){
    const d=y>170?9:15
    ring(y,d*2,'#09132288')
    for(let x=-836;x<836;x+=d*2){
      const a=arc(x,y),b=arc(x+d,y),e=arc(x+d*2,y)
      line(x,a+d,x+d,b-d,2.5,'#091322')
      line(x+d,b-d,x+d*2,e+d,2.5,'#091322')
      line(x+2,a+d,x+d+2,b-d,1,'#96bcdf88')
    }
    for(const edge of [y-d,y+d]){
      ring(edge,5,'#081a31')
      ring(edge+2,1.3,'#83add6bc')
    }
  }
  // Three tiers. Aisles narrow toward center and separate the sections.
  const seats=['#4478a5','#c4ddf4','#1d518f','#215991','#ededde','#204075','#8d405a','#1d2f50','#6c95b5']
  for(const [top,rows,curve] of [[245,17,1],[322,14,.63],[385,18,.4]]){
    const level=(x,y)=>y-curve*175*(x/836)**2
    for(let x=-836;x<836;x++)rect(x,level(x,top)-5,1,115,'#0b182b')
    // The middle deck fans out along the foul lines to meet the upper deck.
    for(let j=top===322?-23:0;j<rows;j++){
      const y=top+3*j
      for(let x=-836;x<836;x+=2.4+rand()*1.3){
        const row=level(x,y)
        if(j<0&&row<arc(x,318))continue
        if(Math.abs(x%72)<4){
          rect(x,row,3,2,'#59657788')
          continue
        }
        const h=1.2+rand()*2.6
        c.globalAlpha=.42+rand()*.5
        rect(x,row-h,2.35,h,seats[Math.floor(rand()*seats.length)])
        rect(x+.45,row-h-1.2,1.45,1.3,rand()<.45?'#c1a795':'#4b5868')
        c.globalAlpha=1
      }
    }
    for(let x=-836;x<836;x++){
      const y=level(x,top+rows*3)
      rect(x,y,1,18,'#070f20')
      rect(x,y,1,1,'#5380ab')
      rect(x,y+2,1,5,Math.abs(x)%91<78?'#176ace':'#bbe2ff')
      rect(x,y+7,1,1,'#64d2ff')
      if(x%6&&x%19)rect(x,y+12+rand()*2,1,3,rand()>.52?'#ad643a':'#ffce79')
    }
  }
  // Center-field video board and the blue fascia beneath it.
  rect(-183,242,366,123,'#071425')
  rect(-180,245,360,117,'#274464')
  rect(-177,248,354,111,'#030e20')
  rect(-170,254,340,99,shade(254,353,'#143b85','#0e4eae','#07224a'))
  for(let side of [-1,1]){
    rect(side*330-3,334,6,80,'#0a1624')
    rect(side*330-1,334,2,80,'#345272')
    for(let i=0;i<3;i++){
      const x=side*(166-i*14)
      const color=['#64d1ff','#f4fafc','#49a7ef'][i]
      line(x,258,x-side*25,303,6,color)
      line(x,348,x-side*25,303,6,color)
    }
    for(let j=0;j<7;j++){
      const x=side*(187+j*20)
      rect(x-9,332,18,45,'#142038')
      for(let k=0;k<4;k++)rect(x-8,334+k*11,16,7,rand()<.75?'#d197586b':'#8ab9d86b')
    }
  }
  c.textAlign='center'
  c.fillStyle='#bfe8ff'
  c.font='bold 13px sans-serif'
  c.fillText('G A M E   7',0,279)
  c.font='italic 900 44px Barlow, sans-serif'
  c.fillStyle='#fff'
  c.fillText('TORONTO',0,326,220)
  for(let y=254;y<353;y+=3)rect(-170,y,340,1,'#00061944')
  // Keep a dark background behind the release point.
  rect(-151,380,302,2,'#1d3b4d')
  rect(-151,382,302,22,shade(382,404,'#0c2337','#091525'))
  for(let x=-135;x<151;x+=15)rect(x,382,1,22,'#06131f77')
  // Cool pools of light from the fixtures suspended under the roof.
  for(const x of [-794,-634,-477,-310,-144,144,310,477,634,794]){
    const y=arc(x,213)
    const w=44+Math.abs(x)*.045
    c.save()
    c.translate(x,y)
    c.rotate(-Math.atan(x*.0005))
    rect(-w/2-3,-6,w+6,19,'#0c2134')
    c.globalCompositeOperation='lighter'
    glow(0,0,w*1.55,'#9acaff97')
    for(let i=0;i<3;i++){
      for(let j=0;j<w;j+=6){
        rect(j-w/2,i*5-3,4,3.6,'#f4fbff')
      }
    }
    glow(0,3,30,'#d4eeff80')
    c.restore()
  }
  return roof
}
