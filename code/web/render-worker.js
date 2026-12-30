import {pointAt,renderer,textures} from './sphere.js';

// The WebGL context, texture decoders and HD tile cache stay on this thread.
// Only small camera snapshots cross the thread boundary after startup.
let draw,flight;
const map={
  at(x,y){return pointAt(this,x,y)},
  draw(){if(!flight&&this.cx&&this.cy)draw(this,false)}
};

async function initialize(canvas){
  const images=await textures();
  const create=()=>{
    draw=renderer(canvas,images,tiles=>postMessage({tiles}));
    if(!draw)throw Error('WebGL 2 unavailable');
  };
  create();
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{create();map.draw()});
  postMessage({ready:true});
}
// A dedicated port isolates each replay. The UI only sends a new camera
// sample after the previous one has been submitted, so a slow GPU cannot
// leave a queue of old poses behind after skipping the animation.
function openFlight(port){
  let closed=false;
  const finish=()=>{
    closed=true;
    if(flight?.port===port){
      flight.effect.release();flight=null;
      map.draw();
    }
    port.close();
  };
  const fail=error=>{port.postMessage({error:String(error)});finish()};
  port.onmessage=({data})=>{
    if(data===null){finish();return}
    if(flight?.port!==port)return;
    try{flight.effect.draw(data);port.postMessage({frame:true})}
    catch(error){fail(error)}
  };
  draw.prepareFlight().then(effect=>{
    if(closed){effect.release();return}
    flight={port,effect};
    port.postMessage({ready:true});
  }).catch(fail);
}
self.onmessage=({data})=>{
  if(data.port){openFlight(data.port);return}
  if(data.surface){
    initialize(data.surface).catch(error=>postMessage({error:String(error)}));
    return;
  }
  Object.assign(map,data);
  if(!flight)draw(map,map.moving);
};
