// Original pen paths for the title. Each cubic carries a pressure at its end.
// Coordinates are in a 580-unit lettering grid, with a slightly rising baseline.
const script=[
  // The crossbar of the t carries on from the launch arc.
  ['bar', [5,60,.55], [27,51,91,45,117,44,.7]],
  ['light', [7,92,1], [36,79,69,32,73,15,2.6], [66,15,31,86,38,99,8.7],
    [43,109,73,78,80,67,3.1]],
  ['light', [80,67,3.1], [94,48,79,49,78,62,6.5], [77,71,104,54,100,64,7.2],
    [94,75,82,97,91,99,7.9], [96,100,107,86,115,76,2.6]],
  ['light', [149,66,1.5], [152,48,127,55,115,75,9.7], [96,107,118,110,144,68,3.4],
    [149,60,155,51,153,56,7.8], [147,69,131,98,143,98,7.2],
    [153,98,166,76,177,58,2.7]],
  ['light', [177,58,5.2], [173,68,161,105,174,99,9.2], [190,91,207,66,207,57,3.4],
    [207,49,197,55,201,63,6.6], [205,72,221,64,228,60,2.7]],
  ['light', [210,84,2.7], [234,79,251,54,237,54,5.9], [225,54,205,84,217,96,9.5],
    [229,108,267,64,284,33,2.7]],
  ['light', [284,33,2.7], [305,-6,280,6,259,56,9.5], [241,100,255,120,292,71,1.7]],
  ['sun', [297,79,1.6], [304,74,330,73,333,74,1.3]],
  ['blue', [355,59,3.7], [347,74,335,104,352,97,9.6], [363,92,385,61,386,55,2.8],
    [386,66,356,150,332,150,9], [309,150,351,119,376,100,3.9],
    [391,89,396,79,404,70,2.9]],
  ['blue', [426,57,2.4], [402,53,380,105,405,99,9.4], [429,94,443,51,426,57,4.2],
    [412,63,425,86,450,65,2.7]],
  ['blue', [450,65,2.7], [481,38,493,-12,467,23,5.1], [446,51,421,127,471,87,6.8],
    [476,82,479,76,485,69,2.9]],
  ['blue', [506,57,2.4], [482,53,460,105,485,99,9.4], [509,94,523,51,506,57,4.2],
    [492,63,511,95,574,28,.4]]
];

const lerp=(a,b,k)=>a+(b-a)*k;
const clamp=n=>Math.max(0,Math.min(n,1));
function curve(kind,first,...segments){
  let [x,y,w]=first,distance=0;
  const points=[];
  function add(x,y,w){
    y+=(290-x)*.036;
    const prev=points.at(-1);
    if(prev)distance+=Math.hypot(x-prev.x,y-prev.y);
    points.push({x,y,w,distance});
  }
  add(x,y,w);
  for(const [a,b,c,d,u,v,pressure] of segments){
    const steps=Math.ceil((Math.hypot(x-a,y-b)+Math.hypot(c-a,d-b)+Math.hypot(u-c,v-d))*.7);
    for(let j=1;j<=steps;j++){
      const t=j/steps,s=1-t;
      const next=(p,q,r,z)=>s*s*s*p+3*s*s*t*q+3*s*t*t*r+t*t*t*z;
      let weight=lerp(w,pressure,t*t*(3-2*t));
      if(kind==='sun'||kind==='bar')weight+=Math.sin(t*Math.PI)*5.5;
      add(next(x,a,c,u),next(y,b,d,v),weight);
    }
    x=u;y=v;w=pressure;
  }
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)];
    const dx=b.x-a.x,dy=b.y-a.y,r=Math.hypot(dx,dy)||1;
    // Broad nib on the downstroke and a thin return.
    const half=(p.w*.38+Math.max(0,dy/r)*2.1+.52);
    p.nx=-dy/r*half;p.ny=dx/r*half;
  }
  return {kind,points,distance};
}

