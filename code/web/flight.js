// Film-space distances are measured in viewport heights, positive Y is up.
// The flight and the interactive globe share a WebGL context and the same limb.
const vertex=`#version 300 es
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
}`;

const common=`#version 300 es
precision highp float;
uniform vec2 size;
uniform float t, radius, summit;
out vec4 color;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec2 plane(){return (gl_FragCoord.xy-size*.5)/size.y;}
float limb(vec2 p){return length(vec2(p.x,p.y+radius-summit))-radius;}
float push(){return smoothstep(.86,2.48,t);}
float climb(){return smoothstep(2.53,4.45,t);}
vec2 sun(){
  return vec2(-.077-.108*push()+.15*climb(),
         summit+.047+.014*push()-.098*smoothstep(3.08,4.56,t));
}
`;

// Trace perspective rays through a tileable bank of stratocumulus. The two
// channels hold density and precomputed transmittance toward the morning sun.
const volume=common+`
uniform highp sampler3D bank;
uniform highp sampler3D detail;
void main(){
  vec2 p=plane();
  float y=limb(p);
  if(y>=-.0002){color=vec4(0.);return;}
  float f=push(), h=climb(), a=max(0.,t-2.43);
  vec3 eye=vec3(.48*t+2.34,2.8+.31*t+2.05*max(0.,t-1.13)*f,
                1.67-.29*f+.37*a*a+.85*a*a*a);
  vec3 dir=normalize(vec3(p.x,.94-.13*f,y));
  float along=max(0.,(eye.z-1.)/-dir.z);
  float end=min(68.,(eye.z-.02)/-dir.z);
  if(along>=end){color=vec4(0.);return;}
  float stride=(end-along)/37.;
  vec3 jitter=fract(gl_FragCoord.xyx*vec3(.1031,.103,.0973));
  jitter+=dot(jitter,jitter.yzx+33.33);
  float d=along+fract((jitter.x+jitter.y)*jitter.z)*stride;
  vec3 sum=vec3(0.);
  float opacity=0.;
  float shine=exp(-abs(p.x-sun().x)*3.);
  float altitude=smoothstep(0.,.36,-y);
  vec3 fog=mix(vec3(1.,.765,.58),vec3(.75,.762,.855),altitude);
  fog=mix(fog,vec3(.59,.74,.925),h);
  vec3 shadow=mix(vec3(.19,.245,.39),vec3(.325,.475,.69),h);
  for(int i=0;i<37;i++){
    vec3 pos=eye+d*dir;
    vec2 cell=textureLod(bank,vec3(pos.xy*.16,pos.z),0.).rg;
    if(cell.x>.001){
      vec2 rough=textureLod(detail,pos*.91+vec3(.052*t,0.,.014*t),0.).rg;
      float density=max(0.,cell.r-.28*rough.r-.18*rough.g);
      float light=sat(cell.g*1.02+.21*(rough.g-.5));
      float soft=1.-exp(-density*stride*17.);
      vec3 body=shadow+vec3(.18,.155,.154)*pos.z;
      vec3 lit=mix(vec3(1.04,.743,.512),vec3(1.12,1.04,.97),h);
      vec3 c=mix(body,lit,light);
      c+=vec3(.14,.113,.092)*shine*pow(light,3.);
      c=mix(c,fog,1.-exp(-.061*d/(1.+1.55*h)));
      sum+=c*soft*(1.-opacity);
      opacity+=soft*(1.-opacity);
      if(opacity>.992)break;
    }
    d+=stride;
  }
  // Soft extinction at distance keeps the back of the cloud deck out of view.
  color=vec4(sum,opacity)*(1.-smoothstep(12.,49.,along));
}`;

