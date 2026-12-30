import {Layers} from './layers.js';
import {pointAt,renderer,textures} from './sphere.js';
// Orthographic ray-sphere intersection. The map and its pins share a single camera.
const rad = Math.PI / 180, clamp = (x,a,b) => Math.max(a, Math.min(b,x));
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const delta = x => ((x % 360) + 540) % 360 - 180;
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
  // Pre-colour the fixed textures once so dragging only needs a lighting pass.
  for(let i=0;i<day.length;i+=4){
    const red=day[i],green=day[i+1],blue=day[i+2];
    const water=clamp((32-Math.max(red,green-.25*blue))/27,0,1);
    const cloud=clouds[i]/255, haze=cloud*cloud*(.16+.34*water);
    const lum=red*.26+green*.62+blue*.12;
    const light=clamp((dark[i]-31)/190,0,1);
    day[i]=((red*1.08+2)*(1-water)+4*water)*(1-haze)+237*haze;
    day[i+1]=((green*1.13+14)*(1-water)+(57+green)*water)*(1-haze)+250*haze;
    day[i+2]=((blue*1.09+34)*(1-water)+(119+.5*green)*water)*(1-haze)+255*haze;
    dark[i]=2+.095*lum+9*cloud+320*light;
    dark[i+1]=9+.25*lum+16*cloud+209*light;
    dark[i+2]=23+.39*lum+24*cloud+83*light;
  }
  const air=[31,112,245],shine=[143,209,255];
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
        const sun=-.65*x+.44*y, halo=clamp(.5+.64*sun,0,1);
        if(t>1){
          const edge=Math.exp(-(t-1)*51);
          out[o]=20+119*edge*halo; out[o+1]=84+144*edge*halo; out[o+2]=250;
          out[o+3]=(225*edge+44*Math.exp(-(t-1)*5))*(.22+.78*halo);
          continue;
        }
        const z=Math.sqrt(1-t);
        const u=(w*(1.5+lon/360+Math.atan2(x,z*b-y*a)/(2*Math.PI)))%w;
        const v=clamp(h*(.5-Math.asin(clamp(y*b+z*a,-1,1))/Math.PI),0,h-1);
        const n=(Math.floor(v)*w+Math.floor(u))*4;
        const k=sun+.61*z,lit=night?0:clamp((k+.115)*1.9,0,1);
        const exposure=lit*(.66+.575*Math.max(k,0));
        const edge=(1-z)*(1-z),rim=edge*(.46+.42*halo);
        const glint=edge*edge*edge*edge*edge*(.18+halo);
        for(let c=0;c<3;c++) {
          const rgb=exposure*day[n+c]+(1-lit)*dark[n+c];
          out[o+c]=rgb*(1-rim)+air[c]*rim+shine[c]*glint;
        }
        out[o+3]=255;
      }
    }
    ctx.putImageData(frame,0,0);
  };
}

