// The harbor replaces the sky and upper deck above the existing playing field.
// All landmarks use the same 1672 x 941 panorama as the game camera.
export function randomStream(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// Multi-scale noise for the clouds. Bake it once, when the park is selected.
function clouds(c,night){
  const rand=randomStream(98212)
  const values=Float32Array.from({length:65536},rand)
  function noise(x,y){
    const i=Math.floor(x)+256*Math.floor(y)
    const dx=x-Math.floor(x),dy=y-Math.floor(y)
    const u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy)
    const a=values[i]*(1-u)+values[i+1]*u
    const b=values[i+256]*(1-u)+values[i+257]*u
    return a+(b-a)*v
  }
  const sky=document.createElement('canvas')
  sky.width=836
  sky.height=154
  const g=sky.getContext('2d')
  const pixels=g.createImageData(836,154)
  const tint=night?[113,152,205]:[255,191,155]
  for(let y=0,i=0;y<154;y++){
    for(let x=0;x<836;x++,i+=4){
      const v=y*.024+x*.0015+2
      const u=x*.009+noise(x*.004,v)*.7
      const f=noise(u,v)+noise(2*u,2*v)*.5+noise(5*u,5*v)*.24+
              noise(12*u,12*v)*.13+noise(22*u,22*v)*.066+noise(28*u,28*v)*.035
      const alpha=Math.max(0,Math.min(1,(f-.94)*2.35))
      const lit=1-alpha*(night?.5:.37)
      pixels.data[i]=tint[0]*lit
      pixels.data[i+1]=tint[1]*lit
      pixels.data[i+2]=tint[2]*(night?lit:1)
      pixels.data[i+3]=alpha*(night?95:165)
    }
  }
  g.putImageData(pixels,0,0)
  c.drawImage(sky,0,0,1672,308)
}

