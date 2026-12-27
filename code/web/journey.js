// A single path controls the travelling light, the four exposures and the lens ring.
const TAU=Math.PI*2;
const route='M52 317 C125 319 156 237 234 252 S381 362 466 311 S611 168 698 224 S856 373 930 303 S1117 195 1080 132 C1043 69 886 37 760 64 S493 113 480 254 A100 100 0 0 0 680 254 A100 100 0 0 0 480 254';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(t,a,b)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)};
function random(seed){
  return ()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
}
function gradient(g,y,h,colors){
  const fill=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c));
  return fill;
}
function poly(g,points,fill){
  g.beginPath();
  for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.closePath();g.fillStyle=fill;g.fill();
}
function dot(g,x,y,r,fill){
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=fill;g.fill();
}
function glow(g,x,y,r,col){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,col);light.addColorStop(1,col.slice(0,7)+'00');
  dot(g,x,y,r,light);
}
function backdrop(g,colors){
  g.fillStyle=gradient(g,0,340,colors);g.fillRect(0,0,300,340);
}
function peaks(g,r){
  backdrop(g,['#386a9e','#fea889','#fbd3ab','#4670a0']);
  glow(g,205,100,90,'#ffdf9880');dot(g,205,100,28,'#ffe9bb');
  poly(g,[0,167,45,126,90,154,146,119,206,157,251,108,300,140,300,340,0,340],'#a27584');
  poly(g,[0,198,37,130,73,160,112,98,128,94,157,51,176,92,191,102,212,133,238,147,300,200,300,340,0,340],'#344b76');
  poly(g,[45,191,112,98,128,94,157,51,149,90,159,103,141,133,145,151,105,180,103,167,78,188],'#ffc2a4');
  poly(g,[95,124,113,98,127,94,157,51,177,91,192,103,211,131,183,112,175,117,163,88,151,77,145,97,128,112,119,105],'#ffeed9');
  poly(g,[155,76,170,104,178,139,172,129,162,158,154,123,160,105,150,96],'#8192ad');
  poly(g,[53,191,98,149,107,149,145,102,138,120,113,141,136,138,111,151,84,191],'#eff3ed');
  poly(g,[0,153,48,167,73,203,118,169,147,175,215,126,239,160,300,120,300,340,0,340],'#253e65');
  for(let k=0;k<3;k++){
    const col=['#355775','#16395a','#0a223b'][k];
    for(let x=0;x<300;x+=2){
      const y=210+k*39+Math.sin(x*.019+k*1.5)*31;
      const h=10+r()*(9+11*k);
      g.fillStyle=col;g.fillRect(x,y,3,340-y);
      for(let j=0;j<3;j++){
        const u=y-h+j*h*.22,half=h*(.08+j*.045);
        poly(g,[x,u,x-half,u+h*.55,x+half,u+h*.55],col);
      }
    }
  }
}
function ocean(g,r){
  backdrop(g,['#116a9a','#8bd6df','#ffedc5','#1793a7']);
  for(let i=0;i<40;i++){
    const x=r()*300,y=r()*115;
    g.fillStyle='#fffbeb23';g.fillRect(x,y,12+r()*64,.4+r()*1.8);
  }
  dot(g,95,114,25,'#fffadd');
  poly(g,[0,145,76,137,97,143,150,126,185,134,226,108,235,110,284,81,300,92,300,162,0,162],'#4d94ac');
  poly(g,[106,161,162,137,185,148,238,124,261,94,300,84,300,168],'#2d7790');
  g.fillStyle=gradient(g,157,180,['#147795','#42c3ca','#127da2','#06335b']);g.fillRect(0,157,300,183);
  for(let i=0;i<630;i++){
    const x=r()*300,y=158+r()*179;
    g.fillStyle=Math.abs(x-95)<r()*(y-140)*.34?'#fff3c8ab':r()<.5?'#eafdfd53':'#00688466';
    g.fillRect(x,y,1+r()*22,.4+r()*1.25);
  }
  poly(g,[140,208,141,143,110,207],'#fffbe5');
  poly(g,[145,208,145,159,164,207],'#ffe5af');
  poly(g,[104,211,170,211,161,218,116,218],'#12324b');
  g.strokeStyle='#184769';g.lineWidth=1.6;
  for(const [x,y,s] of [[154,64,8],[180,52,6],[194,75,4]]){
    g.beginPath();g.moveTo(x-s,y-2);g.quadraticCurveTo(x-4,y-3,x,y+2);g.quadraticCurveTo(x+4,y-4,x+s,y-4);g.stroke();
  }
}
function skyline(g,r){
  backdrop(g,['#1b2465','#845d9f','#ff9379','#293763']);
  dot(g,194,136,33,'#ffdfa9');
  for(let i=0;i<74;i++)dot(g,r()*300,r()*112,r()*.8,'#fffbd4a0');
  for(let k=0;k<3;k++)for(let x=0;x<300;){
    const w=10+r()*20,y=128+22*k+r()*59;
    g.fillStyle=['#855d82','#473f70','#1e2b53'][k];g.fillRect(x,y,w,260-y);
    g.fillStyle='#f9d294aa';
    for(let j=x+3;j<x+w-2;j+=4)for(let h=y+4;h<247;h+=6)
      if(r()>.58)g.fillRect(j,h,2,2);
    x+=w+2;
  }
  poly(g,[88,244,92,99,107,87,121,96,125,244],'#152952');
  poly(g,[143,238,151,117,159,96,166,119,177,238],'#203563');
  poly(g,[186,239,185,133,205,115,216,134,220,239],'#122446');
  g.fillStyle='#d8e8ff';g.fillRect(158.6,43,1.3,69);dot(g,159,43,2.2,'#ffccc5');
  for(let i=0;i<24;i++){
    g.fillStyle=i%3?'#70abff':'#f3e8be';g.fillRect(96,104+i*5,20,1.7);
    g.fillStyle=i%2?'#ffa878':'#faf4aa';g.fillRect(191,139+i*4,18,1.6);
    g.fillStyle='#96dcff';g.fillRect(153-i*.16,123+i*4,11+i*.34,1.4);
  }
  g.fillStyle=gradient(g,246,94,['#1d3155','#081b38']);g.fillRect(0,246,300,94);
  for(let i=0;i<590;i++){
    const x=r()*290,y=r()*90;
    g.fillStyle=r()<.3?'#fbb97b':'#84acff';g.globalAlpha=r()*(1-y/90)*.9;g.fillRect(x,246+y,r()*12,1.5);
  }
  g.globalAlpha=1;
}
function highway(g,r){
  backdrop(g,['#266d9f','#ffd095','#e37b44','#572c43']);
  dot(g,147,149,38,'#fff4c0');
  poly(g,[0,158,30,162,101,140,140,168,198,151,300,131,300,340,0,340],'#d27458');
  for(let k=0;k<2;k++){
    g.save();if(k){g.translate(300,0);g.scale(-1,1)}
    g.translate(0,k*26);
    poly(g,[0,77,51,84,53,107,67,110,75,146,84,153,87,124,96,126,102,162,138,184,0,224],k?'#8e4544':'#b65237');
    poly(g,[0,81,46,86,42,142,66,165,120,185,0,224],'#6e3642');
    g.restore();
  }
  g.fillStyle=gradient(g,185,155,['#bd5335','#622c36']);g.fillRect(0,185,300,155);
  for(let i=0;i<230;i++){g.fillStyle='#48203977';g.fillRect(r()*300,193+r()*140,1+r()*9,r()*2.5)}
  poly(g,[145,184,155,184,303,340,-3,340],'#dec599');
  poly(g,[146,184,154,184,293,340,7,340],gradient(g,184,156,['#514452','#142039']));
  poly(g,[149.7,184,150.3,184,154,340,146,340],'#ffd374');
  poly(g,[150,184,151,184,161,340,157,340],'#ffd374');
  for(let k=0;k<6;k++){
    const s=.68**k,x=150-120*s,y=184+60*s;
    g.fillStyle='#382239';g.fillRect(x,y-110*s,5*s,110*s);g.fillRect(x-12*s,y-97*s,30*s,4*s);
    g.lineWidth=1.4*s;g.strokeStyle='#382239';g.beginPath();g.moveTo(x,y-96*s);g.quadraticCurveTo(x+18*s,y-76*s,x+38.4*s,184-36*s*.68);g.stroke();
  }
}