function stars(canvas) {
  const ratio=Math.min(2,devicePixelRatio);
  resizeCanvas(canvas,ratio);
  const ctx=canvas.getContext('2d'),W=canvas.clientWidth,H=canvas.clientHeight;
  let seed=1717;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,W,H);
  // Sparse pinpoints, plus a faint diagonal dust band. The seed keeps the sky
  // stationary through redraws, with no animation loop running behind the map.
  const palette=['#a1c9ff','#dbebff','#91aeef','#fff0d9','#accfff'];
  for(let i=0;i<W*H/760;i++){
    const x=rand()*W;
    const dust=rand()<.28;
    const y=dust?H*(.87-.75*x/W+(rand()+rand()+rand()-1.5)*.31):rand()*H;
    const b=rand()**6,r=.28+rand()*.36+b*(dust ? .24 : .56);
    const tint=palette[Math.floor(rand()*palette.length)];
    ctx.globalAlpha=dust ? .18+b*.25 : .2+rand()*.26+b*.46;
    ctx.fillStyle=tint;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    if(!dust&&b>.78){
      const radius=7*r;
      const grad=ctx.createRadialGradient(x,y,0,x,y,radius);
      grad.addColorStop(0,'#c5e3ffaa');grad.addColorStop(.23,'#73acff49');grad.addColorStop(1,'#467dfa00');
      ctx.fillStyle=grad;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
      if(b>.96){
        ctx.fillStyle='#e0efff';
        ctx.beginPath();
        for(let j=0;j<4;j++){
          const a=j*Math.PI/2;
          ctx.lineTo(x+4*r*Math.cos(a),y+5*r*Math.sin(a));
          ctx.lineTo(x+.85*r*Math.cos(a+Math.PI/4),y+.85*r*Math.sin(a+Math.PI/4));
        }
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha=1;
}

export class Earth {
  constructor(stage,callbacks) {
    this.stage=stage;
    this.canvas=stage.querySelector('#sphere');
    this.cb=callbacks;
    this.lon=107;this.lat=26;this.zoom=1;
    this.night=localStorage.getItem('night')==='1';
    this.nightMix=Number(this.night);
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
    await Promise.all([this.initRenderer(),this.layers.init(this)]);
    this.draw();
  }
  get ratio(){return Math.min(2,devicePixelRatio)}
  async initRenderer(){
    if(window.Worker && this.canvas.transferControlToOffscreen){
      try{await this.initWorker();return}
      catch{this.resetCanvas()}
    }
    await this.initLocal();
  }
  resetCanvas(){
    this.worker?.terminate();
    // A transferred canvas cannot be reclaimed. Keep event handling on the stage.
    const replacement=this.canvas.cloneNode(false);
    this.canvas.replaceWith(replacement);
    this.canvas=replacement;
  }
  initWorker(){
    return new Promise((resolve,reject)=>{
      const worker=new Worker('./render-worker.js',{type:'module'});
      this.worker=worker;
      const surface=this.canvas.transferControlToOffscreen();
      let ready=false;
      const timer=setTimeout(()=>fail(),5000);
      const fail=()=>{
        if(worker!==this.worker)return;
        clearTimeout(timer);
        if(!ready){reject();return}
        this.render=null;
        this.resetCanvas();
        this.initLocal().then(()=>this.draw()).catch(error=>{
          document.body.dataset.error=String(error);
          document.getElementById('loading').hidden=false;
          document.getElementById('loading').textContent='地球渲染失败，请重新启动';
        });
      };
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(data.error){fail();return}
        if(data.tiles!=null){this.canvas.dataset.tiles=data.tiles;return}
        if(data.ready){
          clearTimeout(timer);
          ready=true;
          this.canvas.dataset.thread='worker';
          this.canvas.dataset.engine='webgl2';
          this.render=(map,moving=false)=>{
            const {cx,cy,r,lat,lon,zoom,night,nightMix,ratio}=map;
            worker.postMessage({cx,cy,r,lat,lon,zoom,night,nightMix,ratio,moving});
          };
          resolve();
        }
      };
      worker.postMessage({surface},[surface]);
    });
  }
  async initLocal(){
    const canvas=this.canvas,images=await textures();
    canvas.dataset.thread='main';
    const create=()=>{
      canvas.dataset.engine='webgl2';
      this.render=renderer(canvas,images,n=>canvas.dataset.tiles=n)||software(canvas,images);
    };
    create();
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{create();this.draw()});
  }
  resize(){
    this.cx=this.stage.clientWidth/2;
    this.cy=this.stage.clientHeight/2;
    // Keep the globe clear of the log and tool rail, including at the minimum window size.
    const open=this.stage.parentElement.classList.contains('open');
    const widthLimit=open?this.cx-86:this.cx*.54;
    this.base=this.quiet ? .87*Math.min(this.cx,this.cy)
      : Math.max(1,Math.min(widthLimit,this.cy*.77,this.cy-68));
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
    this.cb.zoom(this.zoom,this.lat,this.lon);
  }
  project(city){
    const phi=city.lat*rad, d=(city.lon-this.lon)*rad, a=this.lat*rad;
    const u=Math.sin(phi), v=Math.cos(phi)*Math.cos(d);
    if(u*Math.sin(a)+v*Math.cos(a)<.015)return null;
    const x=this.cx+this.r*Math.cos(phi)*Math.sin(d);
    const y=this.cy-this.r*(u*Math.cos(a)-v*Math.sin(a));
    return x>0&&x<2*this.cx&&y>0&&y<2*this.cy ? {x,y} : null;
  }
  at(x,y){return pointAt(this,x,y)}
  setPins(cities,selection){
    const changingPanel=!!this.selection!==!!selection;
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
    if(!changingPanel||!this.stage.clientWidth){this.draw();return}
    // Resize the drawing buffer once, then slide all map layers together on the compositor.
    const {cx,r}=this;
    this.resize();
    this.slide?.cancel();
    if(!reducedMotion.matches&&cx&&cx!==this.cx){
      this.slide=this.stage.animate([
        {transform:'translateX('+(cx-this.cx)+'px) scale('+r/this.r+')'},
        {transform:'none'}
      ],{duration:selection?340:250,easing:'cubic-bezier(.22,.74,.22,1)'});
    }
  }
  fly(lat,lon,zoom=this.zoom,duration=620){
    this.cancel();
    const origin=[this.lat,this.lon,this.zoom];
    const diff=delta(lon-this.lon),start=performance.now();
    if(reducedMotion.matches)duration=1;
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
    cancelAnimationFrame(this.lightFrame);
    const start=performance.now(),from=this.nightMix,to=Number(this.night);
    if(reducedMotion.matches || this.canvas.dataset.engine!=='webgl2'){
      this.nightMix=to;
      this.draw();
      return;
    }
    const blend=t=>{
      const u=clamp((t-start)/320,0,1);
      this.nightMix=from+(to-from)*u*u*(3-2*u);
      if(this.stage.clientWidth)this.render(this,true);
      if(u<1)this.lightFrame=requestAnimationFrame(blend);
    };
    this.lightFrame=requestAnimationFrame(blend);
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
    const point=e=>{
      const b=this.stage.getBoundingClientRect();
      return {x:(e.clientX-b.left)*2*this.cx/b.width,y:(e.clientY-b.top)*2*this.cy/b.height};
    };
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
          const label=this.hover.querySelector('span');
          this.cb.preview(label,city);
          this.hover.style.transform=`translate(${p.x}px,${p.y}px)`;
          this.hover.hidden=false;
          // Flip low on the screen if a preview would cover the search box.
          const margin=label.offsetWidth/2+10;
          const right=Math.min(this.stage.clientWidth,document.documentElement.clientWidth);
          label.style.left=(clamp(p.x,margin,right-margin)-p.x)+'px';
          this.hover.classList.toggle('below',p.y<label.offsetHeight+120);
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
