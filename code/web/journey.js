import {title} from './title.js';

const $=id=>document.getElementById(id);
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

function camera(earth,time){
  const {cx,cy,r,lat,lon,zoom,ratio,night,nightMix}=earth;
  return {cx,cy,r,lat,lon,zoom,ratio,night,nightMix,time,width:innerWidth,height:innerHeight};
}

function connect(earth,fail){
  if(!earth.worker){
    let effect,closed=false;
    const ready=earth.render.prepareFlight().then(f=>{
      if(closed)f.release();else effect=f;
    });
    return {ready,draw:map=>effect?.draw(map),release(){closed=true;effect?.release()}};
  }
  const {port1,port2}=new MessageChannel();
  let busy=false,resolve;
  const ready=new Promise(done=>resolve=done);
  port1.onmessage=({data})=>{
    if(data.error){fail(data.error);return}
    if(data.ready)resolve();
    if(data.frame)busy=false;
  };
  earth.worker.postMessage({port:port2},[port2]);
  return {
    ready,
    draw(map){if(!busy){busy=true;port1.postMessage(map)}},
    release(){resolve();port1.postMessage(null);port1.close()}
  };
}

export function setupIntro(earth){
  const intro=$('intro'),auto=$('playOnStart');
  const sign=title(intro.querySelector('.wordmark'));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  auto.checked=localStorage.getItem('intro')!=='0';
  auto.onchange=()=>localStorage.setItem('intro',auto.checked?'1':'0');
  let run=0,ready,flight,timeout,request;
  const mapReady=new Promise(resolve=>ready=resolve);

  function finish(){
    ++run;
    clearTimeout(timeout);cancelAnimationFrame(request);
    intro.hidden=true;intro.classList.remove('playing');
    if(flight){
      flight.release();flight=null;
      earth.draw();
    }
  }
  async function play(){
    if(motion.matches)return;
    const id=++run;
    const fail=error=>{
      if(id!==run)return;
      intro.dataset.error=String(error);
      finish();
    };
    intro.hidden=false;
    delete intro.dataset.error;
    timeout=setTimeout(finish,11000);
    try{
      await mapReady;
      if(id!==run)return;
      if(earth.canvas.dataset.engine!=='webgl2'){finish();return}
      earth.cancel();earth.slide?.cancel();
      flight=connect(earth,fail);
      await flight.ready;
      if(id!==run)return;
      // Prime the 3D texture and both passes behind the black cabin.
      flight.draw(camera(earth,0));
      // Wait for compositing to settle before advancing the flight clock.
      let previous=await nextFrame(),steady=0;
      for(let i=0;i<12&&steady<3;i++){
        const now=await nextFrame();
        if(id!==run)return;
        steady=now-previous<32?steady+1:0;
        previous=now;
      }
      if(id!==run)return;
      intro.classList.add('playing');
      const clock=intro.getAnimations().find(a=>a.animationName==='takeoff');
      if(!clock){finish();return}
      function frame(){
        if(id!==run)return;
        try{
          const time=Number(clock.currentTime)/1000;
          flight.draw(camera(earth,time));
          sign(time);
          request=requestAnimationFrame(frame);
        }catch(error){fail(error)}
      }
      frame();
    }catch(error){fail(error)}
  }
  function syncMotion(){
    auto.disabled=$('replay').disabled=motion.matches;
    $('motionNote').hidden=!motion.matches;
    if(motion.matches)finish();
  }
  intro.onclick=finish;
  intro.addEventListener('animationend',e=>{
    if(e.target===intro&&e.animationName==='takeoff')finish();
  });
  motion.addEventListener('change',syncMotion);
  syncMotion();
  if(auto.checked&&!motion.matches)play();
  else finish();
  return {play,finish,ready};
}