// Paint the illustrations once. During playback only their exposure masks,
// positions, route and iris are animated.
function postcard(draw,i){
  const c=document.createElement('canvas');c.width=900;c.height=1020;
  const g=c.getContext('2d'),r=random(207+i);g.scale(3,3);
  draw(g,r);
  for(let j=0;j<29000;j++){
    g.fillStyle=j%2?'#fff6d40a':'#06143b0e';
    g.fillRect(r()*300,r()*340,.7,.7);
  }
  const vignette=gradient(g,190,150,['#02102500','#07142b88']);
  g.fillStyle=vignette;g.fillRect(0,190,300,150);
  return c;
}
function shutter(g,phase){
  g.save();g.translate(580,254);g.rotate(phase*.8);
  glow(g,0,0,159,'#007ad399');
  dot(g,0,0,99,'#091732');
  g.strokeStyle='#7fdfff';g.lineWidth=1.7;
  g.beginPath();g.arc(0,0,99,0,TAU);g.stroke();
  for(let i=0;i<60;i++){
    g.rotate(TAU/60);g.fillStyle=i%5?'#4068a3':'#c2e9ff';
    g.fillRect(-.6,87,1.2,i%5?3:7);
  }
  const aperture=3+42*(1-phase), angle=TAU/8;
  const edge=Math.acos(aperture/82);
  g.save();
  for(let i=0;i<8;i++){
    const tint=g.createLinearGradient(aperture-62,42,aperture+2,42);
    tint.addColorStop(0,'#103879');tint.addColorStop(.76,'#377fdf');tint.addColorStop(1,'#99e1ff');
    g.lineJoin='round';
    g.beginPath();
    g.moveTo(aperture,0);
    g.lineTo(82*Math.cos(edge),82*Math.sin(edge));
    g.arc(0,0,82,edge,edge+angle);
    g.lineTo(aperture*Math.cos(angle),aperture*Math.sin(angle));
    g.closePath();g.fillStyle=tint;g.fill();
    g.lineWidth=1.8;g.strokeStyle='#0b244b';g.stroke();g.rotate(angle);
  }
  g.restore();
  dot(g,0,0,aperture*.78,'#061529');
  glow(g,-aperture*.28,-aperture*.28,aperture*.8,'#1a79b380');g.restore();
}

