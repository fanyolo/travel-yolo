// The base globe remains available during movement. Only tiles within the current
// hemisphere and viewport are decoded. Reuse GPU slots on subsequent frames.
const N=16;
export async function decodeTexture(path){
  if(typeof Image!=='undefined'){
    const img=new Image();
    img.src=path;
    await img.decode();
    return img;
  }
  const response=await fetch(path);
  if(!response.ok)throw Error('缺少贴图 '+path);
  return createImageBitmap(await response.blob());
}

export function tiles(gl,uniform,report){
  const array=gl.createTexture();
  const index=new Int32Array(200).fill(-1);
  const slots=Array(N).fill(-1);
  let mode='', pending=0, key='', revision=0;
  const bind=()=>{
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,array);
  };
  bind();
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.uniform1i(uniform('detail'),3);
  function refresh(map){
    if(!map.cx || !map.cy || gl.isContextLost())return;
    const {cx,cy,r,night}=map;
    const layer=night?'night':'day', side=night?675:1080;
    const priorities=new Map();
    for(let row=0;row<=14;row++)for(let col=0;col<=24;col++){
      const x=col/12-1,y=row/7-1;
      const point=map.at((1+x)*cx,(1+y)*cy);
      if(!point)continue;
      const id=Math.min(9,Math.floor((90-point.lat)/18))*20+Math.floor((point.lon+180)/18)%20;
      priorities.set(id,Math.min(priorities.get(id)??3,x*x+y*y));
    }
    const requested=[...priorities.keys()].sort((a,b)=>priorities.get(a)-priorities.get(b)).slice(0,N);
    if(mode!==layer){
      bind();mode=layer;index.fill(-1);slots.fill(-1);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,side,side,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    const free=slots.map((id,i)=>requested.includes(id)?-1:i).filter(i=>i>=0);
    const gen=revision;
    const queue=requested.filter(id=>index[id]<0);
    const load=async()=>{
      while(queue.length&&gen===revision){
        const id=queue.shift();
        let img;
        try{img=await decodeTexture(`assets/tiles/${layer}/${id}.jpg`)}catch{continue}
        if(gen!==revision||gl.isContextLost()||img.width!==side){img.close?.();return}
        const slot=free.shift();
        if(slots[slot]!==-1)index[slots[slot]]=-1;
        bind();
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,slot,side,side,1,gl.RGBA,gl.UNSIGNED_BYTE,img);
        img.close?.();
        slots[slot]=id;index[id]=slot;
      }
    };
    Promise.all([load(),load(),load()]).then(()=>{
      if(gen===revision){
        report(requested.filter(id=>index[id]>=0).length);
        map.draw();
      }
    });
  }
  return (map,moving)=>{
    const weight=Math.min(1,Math.max(0,(map.zoom-1.65)/1.15));
    const next=[map.cx,map.cy,map.lat,map.lon,map.zoom,map.night].join('/');
    if(next!==key){
      clearTimeout(pending);key=next;revision++;
      if(weight)pending=setTimeout(()=>refresh(map),moving?110:10);
      else if(mode)report(0);
    }
    gl.uniform1iv(uniform('lookup[0]'),index);
    gl.uniform1f(uniform('mixHD'),mode===(map.night?'night':'day')?weight:0);
  };
}

