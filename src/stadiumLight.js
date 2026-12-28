// Inch coordinates match the hitter's joints. Clip W is the distance to
// the eye, normalized to one at the plate. Depth testing lets the barrel,
// gloves and sleeves pass behind one another without swapping 2D layers.
const sideBank=`
uniform float side;
vec3 stadiumFill(){return normalize(vec3(.96*side,-.8,.58));}`
const lightSpace=`
${sideBank}
uniform bool night;
vec3 stadiumKey(){return normalize(vec3(-.82*side,-1.,-.52));}
vec3 stadiumRim(){return normalize(vec3(-1.*side,night?-1.:-.34,.85));}
vec3 shadowPoint(vec3 p,bool sunPass) {
  vec3 k=sunPass?stadiumRim():stadiumKey(),r=normalize(cross(k,vec3(0,1,0)));
  vec3 q=p-vec3(-32,-7,0);
  return vec3(dot(q,r),dot(q,cross(r,k)),-dot(q,k))/51.;
}`
export const depthVertex=`#version 300 es
layout(location=0) in vec3 point;
${lightSpace}
uniform bool sunPass;
void main(){gl_Position=vec4(shadowPoint(point,sunPass),1.);}`
export const depthFragment=`#version 300 es
precision highp float;
void main(){}`
export const playerVertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in float surface;
layout(location=4) in vec2 tex;
${sideBank}
uniform vec4 box;
uniform float exposure;
uniform vec3 knobDelta,tipDelta;
uniform vec3 head,chest,waist,elbowA,elbowB,grip,kneeA,kneeB;
out vec3 world,n,base;
centroid out vec2 uv;
out float ambientVisibility,bankVisibility;
flat out int mat;
// Broad joint occlusion varies gradually across a panel. Evaluate it
// once per vertex and interpolate in perspective, leaving crisp cast
// shadows and material highlights for the per-pixel lighting pass.
float occlusion(vec3 p,float r,vec3 N){
  vec3 delta=p-world;
  float inv=inversesqrt(dot(delta,delta)+.05);
  return clamp(r*r*inv*inv,0.,1.)*clamp(dot(delta,N)*inv+.3,0.,1.);
}
float ambientAt(vec3 N){
  if(dot(vec3(0,-16,-112)-world,N)<0.)N=-N;
  float occ=occlusion(head,4.65,N)+occlusion(chest,7.3,N)+occlusion(waist,6.3,N)
    +occlusion(elbowA,2.45,N)+occlusion(elbowB,2.45,N)+occlusion(grip,2.4,N);
  occ+=occlusion(mix(elbowA,grip,.48),2.05,N)+occlusion(mix(elbowB,grip,.48),2.05,N);
  if(world.y>waist.y-5.){
    float lower=occlusion(mix(waist,kneeA,.63),3.72,N)+occlusion(mix(waist,kneeB,.63),3.72,N)
      +occlusion(kneeA,2.81,N)+occlusion(kneeB,2.81,N);
    occ+=.8*lower*smoothstep(-5.,5.,world.y-waist.y);
  }
  return clamp(1.-.69*occ,.22,1.)*(1.-smoothstep(19.,26.2,world.y)*.39);
}
// Soft shadows from the wide row of lamps above the opposite dugout.
// Project the moving head and arms toward the bank. The farther a
// blocker is from the shirt, the more of the row remains visible.
float blocker(vec3 center,float radius,vec3 L){
  vec3 d=center-world;
  float forward=dot(d,L);
  float width=.63+.23*max(0.,forward);
  float range=length(d-L*forward);
  return smoothstep(.25,radius,forward)*(1.-smoothstep(radius-width,radius+width,range));
}
float bankAt(){
  vec3 L=stadiumFill();
  float a=max(blocker(head,4.18,L),blocker(grip,2.53,L));
  a=max(a,max(blocker(elbowA,2.48,L),blocker(elbowB,2.48,L)));
  a=max(a,max(blocker(mix(elbowA,grip,.5),2.39,L),blocker(mix(elbowB,grip,.5),2.39,L)));
  return 1.-.67*a;
}
void main(){
  world=point+exposure*mix(knobDelta,tipDelta,tex.y);
  ambientVisibility=exposure>0.?1.:ambientAt(normalize(normal));
  bankVisibility=surface<.5?bankAt():1.;
  float d=1.+world.z/112.;
  vec2 xy=vec2(world.x,world.y-16.*world.z/112.);
  gl_Position=vec4((xy-box.xy*d)*box.zw,world.z/130.,d);
  n=normal;
  uv=tex;
  base=albedo;
  mat=int(surface+.5);
}`

export const playerFragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
${lightSpace}
uniform sampler2D jersey;
uniform sampler2D barrel;
uniform sampler2D detail;
uniform sampler2DShadow depth;
uniform float exposure;
uniform bool finePass;
in vec3 world,n,base;
in float ambientVisibility,bankVisibility;
centroid in vec2 uv;
flat in int mat;
out vec4 color;

float visibility(vec3 normal,bool sunPass){
  vec3 k=sunPass?stadiumRim():stadiumKey();
  float cosLight=dot(normal,k);
  vec3 coord=shadowPoint(world+normal*(finePass?.085:.15),sunPass)*.5+.5;
  if(any(greaterThan(abs(coord-.5),vec3(.49))))return 1.;
  coord.x=coord.x*.5+(sunPass?.5:0.);
  vec2 d=vec2(.00152,.00076);
  vec3 u=vec3(d.x*.5,d.y,0.),v=vec3(-d.y*.5,d.x,0.);
  // Compare each tap to the tangent plane through the receiver. Using
  // a single depth across the kernel creates a peppered self-shadow on
  // the curved sleeve and numbers, especially at oblique light angles.
  vec3 right=normalize(cross(k,vec3(0,1,0)));
  vec2 slope=vec2(2.*dot(normal,right),dot(normal,cross(right,k)))/max(.34,cosLight);
  slope*=smoothstep(.02,.33,cosLight);
  u.z=dot(u.xy,slope);
  v.z=dot(v.xy,slope);
  coord.z-=finePass?.00084:.00145;
  float light=texture(depth,coord+u)+texture(depth,coord-u)+
              texture(depth,coord+v)+texture(depth,coord-v);
  if(!finePass)return .25*light;
  // Approximate the two broad stadium banks with a second rotated
  // ring of taps. The physical penumbra stays constant through a zoom.
  u*=2.05;v*=2.05;
  vec3 a=(u+v)*.7071,b=(u-v)*.7071;
  return .125*light+.0625*(texture(depth,coord+u)+texture(depth,coord-u)+
         texture(depth,coord+v)+texture(depth,coord-v)+texture(depth,coord+a)+
         texture(depth,coord-a)+texture(depth,coord+b)+texture(depth,coord-b));
}
// GGX highlight with Schlick Fresnel and Smith masking. The finite
// size of the floodlight bank broadens even polished highlights.
float reflection(vec3 V,vec3 L,vec3 N,float nv,float alpha,float f0){
  vec3 H=normalize(L+V);
  float nl=max(0.,dot(N,L)),nh=max(0.,dot(N,H));
  float a2=alpha*alpha+.009;
  float d=nh*nh*(a2-1.)+1.;
  float fresnel=f0+(1.-f0)*pow(1.-clamp(dot(V,H),0.,1.),5.);
  float masking=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
  return .5*nl*fresnel*a2/max(.00001,masking*d*d);
}

// Use screen derivatives of physical inches and panel coordinates.
// This also respects differently stretched panels and mirrored poses.
vec3 fibres(vec3 N,vec2 coord,vec2 slopes){
  vec3 a=cross(dFdy(world),N),b=cross(N,dFdx(world));
  vec2 u=dFdx(coord),v=dFdy(coord);
  vec3 T=a*u.x+b*v.x,B=a*u.y+b*v.y;
  float scale=inversesqrt(max(.0000001,max(dot(T,T),dot(B,B))));
  return normalize(N+scale*(slopes.x*T+slopes.y*B));
}
// Broad fixed banks of floodlights and the sunset reflected across the
// helmet. The lit tier wraps round the dome as the batter tracks the ball.
vec3 park(vec3 ray,float blur) {
  float y=-ray.y;
  float az=atan(ray.z,ray.x*side);
  float rim=.11+.035*cos(4.*az);
  float sky=smoothstep(rim-.038,rim+.14,y);
  vec3 env;
  if(night){
    // Dark sky above the lamps, a little reflected clay below the bill.
    env=mix(vec3(.048,.088,.19),vec3(.009,.016,.049),smoothstep(.16,.80,y))*sky;
    env+=vec3(.062,.033,.024)*max(0.,-y);
  }else{
    float warm=pow(max(0.,dot(ray,normalize(vec3(-.93*side,-.27,1.)))),5.);
    env=mix(vec3(.12,.22,.47),vec3(.45,.55,.96),smoothstep(.16,.80,y))*sky;
    env+=vec3(1.,.31,.08)*(sky*warm*2.+.09*max(0.,-y));
    env+=vec3(.37,.44,.88)*pow(max(0.,y),1.7);
    env+=vec3(1.,.42,.21)*exp(-9.*abs(y-rim))*warm;
  }
  // As the shell turns away the footprint covers many bulbs. Integrate
  // the row into a ribbon before individual specular points can alias.
  float tier=exp(-36.*abs(y-rim));
  float bulbs=.68+.32*cos(az*59.)*(1.-smoothstep(.016,.060,blur));
  float rig=smoothstep(.71,.93,cos(az*4.+.36))*(1.-smoothstep(.04,.135,abs(y-.48)));
  float rows=.82+.18*cos((y-.48)*88.)*(1.-smoothstep(.013,.058,blur));
  float ribs=.76+.24*cos(az*42.)*(1.-smoothstep(.022,.08,blur));
  float strip=exp(-24.*abs(y-.28))*smoothstep(.36,.92,cos(az*6.));
  vec3 seats=night?vec3(.55,.91,1.62):vec3(1.2,.68,.36);
  vec3 lamps=night?vec3(1.25,1.47,1.85):vec3(1.14,1.19,1.36);
  vec3 field=vec3(.038,.081,.057)*exp(-6.*abs(y+.23));
  return env+field+seats*(tier*bulbs)+lamps*(rig*rows*ribs*5.+strip*1.6);
}
void main(){
  vec3 eye=normalize(vec3(0,-16,-112)-world);
  vec3 N=normalize(n);
  if(dot(eye,N)<0.)N=-N;
  if(exposure>0.){
    float alpha=(.066-.054*exposure)*smoothstep(.27,.77,uv.y);
    color=vec4(alpha*base*(.78-.3*N.y),alpha);
    return;
  }

  vec3 light=stadiumKey();
  vec3 back=stadiumRim();
  vec3 stands=stadiumFill();
  float ao=ambientVisibility;
  vec3 fabric=base;
  vec2 local=uv;
  if(side<0.)local.x=1.-local.x;
  vec2 dx=dFdx(local),dy=dFdy(local);
  vec2 thread=vec2(0.);
  if(uv.x>=0. && mat==0){
    // The upper 4/5 of the map holds the jersey, the rest is the badge.
    // Give the sampler the unwrapped slopes, even when the edge of a
    // triangle straddles two atlas regions. Use the projected footprint
    // to fade sharpening and protect premultiplied coverage below a pixel.
    float band=uv.y>1.?.2:.8;
    dx.y*=band;dy.y*=band;
    local.y=uv.y>1.?.8+(local.y-1.)*band:local.y*band;
    vec2 span=(abs(dx)+abs(dy))*vec2(textureSize(jersey,0));
    float edge=1.-smoothstep(3.,11.,max(span.x,span.y));
    vec4 mark=textureGrad(jersey,local,dx,dy);
    mark*=1.+.47*edge*(1.-mark.a)*(mark.a-.5);
    fabric=fabric*(1.-mark.a)+mark.rgb;
    thread=uv*(uv.y>1.?vec2(4.5,5.):vec2(24.,41.));
  }else if(mat==0&&uv.x< -1.5){
    thread=vec2(uv.x*5.5,uv.y);
  }else if((mat==1||mat==2) && uv.x!= -1.){
    thread=uv;
  }
  // Texture the actual cloth, not the space it occupies. Sample the
  // mip chain before shading so filaments fade instead of sparkling.
  vec2 tile=thread/(mat==0?2.13:5.);
  vec4 map=texture(detail,tile)*2.-1.;
  // The knit repeats 24 by 16 times per tile. Fade its relief as
  // either stitch direction gets smaller than two screen pixels.
  vec2 stitches=fwidth(tile)*vec2(24.,16.);
  float knit=1.-smoothstep(.13,.39,length(stitches));
  float grain=map.a;
  bool hair=mat==0&&uv.x< -20.;
  if(hair){
    fabric*=1.+.23*grain;
  }else if(mat==0){
    fabric*=1.+knit*(.026*map.b+.004*grain);
  }else if(mat==1||mat==2){
    fabric*=1.+.086*grain;
  }
  // A thread can change a highlight, but should never shift the edge
  // of a cast shadow. Offset the shadow lookup from the actual surface.
  vec3 surfaceN=N;
  float relief=hair?.083:.048*knit;
  vec2 slopes=mat==0?map.rg*relief:mat==1?map.ar*.074:mat==2?map.ar*.103:vec2(0.);
  N=fibres(N,thread,slopes);
  if(mat==6){
    // Long grain, varnish and two dark burn rings above the taper.
    float ax=uv.y;
    float grain=uv.x*128.+sin(uv.x*17.+ax*4.)*1.9+.54*sin(ax*16.+uv.x*15.);
    float grains=fwidth(grain);
    fabric*=1.+.054*sin(grain)*(1.-smoothstep(1.3,3.,grains))
      +.034*sin(2.74*grain+ax*7.)*(1.-smoothstep(.4,1.12,grains));
    float rings=min(abs(ax-.535),abs(ax-.552));
    fabric*=mix(.14,1.,smoothstep(.003,.006,rings));
    // Tinted lacquer on the handle gives way to exposed maple.
    fabric*=mix(vec3(.20,.16,.23),vec3(1.),smoothstep(.489,.496,ax));
    vec4 stamp=texture(barrel,local);
    // Gold foil lettering remains legible on a dark wood stain.
    vec3 label=base.r<.8?vec3(.96,.83,.62)*stamp.a:stamp.rgb;
    fabric=fabric*(1.-stamp.a)+label;
  }
  float nv=clamp(dot(eye,N),.001,1.);
  float alpha=mat==3?.103:mat==4?.17:mat==6?.20:mat==1?.32:mat==2?.33:mat==0?.73:.49;
  float f0=mat==4?.36:mat==0?.014:mat==1?.019:.046;
  if(mat==1||mat==2)alpha+=grain*.1;
  if(mat==1)alpha+=.074;
  // A narrow highlight can sweep over a whole fold or a helmet vent
  // between frames. Broaden it by the local normal variance before GGX.
  vec3 footprintN=fwidth(N);
  alpha=sqrt(alpha*alpha+min(.055,.05*dot(footprintN,footprintN)));
  float sky=clamp(.48-.67*N.y,0.,1.);
  float clay=clamp(.22+.72*N.y,0.,1.);
  // Floodlights replace the sky fill with a neutral key and a cool rim.
  // Reflected dirt and the warm light transmitted through skin remain.
  vec3 ambient=night?vec3(.055,.063,.089)+sky*vec3(.067,.111,.181)+clay*vec3(.14,.07,.045)
    :vec3(.058,.064,.088)+sky*vec3(.135,.232,.409)+clay*vec3(.145,.056,.029);
  float shadow=visibility(surfaceN,false)*(.48+.52*ao);
  float direct=.11+.89*visibility(surfaceN,true);
  float key=max(0.,dot(light,N)),fill=max(0.,dot(N,stands)),rear=max(0.,dot(N,back));
  vec3 white=(night?vec3(1.24,1.25,1.29):vec3(1.11,.97,.90))*shadow;
  vec3 blue=(night?vec3(.46,.66,.95):vec3(.34,.54,.91))*ao*bankVisibility;
  vec3 edge=(night?vec3(.66,1.06,1.85):vec3(2.16,.84,.27))*ao*direct;
  // A woven surface scatters across the terminator. This gives the
  // folded shirt a rounder shoulder and retains detail in white cloth.
  if(mat==0){
    float wrap=max(0.,dot(light,N)+.19);
    key=.815*wrap*wrap/(wrap+.045);
    ambient+=night?vec3(.021,.036,.054):vec3(.037,.037,.046);
  }
  vec3 diffuse=ambient*ao+white*key+edge*rear*rear+blue*fill;
  vec3 lit=fabric*fabric*diffuse*(1.-.44*f0);
  vec3 spec=white*reflection(eye,light,N,nv,alpha,f0)+
    blue*reflection(eye,stands,N,nv,alpha,f0)+
    edge*reflection(eye,back,N,nv,alpha,f0);
  lit+=spec*ao;
  // Soft light scattered by short fibres, especially at grazing angles.
  float rim=pow(1.-nv,2.);
  if(mat==0){
    // The lamps form one soft lobe on cloth and separate glints on
    // the curved locks. Reduce highlights on subpixel silhouettes.
    float resolved=1.-smoothstep(.31,1.24,length(footprintN));
    float bank=max(0.,dot(reflect(-eye,surfaceN),stands));
    float sheen=bank*bank*(.4+.6*resolved);
    if(hair){
      lit+=.037*sheen*sheen*blue+.055*rim*rear*edge*resolved;
    }else{
      float nap=pow(1.-nv,2.6);
      lit+=nap*ao*(.021+.005*grain*knit)+rim*(rear*edge*.36+fill*blue*.39);
      lit+=fabric*ao*pow(1.-nv,1.6)*vec3(.044,.073,.139);
      lit+=sheen*blue*(.016+.11*fabric);
    }
  }
  vec3 ray=reflect(-eye,N);
  float footprint=length(fwidth(ray));
  if(mat==3||mat==4){
    float coat=.113+.55*rim*rim;
    lit+=ao*coat*park(ray,footprint);
  }
  if(mat==2||mat==6){
    // Broad grazing sheen on glove leather, a tighter highlight in the
    // varnish of the barrel. Keep the dark recesses between the fingers.
    float bank=smoothstep(.65,1.,abs(ray.x))*(1.-smoothstep(.0,.36,abs(.57+ray.y)));
    float sheen=(mat==2?.087:.154)*bank+.075*rim;
    lit+=ao*sheen*(night?vec3(.62,.79,1.):vec3(1.,.79,.62));
  }
  if(mat==1){
    // The red wavelengths penetrate farther, softening the terminator.
    float wrap=clamp((dot(N,back)+.38)/1.38,0.,1.);
    lit+=fabric.r*ao*(vec3(.18,.042,.014)*wrap*direct+vec3(.017,.009,.007));
    // Sweaty skin picks up the row of lights along the shaded side.
    lit+=rim*fabric.r*(edge*wrap*.27+blue*fill*.24);
    lit+=vec3(.22,.061,.028)*shadow*max(0.,.17+dot(N,light))*(1.-key)*fabric;
  }
  // Roll off the strongest lamps without clipping the white uniform.
  vec3 excess=max(vec3(0.),lit-.68);
  lit=min(vec3(.68),lit)+excess/(1.+excess*3.125);
  color=vec4(sqrt(max(lit,vec3(.0))),1.);
}`
