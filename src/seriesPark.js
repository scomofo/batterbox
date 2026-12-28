// Arlington, October 2020. Keep the open patch of sky above the outfield.
// These girders and the lit glass concourse share the park's panorama grid
// and are cached as part of the still background, including in recordings.
export function arlingtonRoof(c){
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  function beam(x,y,u,v,width,color){
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  const blue='#172238',steel='#51667e',black='#091326'
  c.save()
  c.translate(836,0)
  const glass=c.createLinearGradient(0,187,0,381)
  glass.addColorStop(0,'#203457')
  glass.addColorStop(.8,'#142947aa')
  glass.addColorStop(1,'#2c4671')
  rect(-421,182,842,197,glass)
  const lights=c.createLinearGradient(0,307,0,372)
  lights.addColorStop(0,'#0a172c')
  lights.addColorStop(.68,'#b57951')
  lights.addColorStop(1,'#e6c290')
  rect(-313,314,626,60,lights)
  for(let x=-420;x<=420;x+=20){
    rect(x,190,2,184,'#091a30')
    rect(x+3,190,2,184,'#c6f4ff12')
    for(let y=326;y<373;y+=20){
      rect(x+6,y+1,11,2,'#ffdc99')
      rect(x+9,y,7,2,'#ffffd9')
    }
  }
  for(let y=190;y<=375;y+=23)rect(-420,y,840,3,blue)
  for(let x=-420;x<=420;x+=60){
    rect(x-4,186,8,196,black);rect(x-3,186,1,196,steel)
  }
  rect(-420,307,840,10,black)
  rect(-420,309,840,2,'#89afcb')
  rect(-329,372,658,40,black)
  rect(-329,375,658,3,'#2984b8')
  rect(-260,382,520,18,'#0c1620')
  rect(-157,399,314,42,'#0d1c26')
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    // Perspective of the two roof rails leading to the far crossbeam.
    c.transform(1,-.48,0,1,385,165)
    rect(0,-75,484,80,blue)
    for(let i=0;i<23;i++)rect(22*i,-75,3,79,'#0c182c')
    for(let i=0;i<13;i++){
      const x=37*i
      beam(x,3,x+18,-33,4,steel)
      beam(x+18,-33,x+37,3,4,black)
      rect(x,-40,4,46,black)
      rect(x+4,-4,26,2,'#d7ebff')
    }
    rect(0,-40,465,8,black)
    rect(0,5,465,9,black)
    rect(0,14,465,2,steel)
    c.restore()
  }
  rect(-421,133,842,77,'#0f1d34')
  for(let i=0;i<20;i++){
    const x=-420+42*i
    beam(x,179,x+21,139,6,black)
    beam(x+21,139,x+42,179,6,black)
    beam(x,179,x+21,139,1,steel)
    beam(x+21,139,x+42,179,1,steel)
    rect(x,138,3,43,blue)
    rect(x+5,184,30,3,'#a4c6df')
    rect(x+11,184,18,2,'#faf8da')
  }
  for(const y of [131,176,205]){
    rect(-424,y,848,8,black)
    rect(-424,y,848,1.5,steel)
  }
  for(let x=-420;x<420;x+=60){
    rect(x,179,6,36,black)
    rect(x+9,196,44,3,'#425d7a')
  }
  // Frame the center-field sightline, leaving the pitcher on a dark panel.
  for(let x=-240;x<=240;x+=120){
    rect(x-6,212,12,162,black)
    rect(x-5,212,2,162,steel)
    beam(x,265,x-36,212,5,blue)
    beam(x,265,x+36,212,5,blue)
  }
  rect(-190,250,380,45,black)
  rect(-190,251,380,2,'#669bc1')
  rect(-190,293,380,2,'#33557a')
  c.fillStyle='#e6d6b1'
  c.textAlign='center'
  c.font='800 24px Barlow, sans-serif'
  c.fillText('★     ARLINGTON    ·    2020     ★',0,281,338)
  c.restore()
}
