import {tiles,decodeTexture} from './layers.js';
const rad=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const delta=x=>((x%360)+540)%360-180;

// Used by both pointer picking on the UI thread and tile selection in the worker.
export function pointAt(map,x,y){
  const u=(x-map.cx)/map.r,v=(map.cy-y)/map.r,a=map.lat*rad;
  if(u*u+v*v>=1)return null;
  const z=Math.sqrt(1-u*u-v*v);
  return {lat:Math.asin(clamp(v*Math.cos(a)+z*Math.sin(a),-1,1))/rad,
          lon:delta(map.lon+Math.atan2(u,z*Math.cos(a)-v*Math.sin(a))/rad)};
}
export function textures(){
  return Promise.all(['day','night','clouds'].map(name=>decodeTexture('assets/'+name+'.jpg')));
}
const fragment = `#version 300 es
precision highp float;
uniform vec2 size, offset;
uniform float radius, lng, lat, night;
uniform bool nightTiles;
uniform sampler2D topo, lights, clouds;
uniform highp sampler2DArray detail;
uniform int lookup[200];
uniform float mixHD;
out vec4 color;
const float PI=3.14159265;
void main(){
  vec2 p=(gl_FragCoord.xy-0.5*size-offset)/radius;
  float d=length(p);
  vec3 sun=normalize(vec3(-.7,.47,.655));
  float halo=.5+.5*dot(normalize(p+.00001),normalize(sun.xy));
  if(d>1.0){
    float h=d-1.0;
    vec3 sky=mix(vec3(.08,.33,.96),vec3(.55,.89,1.),exp(-90.*h)*halo);
    float alpha=(.7*exp(-130.*h)+.32*exp(-36.*h)+.16*exp(-10.*h))*(.22+.78*halo);
    color=vec4(sky,alpha);
    return;
  }
  vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
  float y=n.y*cos(lat)+n.z*sin(lat);
  float z=n.z*cos(lat)-n.y*sin(lat);
  vec2 uv=vec2(fract(.5+(lng+atan(n.x,z))/(2.*PI)), .5-asin(clamp(y,-1.,1.))/PI);
  float lod=max(0.,log2(float(textureSize(topo,0).x)/(radius*6.28*max(.16,n.z)))-.6);
  vec3 land=textureLod(topo,uv,lod).rgb;
  vec3 emit=textureLod(lights,uv,max(0.,lod-.55)).rgb;
  if(mixHD>0.) {
    vec2 tile=clamp(uv*vec2(20.,10.),vec2(0.),vec2(19.99999,9.99999));
    int layer=lookup[int(tile.y)*20+int(tile.x)];
    if(layer>=0) {
      vec3 high=texture(detail,vec3(fract(tile),float(layer))).rgb;
      if(nightTiles) emit=mix(emit,high,mixHD);
      else land=mix(land,high,mixHD);
    }
  }
  float cloud=textureLod(clouds,uv,max(0.,lod-.55)).r;
  float shade=textureLod(clouds,uv+vec2(-.0012,-.0007),lod).r;
  float k=dot(n,sun);
  float lit=smoothstep(-.115,.41,k)*(1.-night);

  // Deep water is nearly black in Blue Marble. Lift it into cobalt and
  // use the coastal shelf colours and neighbouring land to tint the shallows.
  float ocean=1.-smoothstep(.018,.124,max(land.r,land.g-.25*land.b));
  float coast=textureLod(topo,uv,lod+2.75).g;
  float shelf=smoothstep(.023,.098,coast)+smoothstep(.035,.22,land.g);
  vec3 water=vec3(.016,.243,.478)+vec3(.006,.214,.098)*shelf;
  float spec=pow(max(0.,dot(n,normalize(sun+vec3(0,0,1)))),29.);
  water+=vec3(.31,.4,.44)*spec;
  vec3 foliage=land*vec3(1.083,1.127,1.091)+vec3(.008,.055,.132);
  vec3 ground=mix(foliage,water,ocean);
  ground*=1.-.23*max(0.,shade-cloud);
  float density=(1.-.7*mixHD)*mix(.19,.715,1.-smoothstep(.036,.168,coast))*cloud*cloud*(1.-.66*y*y);
  density*=1.-.25*smoothstep(.761,.998,cloud);
  vec3 day=mix(ground,vec3(.93,.98,1.),density)*(.66+.575*max(k,0.));

  float lum=dot(land,vec3(.26,.62,.12));
  float light=smoothstep(.12,.86,emit.r);
  float glow=smoothstep(.107,.47,textureLod(lights,uv,lod+2.).r);
  vec3 cities=pow(light,.73)*vec3(1.25,.82,.325)+vec3(.456,.186,.045)*glow;
  vec3 dark=vec3(.007,.034,.091)+vec3(.095,.25,.39)*lum+vec3(.036,.062,.095)*cloud+cities;
  vec3 rgb=mix(dark,day,lit);

  float edge=1.-n.z;
  rgb=mix(rgb,vec3(.12,.44,.96),pow(edge,2.4)*(.5+.42*halo));
  rgb+=vec3(.56,.82,1.)*pow(edge,10.)*(.18+halo);
  rgb+=vec3(.09,.19,.37)*pow(edge,1.55)*(.33+.87*halo);
  color=vec4(rgb,1.);
}`;

export function renderer(canvas,images,report) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(kind,source) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    void main() {
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u=name=>gl.getUniformLocation(program,name);
  images.forEach((image,i)=>{
    const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if(image.width>max) {
      const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(max,max/2):document.createElement('canvas');
      c.width=max; c.height=max/2;
      c.getContext('2d').drawImage(image,0,0,c.width,c.height);
      image=c;
    }
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(u(['topo','lights','clouds'][i]),i);
  });
  const updateTiles=tiles(gl,u,report);
  const draw=(map,moving,x=0,y=0)=>{
    gl.useProgram(program);
    gl.uniform2f(u('offset'),x,y);
    const {lat,lon,r,night}=map;
    updateTiles(map,moving);
    const ratio=map.ratio;
    const width=Math.round(2*map.cx*ratio),height=Math.round(2*map.cy*ratio);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(u('size'),canvas.width,canvas.height);
    gl.uniform1f(u('radius'),r*ratio);
    gl.uniform1f(u('lat'),lat*rad);
    gl.uniform1f(u('lng'),lon*rad);
    gl.uniform1i(u('nightTiles'),night?1:0);
    gl.uniform1f(u('night'),map.nightMix);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
  draw.prepareFlight=async()=>{
    const {createFlight}=await import('./flight.js');
    return createFlight(gl,draw);
  };
  return draw;
}
