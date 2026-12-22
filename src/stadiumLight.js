// Inch coordinates match the hitter's joints. Clip W is the distance to
// the eye, normalized to one at the plate. Depth testing lets the barrel,
// gloves and sleeves pass behind one another without swapping 2D layers.
const lightSpace=`
uniform float side;
vec3 stadiumKey(){return normalize(vec3(-.82*side,-1.,-.52));}
vec3 shadowPoint(vec3 p) {
  vec3 k=stadiumKey(),r=normalize(cross(k,vec3(0,1,0)));
  vec3 q=p-vec3(-32,-7,0);
  return vec3(dot(q,r),dot(q,cross(r,k)),-dot(q,k))/51.;
}`
export const depthVertex=`#version 300 es
layout(location=0) in vec3 point;
${lightSpace}
void main(){gl_Position=vec4(shadowPoint(point),1.);}`
export const depthFragment=`#version 300 es
precision highp float;
void main(){}`
export const playerVertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in float surface;
layout(location=4) in vec2 tex;
uniform vec4 box;
uniform float exposure;
uniform vec3 knobDelta,tipDelta;
out vec3 world,n,base;
out vec2 uv;
flat out int mat;
void main(){
  world=point+exposure*mix(knobDelta,tipDelta,tex.y);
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
uniform sampler2DShadow depth;
uniform float exposure;
uniform vec3 head,chest,waist,elbowA,elbowB,grip;
in vec3 world,n,base;
in vec2 uv;
flat in int mat;
out vec4 color;

float visibility(vec3 normal){
  vec3 coord=shadowPoint(world+normal*.19)*.5+.5;
  if(any(greaterThan(abs(coord-.5),vec3(.49))))return 1.;
  vec2 d=vec2(.00136,.00067);
  coord.z-=.0019;
  return .25*(texture(depth,coord+vec3(d,0.))+texture(depth,coord-vec3(d,0.))+
              texture(depth,coord+vec3(-d.y,d.x,0.))+texture(depth,coord+vec3(d.y,-d.x,0.)));
}
float occlusion(vec3 p,float r,vec3 normal){
  vec3 delta=p-world;
  float inv=inversesqrt(dot(delta,delta)+.05);
  return clamp(r*r*inv*inv,0.,1.)*clamp(dot(delta,normal)*inv+.3,0.,1.);
}
float hash(vec2 q){
  vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float bank(vec3 ray,vec3 light){
  float d=clamp(dot(ray,light),0.,1.);
  return pow(d,14.)*.25+pow(d,90.)*.72;
}
// Broad fixed banks of floodlights and the sunset reflected across the
// helmet. The lit tier wraps round the dome as the batter tracks the ball.
vec3 park(vec3 ray) {
  float y=-ray.y;
  float az=atan(ray.z,ray.x*side);
  float warm=pow(max(0.,dot(ray,normalize(vec3(-.93*side,-.27,1.)))),5.);
  float rim=.11+.035*cos(4.*az);
  float sky=smoothstep(rim-.038,rim+.14,y);
  vec3 env=mix(vec3(.12,.22,.47),vec3(.45,.55,.96),smoothstep(.16,.80,y))*sky;
  env+=vec3(1.,.31,.08)*(sky*warm*2.+.09*max(0.,-y));
  float tier=exp(-67.*abs(y-rim));
  float bulbs=.38+.62*smoothstep(.0,.42,cos(az*59.));
  float rig=smoothstep(.77,.923,cos(az*4.+.36))*(1.-smoothstep(.06,.128,abs(y-.48)));
  return env+vec3(1.2,.68,.36)*(tier*bulbs)+vec3(1.14,1.19,1.36)*rig*(1.7+bulbs);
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
  float facing=max(dot(eye,N),0.);
  vec3 light=stadiumKey();
  vec3 sunset=normalize(vec3(-1.*side,-.34,.85));
  vec3 stands=normalize(vec3(.96*side,-.8,.58));
  float occ=occlusion(head,4.65,N)+occlusion(chest,7.3,N)+occlusion(waist,6.3,N)
    +occlusion(elbowA,2.45,N)+occlusion(elbowB,2.45,N)+occlusion(grip,2.4,N);
  // Narrow occlusion where the glove meets the forearm and along the
  // underside of each sleeve. Keep the far arm out of the direct light.
  occ+=occlusion(mix(elbowA,grip,.48),2.05,N)+occlusion(mix(elbowB,grip,.48),2.05,N);
  float ao=clamp(1.-.71*occ,.21,1.)*(1.-smoothstep(19.,26.2,world.y)*.39);
  float key=visibility(N)*max(0.,dot(light,N))*(.58+.42*ao);
  float edge=pow(max(0.,1.-facing),2.6);
  float sun=pow(max(0.,dot(N,sunset)),1.35);
  vec3 reflectRay=reflect(-eye,N);
  vec3 fabric=base;
  vec2 local=uv;
  if(side<0.)local.x=1.-local.x;
  vec2 thread=world.xy+world.z*vec2(.54,.42);
  if(uv.x>=0. && mat==0){
    // The upper 4/5 of the map holds the jersey, the rest is the badge.
    local.y=min(local.y,1.)*.8+max(0.,local.y-1.)*.2;
    vec4 mark=texture(jersey,local);
    fabric=mix(fabric,mark.rgb,mark.a);
    thread=uv*(uv.y>1.?vec2(4.5,5.):vec2(24.,41.));
  }else if(mat==0&&uv.x< -1.5){
    thread=vec2(uv.x*5.5,uv.y);
  }else if(mat==1 && uv.x!= -1.){
    thread=uv;
  }
  // At normal play distance one pixel spans a tuft of the knit. Bind
  // the texture to the panels so it travels with the stride and swing.
  float grain=hash(floor(thread*9.))-.5;
  if(mat==0){
    float fleck=hash(floor(thread*vec2(4.,6.)))-.5;
    fabric*=1.+.089*grain+.046*fleck;
  }else if(mat==1||mat==2){
    fabric*=1.+.054*grain;
  }
  if(mat==6){
    // Long grain, varnish and two dark burn rings above the taper.
    float ax=uv.y;
    float grain=uv.x*128.+sin(uv.x*17.+ax*4.)*1.9+.54*sin(ax*16.+uv.x*15.);
    fabric*=1.+.054*sin(grain)+.034*sin(2.74*grain+ax*7.);
    float rings=min(abs(ax-.535),abs(ax-.552));
    fabric*=mix(.14,1.,smoothstep(.003,.006,rings));
    // Tinted lacquer on the handle gives way to exposed maple.
    fabric*=mix(vec3(.20,.16,.23),vec3(1.),smoothstep(.489,.496,ax));
    vec4 stamp=texture(barrel,local);
    fabric=mix(fabric,stamp.rgb,stamp.a);
  }
  vec3 ambient=mix(vec3(.155,.068,.053),vec3(.19,.31,.53),clamp(.46-.68*N.y,0.,1.));
  float fill=max(dot(N,stands),0.);
  vec3 diffuse=ambient*ao+vec3(1.02,.91,.86)*key+
    vec3(1.64,.73,.28)*sun*ao+vec3(.29,.44,.72)*fill*ao;
  vec3 lit=fabric*fabric*diffuse;
  float gloss=mat==3?.72:mat==4?.85:mat==6?.22:mat==1?.068:mat==2?.092:mat==0?.012:.035;
  vec3 spec=vec3(1.,.89,.74)*bank(reflectRay,light)*key+
            vec3(.51,.72,1.)*bank(reflectRay,stands)*ao+
            vec3(1.,.49,.14)*bank(reflectRay,sunset)*ao;
  lit+=spec*gloss*ao;
  // Low warm light from the left-field roof and cooler lights opposite.
  float rim=pow(max(0.,1.-facing),1.58);
  lit+=ao*rim*(sun*vec3(1.46,.58,.115)+fill*vec3(.15,.29,.56));
  if(mat==0)lit+=ao*rim*(.035+.018*grain);
  if(mat==3||mat==4){
    lit+=ao*(.058+edge*.39)*park(reflectRay);
  }
  if(mat==1)lit+=fabric.r*ao*(vec3(.16,.039,.013)*sun+vec3(.027,.009,.006));
  vec3 srgb=sqrt(max(lit,vec3(.0)));
  srgb-=max(vec3(0.),srgb-.85)*.4;
  srgb+=grain*(mat==0?.014:.008);
  color=vec4(srgb,1.);
}`