const scene=common+`
uniform sampler2D clouds;
uniform highp sampler3D bank;
float line(float d,float width){return 1.-smoothstep(0.,width,abs(d));}
float windowEdge(vec2 p){
  // Cross-section of a softly squared cabin opening.
  vec2 q=abs(p)/vec2(.233,.344);
  return (pow(pow(q.x,2.47)+pow(q.y,2.47),1./2.47)-1.)*.258;
}
vec3 cabin(vec2 p,vec3 exterior,float grain){
  // The wall, moulded recess, pressure pane and inner gasket sit on
  // separate planes so their parallax changes as the eye crosses them.
  float travel=.042*t+.222*pow(max(t-.7,0.),2.)+.13*pow(max(t-1.,0.),3.);
  vec2 q=p+vec2(.011-.015*t,.003-.005*t);
  vec2 nearP=q*(.898-1.16*travel)+vec2(.007,.006);
  vec2 farP=q*(1.03-travel);
  float outer=windowEdge(nearP),d=windowEdge(farP);
  float edge=1./size.y;
  float lit=sat(.46+q.x*.95-q.y*.94);
  float warm=exp(-2.7*length(farP-sun()));
  vec3 gold=vec3(1.,.62,.31),cool=vec3(.35,.54,.79);
  vec3 wall=vec3(.048,.069,.115);
  float x=nearP.x+.038*nearP.y;
  wall+=cool*(.037+.093*lit)*exp(-6.*max(outer,0.));
  wall+=gold*(.024+.165*lit)*exp(-11.*max(outer,0.));
  wall*=1.-.54*smoothstep(.18,.91,length(p));
  wall+=vec3(.012,.016,.026)*(grain-.5);
  float seam=abs(x)-.565;
  wall*=1.-.62*line(seam,.004);
  wall+=cool*.055*line(seam-.005,.003);
  // Rounded outer lip with a narrow shadow line at the trim joint.
  wall*=1.-.81*line(outer-.035,.0026);
  wall+=cool*.11*line(outer-.032,.002);
  wall+=mix(cool,gold,lit)*(.067+.18*lit)*line(outer-.018,.019);
  wall+=vec3(1.,.87,.72)*(.055+.132*lit)*line(outer-.004,.005);
  float depth=sat((.006-outer)/max(.001,d-outer+.006));
  vec3 lining=mix(vec3(.044,.06,.088),vec3(.175,.191,.228),depth);
  lining+=gold*(.18+.54*lit)*depth*depth;
  lining+=cool*(.056+.29*lit)*sin(3.14*depth);
  lining*=.88+.12*lit+.021*grain;
  lining*=1.-.27*line(outer+.005,.012);
  lining+=vec3(.15,.14,.13)*line(outer+.002,.002);
  vec3 trim=mix(wall,lining,1.-smoothstep(-edge,edge,outer));
  // Seal, reflected inner rim and thin chrome highlight.
  vec3 rubber=vec3(.023,.031,.05)+vec3(.06,.07,.085)*lit;
  rubber+=gold*(.15+.34*lit)*line(d-.014,.0027);
  rubber+=cool*.19*line(d-.008,.003);
  rubber+=vec3(.45,.39,.35)*line(d-.0025,.0018);
  trim=mix(trim,rubber,1.-smoothstep(.015-edge,.015+edge,d));
  trim+=gold*(.13+.34*lit)*exp(-90.*abs(d-.015));
  float glass=sat(1.-travel*1.8);
  exterior+=glass*(cool*.16*line(d+.009,.005)+gold*.11*line(d+.003,.0025));
  exterior+=glass*vec3(.94,.81,.65)*(.032+.04*line(farP.x-.31*farP.y-.16,.03));
  exterior*=1.-glass*.39*exp(-61.*abs(d));
  vec3 result=mix(exterior,trim,smoothstep(-edge,edge,d));
  result+=gold*(.03+.073*warm)*exp(-14.*abs(d));
  return result;
}

// Swept metal wing seen obliquely through the glazing. Tip and root move
// at different rates while the camera clears the airframe.
vec3 wing(vec2 p,vec3 bg){
  float k=pow(max(0.,t-1.06),3.);
  vec2 q=p-vec2(-.119+.126*k,.011-.31*k+.004*sin(2.6*t));
  float x=q.x;
  float front=.002-.15*x-.17*x*x;
  float width=.013+.37*x+.07*x*x;
  float v=(front-q.y)/max(.001,width);
  float edge=1.2/size.y;
  float mask=smoothstep(-edge,edge,min(x,min(front-q.y,q.y-front+width)));
  float shine=pow(sat(1.-v),3.);
  vec3 metal=mix(vec3(.36,.42,.52),vec3(.87,.835,.84),sat(1.-v*.61));
  metal+=vec3(.42,.27,.13)*shine;
  metal+=vec3(.2,.12,.03)*line(v-.22,.025);
  metal*=1.-.33*line(v-.74,.014)-.28*line(v-.94,.018);
  metal*=1.-.18*line(v-.23,.01);
  metal*=1.-.14*line(fract(log(1.+6.*max(x,0.))*5.+.14*v)-.5,.023)*smoothstep(.66,.7,v);
  metal*=1.-.24*smoothstep(.95,.98,v);
  bg=mix(bg,metal,mask);
  // A curved navy wingtip with a sunlit leading edge.
  float s=sat((q.y+.01)/.079);
  float lft=-s*(.016+.03*s);
  float rgt=lft+.023*(1.-s)+.008;
  float tip=smoothstep(-edge,edge,min(min(q.y+.01,.069-q.y),min(x-lft,rgt-x)));
  vec3 blue=mix(vec3(.59,.58,.58),vec3(.08,.152,.268),smoothstep(.08,.44,s));
  blue+=vec3(1.,.69,.32)*line(lft-x,.0026);
  blue+=vec3(.95,.52,.24)*line(s-.85,.043);
  return mix(bg,blue,tip);
}
void main(){
  vec2 p=plane();
  float y=limb(p);
  vec2 s=sun(), delta=p-s;
  float d=length(delta);
  float grain=hash(gl_FragCoord.xy);
  float up=climb();
  float dusk=smoothstep(2.87,4.31,t);
  float space=smoothstep(3.68,4.85,t);
  float day=1.-smoothstep(3.65,4.56,t);
  float haze=exp(-abs(y)*mix(5.5,28.,up));
  float glare=exp(-d*4.)*day;
  // Scattered skylight compresses to a blue atmospheric line as we climb.
  vec3 zenith=mix(vec3(.042,.162,.39),vec3(.003,.012,.041),dusk);
  vec3 sky=mix(zenith,vec3(.515,.646,.816),exp(-max(0.,y)*mix(4.9,28.,up)));
  sky=mix(sky,vec3(.935,.578,.348),exp(-abs(y)*mix(12.,57.,up))*.97);
  // A much higher, thinner wind-swept layer catches the first light.
  if(y>.008&&t<4.4){
    vec2 c=vec2(p.x+.11*t,1.)/(y+.02);
    float high=textureLod(bank,vec3(c*vec2(.049,.21),.567),0.).r;
    float fine=textureLod(bank,vec3(c*vec2(.081,.55),.408),0.).g;
    float w=high*(.12+.88*fine)*smoothstep(.018,.14,y)*exp(-3.7*y);
    sky+=vec3(.21,.146,.109)*w*(1.-dusk);
  }
  sky+=vec3(.046,.021,.005)*haze;
  sky+=vec3(.32,.118,.012)*exp(-abs(y-.035)*18.)*glare;
  float alpha=1.-space;
  vec3 rgb=sky;
  if(y<0.){
    vec4 field=texture(clouds,gl_FragCoord.xy/size);
    vec3 far=mix(vec3(.927,.65,.43),vec3(.51,.597,.755),smoothstep(0.,.18,-y));
    far=mix(far,vec3(.255,.474,.77),up);
    rgb=field.rgb+far*(1.-field.a);
    rgb=mix(rgb,sky,1.-smoothstep(0.,.033,-y));
    rgb+=vec3(.106,.079,.057)*exp(-abs(delta.x)*10.)*day*exp(y*4.)*smoothstep(0.,.032,-y);
    float fog=exp(y*6.);
    alpha=1.-smoothstep(3.11,4.22,t-.15*fog-.25*field.a);
  }
  float bloom=day*(.41*exp(-d*19.)+.155*exp(-d*5.6));
  rgb+=vec3(1.,.645,.267)*bloom;
  rgb+=vec3(1.,.8,.43)*exp(-d*59.)*day;
  rgb+=vec3(.95,1.1,1.23)*(1.-smoothstep(.014,.016,d))*day*smoothstep(-.002,.001,y);
  if(t<2.49)rgb=wing(p,rgb);
  if(t<2.37)rgb=cabin(p,rgb,grain);
  // Subtle veiling flare and dither in the deepest sky gradients.
  rgb+=vec3(.112,.058,.025)*glare;
  rgb+=vec3(.12,.062,.023)*line(delta.y,.003)*glare;
  rgb+=vec3(.08,.05,.02)*line(length(p+.68*s)-.027,.032)*day;
  // Roll off bright cloud tops while retaining the sun's white core.
  vec3 excess=max(rgb-.79,vec3(0.));
  rgb=min(rgb,vec3(.79))+.21*(1.-exp(-excess*4.76));
  rgb*=1.-.20*smoothstep(.27,1.,length(p))*day;
  rgb+=(grain-.5)*.007;
  rgb*=smoothstep(0.,.66,t);
  color=vec4(rgb,sat(alpha));
}`;