const deg=Math.PI/180;
const read=async name=>{
  const response=await fetch('assets/'+name+'.json');
  if(!response.ok)throw Error('地图数据缺失 · '+name);
  return response.json();
};
function prepare(rows){
  return rows.map(row=>{
    const pts=new Float32Array(row.length*1.5);
    let radius=0;
    for(let i=0,k=0;i<row.length;i+=2,k+=3){
      const phi=row[i+1]*deg/10000,lambda=row[i]*deg/10000;
      pts[k]=Math.cos(phi)*Math.sin(lambda);
      pts[k+1]=Math.sin(phi);
      pts[k+2]=Math.cos(phi)*Math.cos(lambda);
      radius=Math.max(radius,Math.hypot(pts[k]-pts[0],pts[k+1]-pts[1],pts[k+2]-pts[2]));
    }
    return {pts,radius};
  });
}
export class Layers {
  constructor(canvas){
    this.canvas=canvas;
    this.lines=localStorage.getItem('borders')==='1';
    this.names=localStorage.getItem('labels')==='1';
  }
  async init(map){
    this.map=map;
    this.countries=await read('countries');
    this.borders=prepare(await read('borders'));
    this.draw();
  }
  toggle(key){
    this[key]=!this[key];
    localStorage.setItem(key==='lines'?'borders':'labels',this[key]?'1':'0');
    this.draw();
  }
  draw(moving=false){
    if(!this.map)return;
    const {lat,lon,r,cx,cy,zoom,quiet}=this.map;
    const canvas=this.canvas,ratio=Math.min(devicePixelRatio,2.5);
    if(!cx||!cy)return;
    const coast=zoom>3.5;
    canvas.hidden=quiet||(!this.lines&&!this.names&&!coast);
    if(canvas.hidden)return;
    if(coast&&!this.coast&&!this.requested){
      this.requested=true;
      read('coast').then(data=>{this.coast=prepare(data);this.draw()}).catch(()=>{this.requested=false});
    }
    if(canvas.width!==Math.round(2*cx*ratio))canvas.width=Math.round(2*cx*ratio);
    if(canvas.height!==Math.round(2*cy*ratio))canvas.height=Math.round(2*cy*ratio);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,2*cx,2*cy);
    const a=Math.sin(lat*deg),b=Math.cos(lat*deg),c=Math.cos(lon*deg),d=Math.sin(lon*deg);
    function lines(data,color,width){
      if(!data)return;
      ctx.beginPath();
      for(const {pts,radius} of data){
        const z=pts[0]*d+pts[2]*c;
        if(a*pts[1]+b*z < -radius || Math.abs(pts[0]*c-pts[2]*d)>cx/r+radius ||
           Math.abs(b*pts[1]-a*z)>cy/r+radius || radius*r<.55)continue;
        let pen=false,px,py;
        for(let i=0;i<pts.length;i+=3){
          const z=pts[i]*d+pts[i+2]*c;
          if(a*pts[i+1]+b*z<.02){pen=false;continue}
          const x=cx+r*(pts[i]*c-pts[i+2]*d),y=cy-r*(b*pts[i+1]-a*z);
          if(!pen){ctx.moveTo(x,y);pen=true}
          else if(i+3<pts.length&&Math.abs(px-x)+Math.abs(py-y)<(moving?1.8:.45))continue;
          else ctx.lineTo(x,y);
          px=x;py=y;
        }
      }
      ctx.lineJoin='round';ctx.lineCap='round';
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    if(coast)lines(this.coast,'rgba(179,228,255,.39)',.85);
    if(this.lines){
      lines(this.borders,'rgba(5,17,38,.49)',zoom>3?2.4:1.8);
      ctx.strokeStyle=this.map.night?'rgba(181,218,255,.68)':'rgba(244,249,255,.82)';
      ctx.lineWidth=zoom>3?1.18:.9;
      ctx.stroke();
    }
    if(!this.names||!this.countries)return;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    const occupied=[];
    for(const pin of this.map.pins){
      const p=this.map.project(pin.city);
      if(p)occupied.push([p.x,p.y-9,28,31]);
    }
    const level=2.2+Math.log2(zoom)*1.48;
    for(const [name,lat,lon,rank] of this.countries){
      if(rank>level+.8)continue;
      const p=this.map.project({lat,lon});
      if(!p||Math.hypot(p.x-cx,p.y-cy)>.94*r)continue;
      const size=Math.round(Math.min(19,Math.max(11,14+Math.log2(zoom)*1.7-rank*.7)));
      ctx.font='600 '+size+'px "Segoe UI",sans-serif';
      const hw=ctx.measureText(name).width/2+7;
      if(p.x<hw||p.x>2*cx-hw||p.y<14||p.y>2*cy-14)continue;
      if(occupied.some(([x,y,w,h])=>Math.abs(p.x-x)<hw+w&&Math.abs(p.y-y)<size/2+h))continue;
      occupied.push([p.x,p.y,hw,size/2+8]);
      ctx.lineWidth=3;ctx.strokeStyle='rgba(3,13,29,.68)';ctx.strokeText(name,p.x,p.y);
      ctx.fillStyle='#eef7ff';ctx.fillText(name,p.x,p.y);
    }
  }
}