export function startJourney(canvas,clock){
  if(!clock||canvas.parentElement.hidden)return;
  const metric=document.createElementNS('http://www.w3.org/2000/svg','path');
  metric.setAttribute('d',route);
  const path=new Path2D(route),length=metric.getTotalLength();
  const ring=TAU*100;
  const turn=length-ring;
  const plates=[peaks,ocean,skyline,highway].map(postcard);
  const g=canvas.getContext('2d');
  const box=new Path2D();
  box.moveTo(61,0);box.lineTo(259,0);box.quadraticCurveTo(272,0,270,13);
  box.lineTo(242,327);box.quadraticCurveTo(241,340,228,340);
  box.lineTo(30,340);box.quadraticCurveTo(17,340,19,327);
  box.lineTo(47,13);box.quadraticCurveTo(48,0,61,0);
  function frame(){
    const t=Number(clock.currentTime)/1000;
    if(canvas.parentElement.hidden || t>5.12){canvas.width=1;canvas.height=1;return}
    const scale=Math.min(2.3,devicePixelRatio*canvas.clientWidth/1160);
    const width=Math.ceil(1160*scale);
    if(canvas.width!==width){canvas.width=width;canvas.height=Math.ceil(520*scale)}
    g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,1160,520);
    const exit=smooth(t,3.07,3.92);
    for(let i=0;i<4;i++){
      const enter=smooth(t,.24+i*.49,.82+i*.49);
      if(!enter||exit===1)continue;
      g.save();g.globalAlpha=enter*(1-exit);
      const x=234+i*232;
      g.translate(x+(580-x)*exit,254+[0,22,-10,12][i]+(1-enter)*34);
      const factor=(1-.55*exit)*(.92+.08*enter);
      g.scale(factor,factor);g.translate(-145,-170);
      g.save();g.clip(box);
      const drift=4*smooth(t,.15+i*.5,3.7);
      g.drawImage(plates[i],-6-drift,-8+drift,312,352);
      g.restore();g.strokeStyle='#d8edff7a';g.lineWidth=1.3;g.stroke(box);
      g.restore();
    }
    const run=clamp((t-.32)/2.42);
    const end=run*1160+(turn-1160)*smooth(t,2.74,3.66)+ring*smooth(t,3.66,4.25);
    const start=turn*smooth(t,3.05,4.2);
    const tip=metric.getPointAtLength(end);
    g.save();g.globalAlpha=1-smooth(t,3.06,3.42);
    for(let i=0;i<2;i++){
      const u=(t*1.15+i*.5)%1;
      g.beginPath();g.arc(52,317,10+u*34,0,TAU);
      g.strokeStyle=`rgba(93,204,255,${.95*(1-u)})`;g.lineWidth=1.5;g.stroke();
    }
    dot(g,52,317,10,'#168bff');dot(g,52,317,5,'white');g.restore();
    g.save();g.globalAlpha=1-smooth(t,4.22,4.41);
    g.lineCap='round';g.lineJoin='round';
    g.setLineDash([Math.max(.01,end-start),length+5]);g.lineDashOffset=-start;
    for(const [w,col] of [[11,'#0631744d'],[6,'#1abeea99'],[2.4,'#c2fcff']]){
      g.strokeStyle=col;g.lineWidth=w;g.stroke(path);
    }
    for(const [x,y] of [[234,252],[466,311],[698,224],[930,303]]){
      if((run===1||tip.x>x)&&exit<1){
        g.save();g.globalAlpha=1-exit;dot(g,x,y,7,'#00b4f1');dot(g,x,y,4,'#fff');g.restore();
      }
    }
    glow(g,tip.x,tip.y,36,'#02cfff');dot(g,tip.x,tip.y,6,'#fff');g.restore();
    if(t>=3.65){
      g.save();g.globalAlpha=smooth(t,3.65,4.08)*(1-smooth(t,4.53,4.87));
      shutter(g,smooth(t,4.12,4.56));g.restore();
      g.save();g.globalAlpha=smooth(t,4.46,4.57)*(1-smooth(t,4.57,5.11));
      glow(g,580,254,275,'#d4faff');glow(g,580,254,112,'#ffffff');g.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