export function paintHarbor(c,night){
  c.save()
  const rand=randomStream(71)
  const rect=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const line=(x,y,u,v,w,color)=>{
    c.strokeStyle=color
    c.lineWidth=w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.stroke()
  }
  const glow=(x,y,r,color)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color)
    g.addColorStop(1,'transparent')
    rect(x-r,y-r,2*r,2*r,g)
  }
  const fill=(y,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    rect(0,y,1672,h,g)
  }
  // Last light off the bay, or a cool coastal night under the towers.
  if(night){
    fill(0,308,'#05203e','#0d3965','#235782','#ae7791')
    for(let i=0;i<380;i++)rect(rand()*1672,rand()*217,1.4,1.4,'#eefbff91')
  }else fill(0,308,'#206388','#65a7bd','#ffaf85','#ffdf97')
  clouds(c,night)
  const sunX=1171,sunY=night?132:217
  glow(sunX,sunY,night?116:253,night?'#c2f4ff9e':'#ffea9e')
  glow(sunX,sunY,night?37:92,'#ffffd9c9')
  c.beginPath()
  c.arc(sunX,sunY,night?16:27,0,Math.PI*2)
  c.fillStyle=night?'#e7faff':'#fffedc'
  c.fill()
  for(let row=0;row<3;row++){
    const hill=night?['#496187','#264a6b','#173353']:['#c78b89','#a37980','#72647a']
    let jitter=0
    for(let x=0;x<1672;x++){
      jitter=jitter*.97+rand()-.5
      const ridge=234+row*24+Math.sin(x*.011+row*3)*11+Math.sin(x*.021+row*6)*6+Math.sin(x*.05)*3+jitter
      rect(x,ridge,1,309-ridge,hill[row])
    }
  }
  // A mix of distant apartments, stepped towers and illuminated offices.
  for(let x=0;x<1672;){
    const height=11+rand()*20+Math.pow(rand(),2)*(116*Math.exp(-(((x-1320)/126)**2))+
      79*Math.exp(-(((x-587)/134)**2)))
    const y=307-height,w=8+Math.round(rand()*25)
    const wall=night?'#102a45':'#564760'
    rect(x,y,w,height,wall)
    rect(x+1,y+1,w*.24,height-1,night?'#295077':'#ac7171')
    rect(x+w*.3,y-4,w*.6,4,wall)
    if(height>66){
      rect(x+w*.6,y-17,1.5,14,wall)
      rect(x+w*.6,y-17,1.5,2,'#ff7654')
    }
    for(let u=2;u<w-2;u+=4)for(let v=y+3;v<303;v+=5){
      if(rand()<(night?.38:.19))rect(x+u,v,2,2,rand()<.73?'#ffdf9b':'#99eaff')
    }
    x+=w+rand()*4
  }
  // A suspension span beyond the right-field ferry terminal.
  const pier=night?'#702e42':'#943b3b', edge=night?'#ff8753':'#ffb263'
  const deck=x=>241+Math.abs(x-770)*.045
  const cable=x=>x<390?105+(390-x)*.44:x>1090?105+(x-1090)*.39:213-108*((x-740)/350)**2
  for(const shift of [0,11]){
    c.beginPath()
    c.moveTo(0,cable(0)+shift)
    for(let x=0;x<=1672;x+=4)c.lineTo(x,cable(x)+shift)
    c.strokeStyle=shift?pier:edge
    c.lineWidth=shift?2:3
    c.stroke()
  }
  for(let x=0;x<1672;x+=13){
    const y=deck(x)
    if(cable(x)<y)line(x,cable(x),x,y,1,night?'#cb614c':'#b44e40')
    line(x,y,x+14,y,11,pier)
    line(x,y-5,x+14,y-5,2,edge)
    line(x,y+4,x+14,y+4,2,'#1f2037')
    line(x,y-3,x+13,y+3,1,'#241e36a8')
    rect(x,y-8,2,3,'#fff5c5')
    if(x%39===0)glow(x,y-7,7,'#ffb765ad')
  }
  for(const x of [390,1090]){
    for(const dx of [-17,8]){
      // Receding beams lend depth to the paired suspension towers.
      rect(x+dx-7,105,10,202,night?'#431c37':'#693343')
      for(let j=0;j<10;j++)line(x+dx-7,105+j*19,x+dx+3,98+j*19,2,pier)
    }
    for(let j=0;j<5;j++){
      const y=123+35*j
      rect(x-13,y,26,6,pier)
      rect(x-13,y,26,1.3,edge)
    }
    for(const dx of [-17,8]){
      rect(x+dx,98,10,214,pier)
      rect(x+dx,98,3,214,edge)
      rect(x+dx+3,90,5,8,pier)
      rect(x+dx+4,87,3,3,'#ff6441')
      glow(x+dx+5,88,8,'#ff5d39cc')
    }
    rect(x-23,300,48,12,'#1e3043')
  }
  // Broken reflections stretch toward home. Use the nearest landmark's
  // hue and shorten the ripples toward the far side of the harbor.
  fill(307,120,...(night?['#153b5c','#0b2e48','#092640']:['#668e9d','#317b91','#1b455a']))
  for(let i=0;i<10500;i++){
    const x=rand()*1672,v=rand(),w=1+v*14
    const sun=Math.abs(x-sunX)<10+rand()*(30+v*104)
    const red=Math.abs(x-390)<20||Math.abs(x-1090)<20
    rect(x,307+v*120,w,.6+rand()*.8,sun?(night?'#dbfaff88':'#fff3b6be'):
      red?'#bc594773':rand()<.1?'#ffb67873':rand()<.45?'#04152b40':'#78b5c548')
  }
  for(let x=0;x<1672;x+=5){
    if(rand()<.5)continue
    const color=rand()<.76?'#ffcc87':'#6feafa'
    rect(x,304+rand()*3,2,1.6,color)
    if(rand()<.28)glow(x,305,5,color+'83')
    for(let j=0;j<10;j++)rect(x+(rand()-.5)*5,309+rand()*25,2,rand()*3,color+'30')
  }
  for(const [x,y,k] of [[612,366,1],[1010,334,.67],[547,334,.53],[1158,359,.7]]){
    line(x-4*k,y-35*k,x-4*k,y,1.5,'#17334c')
    for(const side of [-1,1]){
      c.fillStyle=side<0?'#ebceb8':'#fff7e1'
      c.beginPath()
      c.moveTo(x-4*k,y-33*k)
      c.lineTo(x-4*k+side*k,y-6*k)
      c.lineTo(x-4*k+side*13*k,y-6*k)
      c.fill()
    }
    line(x-16*k,y,x+12*k,y,k*4,'#102c47')
    line(x-31*k,y+3,x+10*k,y+3,k,'#d7edf5')
  }
  // Cantilevered canopy and light banks frame both foul lines.
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(1672,0);c.scale(-1,1)}
    for(const x of [52,204]){
      rect(x,129,12,198,'#162b40')
      rect(x+3,129,3,198,'#436080')
      for(let j=0;j<6;j++)line(x,147+22*j,x+12,170+22*j,2,'#67839d')
    }
    c.save()
    c.translate(32,85)
    c.rotate(.27)
    rect(0,0,207,54,'#142537')
    rect(3,3,201,48,'#335779')
    for(let x=9;x<205;x+=10)for(let y=9;y<50;y+=10){
      c.fillStyle='#fffee9'
      c.beginPath()
      c.arc(x,y,3.8,0,Math.PI*2)
      c.fill()
    }
    c.globalCompositeOperation='lighter'
    for(let x=22;x<208;x+=41){
      glow(x,28,91,'#94c9fe90')
      glow(x,28,35,'#e6f7ff8a')
    }
    c.restore()
    const lip=x=>187+.35*x-.000145*x*x
    for(let x=0;x<490;x++){
      const top=lip(x)
      rect(x,top,1,427-top,'#0d2236')
      rect(x,top,1,4,'#4a8695')
      rect(x,top+4,1,2,'#94d7c9')
      if(x%51===0){
        line(x,top,x-60,top+60,3,'#344655')
        line(x,top+6,x-36,top-3,1,'#3f5260')
      }
      if(x%13<10)rect(x,top+25,1,3,'#e59d53')
      if(x%13<9)rect(x,top+32,1,9,rand()>.5?'#ae654178':'#173954')
    }
    for(let i=0;i<9000;i++){
      const x=rand()*489,y=lip(x)+43+rand()*(355-lip(x))
      if(x%67<6){
        rect(x,y,2,.8,'#8d9baf80')
        continue
      }
      rect(x,y,2.4,2.7,['#204b64','#283252','#608688','#8b6258','#d9b08d','#152e47'][Math.floor(rand()*6)])
      rect(x+.5,y-1.4,1.4,1.4,rand()<.5?'#b7887199':'#c2d4ea88')
    }
    for(let x=0;x<490;x++){
      const y=310+Math.sin(x*.003)*67
      rect(x,y,1,15,'#071b2d')
      rect(x,y+1,1,6,x%54>8?'#007d8b':'#cafbee')
      rect(x,y+7,1,1,'#bbfffe')
      if(x%16<13)rect(x,y+12,1,2,'#f3b75799')
    }
    for(let x=0;x<490;x+=18){
      rect(x,400,16,11,'#18293d')
      rect(x+1,401,14,7,rand()<.6?'#ce83457b':'#aadfff4b')
    }
    // Sloping end of the deck and a rolled steel rim above the water.
    c.beginPath()
    c.moveTo(489,lip(489))
    c.bezierCurveTo(466,373,497,370,533,410)
    c.lineTo(480,410)
    c.fillStyle='#162639'
    c.fill()
    line(489,lip(489),482,357,2,'#6c98a5')
    line(482,357,532,411,2,'#6c98a5')
    for(const x of [18,212,372]){
      glow(x,lip(x)+27,29,'#ffa7554d')
      rect(x-3,lip(x)+26,7,1.5,'#fffeb6')
    }
    c.restore()
  }
  // Front rail, bleachers and the dark screen in the hitter's sightline.
  fill(412,37,'#183748','#0a2035')
  for(let i=0;i<13700;i++){
    const x=rand()*1672,y=419+rand()*26
    if(x%83<5)continue
    rect(x,y,3,4,['#32647e','#593a40','#a8947a','#295378','#152e47'][Math.floor(rand()*5)])
  }
  rect(0,418,1672,29,night?'#00172e79':'#00213558')
  rect(0,410,1672,2,'#eaba6c')
  rect(0,447,1672,4,'#ffbd60')
  rect(685,361,302,90,'#0c2130')
  for(let x=688;x<987;x+=14)rect(x,362,1,88,'#081826')
  c.restore()
}