const mix=(a,b,k)=>a+(b-a)*k;
const ease=(t,a,b)=>{
  const k=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return k*k*(3-2*k);
};

function compile(gl,source){
  const program=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const error=gl.getProgramInfoLog(program)+gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join(' ');
    gl.deleteProgram(program);throw Error(error);
  }
  const uniform=name=>gl.getUniformLocation(program,name);
  const size=uniform('size'),time=uniform('t'),r=uniform('radius'),top=uniform('summit');
  gl.useProgram(program);
  gl.uniform1i(uniform('bank'),4);gl.uniform1i(uniform('detail'),5);gl.uniform1i(uniform('clouds'),6);
  return {
    draw(w,h,t,radius,summit){
      gl.viewport(0,0,w,h);gl.useProgram(program);
      gl.uniform2f(size,w,h);gl.uniform1f(time,t);
      gl.uniform1f(r,radius);gl.uniform1f(top,summit);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    release(){gl.deleteProgram(program)}
  };
}

function createVolume(gl,unit,side,depth,bytes){
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_3D,tex);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,side,side,depth,0,gl.RG,gl.UNSIGNED_BYTE,bytes);
  return tex;
}

async function cloudData(){
  const response=await fetch(new URL('./assets/sky.vol',import.meta.url));
  if(!response.ok)throw Error('缺少云层数据');
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  if(bytes.length!==256*256*48*2)throw Error('云层数据不完整');
  return bytes;
}