const strokes=script.map(args=>curve(...args));
let total=0,prev;
for(const stroke of strokes){
  const p=stroke.points[0];
  // Lift the pen for gaps between letters, keeping the moving light continuous.
  stroke.lift=prev?Math.hypot(prev.x-p.x,prev.y-p.y)*.64:0;
  stroke.start=total+stroke.lift;
  total=stroke.start+stroke.distance;
  prev=stroke.points.at(-1);
}
const arc=curve('arc',[235,252,1],[142,185,-92,134,5,60,1]);

function paintStroke(g,stroke,distance){
  const pts=stroke.points;
  let k=0;
  g.beginPath();
  for(;k<pts.length&&pts[k].distance<=distance;k++){
    const p=pts[k];
    g.lineTo(p.x+p.nx,p.y+p.ny);
  }
  const tip=pts[Math.max(0,k-1)];
  while(k--){
    const p=pts[k];
    g.lineTo(p.x-p.nx,p.y-p.ny);
  }
  g.fill();
  return tip;
}

function glint(g,p,size){
  g.save();g.translate(p.x,p.y);g.scale(size,size);
  const light=g.createRadialGradient(0,0,1,0,0,31);
  light.addColorStop(0,'#fffef3');light.addColorStop(.12,'#ffdf9cc9');
  light.addColorStop(.42,'#ffb76246');light.addColorStop(1,'#ff931e00');
  g.fillStyle=light;g.fillRect(-31,-31,62,62);
  g.fillStyle='#fffdea';
  g.beginPath();g.moveTo(-23,0);g.lineTo(0,-1.5);g.lineTo(23,0);g.lineTo(0,1.5);g.fill();
  g.restore();
}

// Draw only while the pen is moving. The completed signature is held by
// the compositor and disappears together with the opening screen.
export function title(canvas){
  const g=canvas.getContext('2d');
  let previous=-1,view='';
  return t=>{
    const at=Math.min(5.9,t);
    const size=[innerWidth,innerHeight,devicePixelRatio].join('/');
    if(at===previous&&view===size)return;
    view=size;
    if(at<3.96){
      if(previous>=3.96)g.clearRect(0,0,canvas.width,canvas.height);
      previous=at;return;
    }
    previous=at;
    const density=Math.min(devicePixelRatio,2)*Math.min(innerHeight/1000,innerWidth/730);
    const width=Math.round(720*density),height=Math.round(340*density);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    g.setTransform(density,0,0,density,70*density,42*density);
    g.clearRect(-70,-42,720,340);
    const sky=g.createLinearGradient(0,0,0,141);
    sky.addColorStop(0,'#c2eeff');sky.addColorStop(.42,'#79caff');sky.addColorStop(1,'#2d82ff');
    const ink={blue:sky,bar:'#fffdf7',light:'#fffdf7',sun:'#ffdc9d'};
    const intro=clamp((at-3.96)/.35);
    let tip;
    if(at<4.66){
      g.globalAlpha=(1-clamp((at-4.23)/.43))*.79;
      g.fillStyle=ink.sun;
      tip=paintStroke(g,arc,intro*arc.distance);
      g.globalAlpha=1;
    }
    const progress=clamp((at-4.31)/1.09);
    for(const stroke of strokes){
      const length=progress*total-stroke.start;
      if(length<=0){
        if(tip&&stroke.lift&&length>-stroke.lift){
          const p=stroke.points[0],u=1+length/stroke.lift;
          tip={x:lerp(tip.x,p.x,u),y:lerp(tip.y,p.y,u)-12*u*(1-u)};
        }
        break;
      }
      g.fillStyle=ink[stroke.kind];
      tip=paintStroke(g,stroke,length);
    }
    const strength=clamp((at-3.96)/.08)*(1-.76*clamp((at-5.4)/.5));
    if(strength&&tip)glint(g,tip,strength*(progress===1?1.33:.82));
  };
}
