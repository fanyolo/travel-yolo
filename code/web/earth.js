import {tiles,Layers} from './layers.js';
// Orthographic ray-sphere intersection. The map and its pins share a single camera.
const rad = Math.PI / 180, clamp = (x,a,b) => Math.max(a, Math.min(b,x));
const delta = x => ((x % 360) + 540) % 360 - 180;
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius, lng, lat, night, offsetY;
uniform sampler2D topo, lights, clouds;
uniform highp sampler2DArray detail;
uniform int lookup[200];
uniform float mixHD;
out vec4 color;
const float PI=3.14159265;
void main(){
  vec2 p=(gl_FragCoord.xy-0.5*size)/radius;
  p.y-=offsetY/radius;
  float d=length(p);
  vec3 sun=normalize(vec3(-0.79,0.53,0.55));
  float halo=0.5+0.5*dot(normalize(p+0.00001),sun.xy);
  if(d>1.0){
    float h=d-1.0;
    vec3 sky=mix(vec3(.07,.26,.75),vec3(.27,.68,1.),exp(-85.*h));
    float alpha=(.72*exp(-108.*h)+.31*exp(-31.*h)+.13*exp(-9.*h))*(.26+.74*halo);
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
      if(night>.5) emit=mix(emit,high,mixHD);
      else land=mix(land,high,mixHD);
    }
  }
  float cloud=textureLod(clouds,uv,max(0.,lod-.55)).r;
  float shade=textureLod(clouds,uv+vec2(-.0015,-.0009),lod).r;
  float k=dot(n,sun);
  float lit=smoothstep(-.08,.46,k)*(1.-night);
  float ocean=smoothstep(.025,.102,land.b-land.r);
  vec3 water=vec3(.006,.11,.29)+vec3(.07,.31,.45)*land.b;
  vec3 ground=mix(land*vec3(.96,1.13,1.1)+vec3(.015,.036,.059),water,ocean);
  ground*=1.-.14*shade;
  vec3 halfDir=normalize(sun+vec3(0,0,1));
  float spec=pow(max(0.,dot(n,halfDir)),24.);
  ground+=vec3(.31,.43,.55)*spec*ocean;
  float density=(1.-.64*mixHD)*mix(.46,.85,ocean)*cloud*(1.-.54*smoothstep(.82,1.,cloud));
  vec3 day=mix(ground,vec3(.90,.96,1.),density)*(.53+.62*max(k,0.));
  float lum=dot(land,vec3(.29,.58,.13));
  vec3 cities=pow(smoothstep(.12,.86,emit.r),.86)*vec3(1.15,.75,.31);
  vec3 dark=vec3(.007,.029,.082)+vec3(.12,.23,.34)*lum+vec3(.055,.075,.11)*cloud+cities;
  vec3 rgb=mix(dark,day,lit);
  float rim=pow(1.-n.z,2.8);
  rgb=mix(rgb,vec3(.17,.52,.97),rim*(.4+.51*halo));
  rgb+=vec3(.31,.60,1.)*pow(1.-n.z,10.)*(.6+.8*halo);
  rgb+=vec3(.02,.10,.23)*pow(1.-n.z,1.45);
  color=vec4(rgb,1.);
}`;

function renderer(canvas,images) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
  if(!gl) return software(canvas,images);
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
      const c=document.createElement('canvas');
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
  canvas.dataset.engine='webgl2';
  const updateTiles=tiles(gl,u,canvas);
  // Render a night-side horizon from the same spherical terrain used on the map.
  // Preserve the frame for the opening scene without allocating a second WebGL context.
  const horizon=document.getElementById('horizon');
  if(horizon && !horizon.parentElement.hidden && canvas.clientWidth){
    resizeCanvas(canvas,Math.min(devicePixelRatio,2));
    const w=canvas.width,h=canvas.height,R=w*.95;
    gl.viewport(0,0,w,h);
    gl.uniform2f(u('size'),w,h);
    gl.uniform1f(u('radius'),R);
    gl.uniform1f(u('offsetY'),-.27*h-R);
    gl.uniform1f(u('lat'),-20*rad);
    gl.uniform1f(u('lng'),111*rad);
    gl.uniform1f(u('night'),1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    horizon.width=w;horizon.height=h;
    horizon.getContext('2d').drawImage(canvas,0,0);
    gl.uniform1f(u('offsetY'),0);
    horizon.classList.add('lit');
  }
  return (map,moving)=>{
    const {lat,lon,r,night}=map;
    updateTiles(map,moving);
    const ratio=Math.min(2,devicePixelRatio);
    resizeCanvas(canvas,ratio);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(u('size'),canvas.width,canvas.height);
    gl.uniform1f(u('radius'),r*ratio);
    gl.uniform1f(u('lat'),lat*rad);
    gl.uniform1f(u('lng'),lon*rad);
    gl.uniform1f(u('night'),night?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

function resizeCanvas(canvas,ratio){
  const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
  if (canvas.width!==w) canvas.width=w;
  if (canvas.height!==h) canvas.height=h;
}

// Same spherical projection for computers with WebGL disabled.
function software(canvas,images){
  canvas.dataset.engine='cpu';
  const ctx=canvas.getContext('2d'), w=3072,h=w/2;
  const [day,dark,clouds]=images.map(image=>{
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    const g=c.getContext('2d');g.drawImage(image,0,0,w,h);
    return g.getImageData(0,0,w,h).data;
  });
  return ({lat,lon,r,night},moving)=>{
    const ratio=Math.min(moving ? .55 : 1.25,(moving?500:1300)/canvas.clientHeight);
    resizeCanvas(canvas,ratio);
    const width=canvas.width,height=canvas.height,R=r*ratio;
    const frame=ctx.createImageData(width,height),out=frame.data;
    const a=Math.sin(lat*rad),b=Math.cos(lat*rad);
    for(let j=0;j<height;j++) {
      const y=(height/2-j-.5)/R;
      if(Math.abs(y)>1.3)continue;
      for(let i=Math.max(0,Math.floor(width/2-1.3*R));i<Math.min(width,width/2+1.3*R);i++){
        const x=(i+.5-width/2)/R,t=x*x+y*y,o=(j*width+i)*4;
        if(t>1){
          out[o]=45; out[o+1]=130; out[o+2]=250;
          out[o+3]=180*Math.exp(-(t-1)*35)+45*Math.exp(-(t-1)*7);
          continue;
        }
        const z=Math.sqrt(1-t);
        const u=(w*(1.5+lon/360+Math.atan2(x,z*b-y*a)/(2*Math.PI)))%w;
        const v=clamp(h*(.5-Math.asin(clamp(y*b+z*a,-1,1))/Math.PI),0,h-1);
        const n=(Math.floor(v)*w+Math.floor(u))*4;
        const k=-.72*x+.49*y+.50*z,lit=night?0:clamp((k+.05)*2.1,0,1);
        const cloud=clouds[n]/500,rim=(1-z)**3;
        for(let c=0;c<3;c++) {
          const dx=(day[n+c]*(1-cloud)+cloud*255)*(.48+.70*Math.max(k,0));
          out[o+c]=lit*dx+(1-lit)*dark[n+c]+rim*(c+1)*66+5*c;
        }
        out[o+3]=255;
      }
    }
    ctx.putImageData(frame,0,0);
  };
}

function stars(canvas) {
  resizeCanvas(canvas,Math.min(2,devicePixelRatio));
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  let seed=1717;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  ctx.clearRect(0,0,W,H);
  for(let i=0;i<canvas.clientWidth*canvas.clientHeight/830;i++){
    const x=rand()*W,y=rand()*H,b=rand()**7,r=(.24+rand()*.38+b*.48)*W/canvas.clientWidth;
    ctx.fillStyle=`rgba(${160+Math.floor(rand()*94)},211,255,${.16+rand()*.26+.44*b})`;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    if(b>.91){
      const grad=ctx.createRadialGradient(x,y,0,x,y,r*5);
      grad.addColorStop(0,'#7eb7ff55');grad.addColorStop(1,'#76aaff00');
      ctx.fillStyle=grad;ctx.fillRect(x-r*5,y-r*5,r*10,r*10);
    }
  }
}

export class Earth {
  constructor(stage,callbacks) {
    this.stage=stage;
    this.canvas=stage.querySelector('#sphere');
    this.cb=callbacks;
    this.lon=107;this.lat=26;this.zoom=1;
    this.night=localStorage.getItem('night')==='1';
    this.pins=[];this.selection=null;
    this.layers=new Layers(stage.querySelector('#geography'));
    this.quiet=false;
    this.layer=stage.querySelector('#pins');
    this.hover=stage.querySelector('#hover');
    this.events();
    new ResizeObserver(()=>this.resize()).observe(stage);
    this.resize();
  }
  async init(){
    const images=await Promise.all(['day','night','clouds'].map(async name=>{
      const image=new Image();image.src='assets/'+name+'.jpg';await image.decode();return image;
    }));
    this.render=renderer(this.canvas,images);
    await this.layers.init(this);
    this.canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored',()=>{this.render=renderer(this.canvas,images);this.draw()});
    this.draw();
  }
  resize(){
    this.cx=this.stage.clientWidth/2;
    this.cy=this.stage.clientHeight/2;
    this.base=Math.max(1,Math.min(this.cx*.86,Math.max(1,this.stage.parentElement.clientHeight/2)*.86));
    this.draw();
  }
  get r(){return this.base*this.zoom}
  draw(moving=false){
    if(this.stage.clientWidth===0)return;
    if(this.render)this.render(this,moving);
    this.layers.draw(moving);
    this.stage.classList.toggle('closeUp',this.zoom>1.2);
    // Maintain a size change through the entire range, including 12–18×.
    this.pinScale=this.zoom<=1?this.zoom:1+.72*Math.log2(this.zoom);
    this.stage.style.setProperty('--scale',this.pinScale);
    for(const pin of this.pins){
      const p=this.project(pin.city);
      pin.el.hidden=!p;
      if(p)pin.el.style.transform=`translate(${p.x}px,${p.y}px)`;
    }
    this.hover.hidden=true;
    this.cb.zoom(this.zoom);
  }
  project(city){
    const phi=city.lat*rad, d=(city.lon-this.lon)*rad, a=this.lat*rad;
    const u=Math.sin(phi), v=Math.cos(phi)*Math.cos(d);
    if(u*Math.sin(a)+v*Math.cos(a)<.015)return null;
    const x=this.cx+this.r*Math.cos(phi)*Math.sin(d);
    const y=this.cy-this.r*(u*Math.cos(a)-v*Math.sin(a));
    return x>0&&x<2*this.cx&&y>0&&y<2*this.cy ? {x,y} : null;
  }
  at(x,y){
    const u=(x-this.cx)/this.r,v=(this.cy-y)/this.r,a=this.lat*rad;
    if(u*u+v*v>=1)return null;
    const z=Math.sqrt(1-u*u-v*v);
    return {lat:Math.asin(clamp(v*Math.cos(a)+z*Math.sin(a),-1,1))/rad,
            lon:delta(this.lon+Math.atan2(u,z*Math.cos(a)-v*Math.sin(a))/rad)};
  }
  setPins(cities,selection){
    this.selection=selection;
    this.layer.replaceChildren();
    const items=cities.map(city=>({city,visited:true}));
    if(selection&&!cities.some(c=>c.id===selection.id)) items.push({city:selection,visited:false});
    this.pins=items.map(({city,visited})=>{
      const el=document.createElement('div');
      const selected=city.id===selection?.id;
      el.className='pin'+(visited?' visited':'')+(selected?' selected':'');
      if(selected){const s=document.createElement('span');s.textContent=city.name;el.append(s)}
      this.layer.append(el);return {el,city,visited};
    });
    this.draw();
  }
  fly(lat,lon,zoom=this.zoom,duration=620){
    this.cancel();
    const origin=[this.lat,this.lon,this.zoom];
    const diff=delta(lon-this.lon),start=performance.now();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)duration=1;
    const frame=t=>{
      const u=clamp((t-start)/duration,0,1),s=u*u*(3-2*u);
      this.lat=origin[0]+(lat-origin[0])*s;
      this.lon=delta(origin[1]+diff*s);
      this.zoom=origin[2]+(zoom-origin[2])*s;
      this.draw(u<1);
      this.animation=u<1?requestAnimationFrame(frame):null;
    };
    this.animation=requestAnimationFrame(frame);
  }
  cancel(){
    cancelAnimationFrame(this.animation);this.animation=null;
    clearTimeout(this.settle);
    this.clearHover();
  }
  home(){this.fly(26,107,1)}
  scale(by,anchor){
    this.cancel();
    const pos=anchor&&this.at(anchor.x,anchor.y);
    const z=clamp(this.zoom*by,.7,18);
    if(anchor&&pos){
      this.zoom=z;
      const now=this.at(anchor.x,anchor.y);
      if(now){this.lat=clamp(this.lat+pos.lat-now.lat,-90,90);this.lon=delta(this.lon+pos.lon-now.lon)}
      this.draw(true);
      this.settle=setTimeout(()=>this.draw(),130);
    }else this.fly(this.lat,this.lon,z,210);
  }
  toggleNight(){
    this.night=!this.night;
    localStorage.setItem('night',this.night?'1':'0');
    this.draw();
  }
  nearPin(x,y){
    let best=Math.max(14,10*this.pinScale),city;
    for(const pin of this.pins){
      const p=this.project(pin.city);
      if(!p)continue;
      const dist=Math.hypot(x-p.x,y-p.y);
      if(dist<best){best=dist;city=pin.city}
    }
    return city;
  }
  hit(x,y,click){
    const point=this.at(x,y), pin=this.nearPin(x,y);
    if(!point&&!pin)return null;
    if(this.cb.placing())return {point};
    // A click must select the same city as the hover preview.
    const city=pin||this.cb.nearby(point,this.r,false)||(click&&this.cb.nearby(point,this.r,true));
    return {point,city};
  }
  clearHover(){
    clearTimeout(this.hoverTimer);this.hover.hidden=true;
  }
  events(){
    let drag;
    const point=e=>{const b=this.stage.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}};
    this.stage.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      this.cancel();
      this.stage.setPointerCapture(e.pointerId);
      drag={...point(e),id:e.pointerId,lon:this.lon,lat:this.lat};
    };
    this.stage.onpointermove=e=>{
      const {x,y}=point(e);
      this.clearHover();
      if(drag){
        if(e.pointerId!==drag.id)return;
        const dx=x-drag.x,dy=y-drag.y;
        if(!drag.moved&&Math.hypot(dx,dy)<4)return;
        drag.moved=true;
        this.stage.classList.add('moving');
        this.lon=delta(drag.lon-dx/(this.r*rad*Math.max(.32,Math.cos(drag.lat*rad))));
        this.lat=clamp(drag.lat+dy/(this.r*rad),-90,90);
        this.draw(true);
      }else if(!this.quiet&&!this.animation&&!this.cb.placing()){
        this.stage.classList.toggle('pointing',!!this.nearPin(x,y));
        this.hoverTimer=setTimeout(()=>{
          const city=this.hit(x,y,false)?.city;
          if(!city||city.id===this.selection?.id||this.animation)return;
          const p=this.project(city);if(!p)return;
          this.hover.classList.toggle('visited',this.pins.some(v=>v.city.id===city.id&&v.visited));
          this.hover.querySelector('span').textContent=city.name;
          this.hover.style.transform=`translate(${p.x}px,${p.y}px)`;
          this.hover.hidden=false;
        },240);
      }
    };
    this.stage.onpointerleave=()=>this.clearHover();
    this.stage.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {x,y}=point(e);
      if(!drag.moved&&!this.quiet)this.cb.pick(this.hit(x,y,true));
      else this.draw();
      drag=null;
      this.stage.classList.remove('moving');
    };
    this.stage.onpointercancel=()=>{drag=null;this.stage.classList.remove('moving');this.draw()};
    this.stage.onwheel=e=>{
      e.preventDefault();
      this.scale(Math.exp(-clamp(e.deltaY,-250,250)*.00155),point(e));
    };
  }
}

export {stars};