export async function createFlight(gl,globe){
  const data=await cloudData();
  const veil=compile(gl,volume),overlay=compile(gl,scene);
  const bank=createVolume(gl,4,256,48,data);
  let seed=58234;
  const noise=new Uint8Array(48*48*48*2);
  for(let i=0;i<noise.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    noise[i]=seed>>>24;
  }
  const detail=createVolume(gl,5,48,48,noise);
  const tex=gl.createTexture(),fb=gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  let cw=0,ch=0;

  function draw(map){
    const {time:t,width:w,height:h}=map;
    const {canvas}=gl,ratio=Math.min(map.ratio,2048/w);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    const depart=ease(t,2.53,5.17),land=ease(t,5.89,6.60);
    const full=Math.min(.305,.32*w/h);
    const radius=mix(full*Math.exp((1-depart)*4.96),map.r/h,land);
    const summit=mix(.078+.05*ease(t,1.,2.5)+.13*depart,map.r/h,land);
    if(t>=3.03){
      // As the camera pulls away, the tangent point becomes the top
      // of the actual map. No separate globe texture or cached still.
      const spin=1-ease(t,3.1,6.05);
      const lat=mix(map.lat,Math.max(-80,map.lat-52),spin);
      const lon=map.lon-21*spin;
      globe({...map,cx:w/2,cy:h/2,ratio,r:radius*h,lat,lon,
        zoom:1,nightMix:mix(0,map.nightMix,ease(t,4.55,5.85))},
        true,(map.cx-w/2)*land*ratio,(summit-radius)*h*ratio);
    }
    if(t>=4.91)return;
    // Only the participating medium is sampled at a reduced resolution.
    // Glass, rim highlights and the planet are kept at the display resolution.
    const k=Math.min(.7,960/width,590/height);
    const nextW=Math.round(width*k),nextH=Math.round(height*k);
    if(cw!==nextW||ch!==nextH){
      cw=nextW;ch=nextH;
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,cw,ch,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    veil.draw(cw,ch,t,radius,summit);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    if(t>=3.03){
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    overlay.draw(width,height,t,radius,summit);
    gl.disable(gl.BLEND);
  }

  return {draw,release(){
    gl.deleteFramebuffer(fb);
    for(const obj of [tex,bank,detail])gl.deleteTexture(obj);
    veil.release();overlay.release();
  }};
}
