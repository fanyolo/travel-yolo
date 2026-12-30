import {Earth, stars} from './earth.js';
import {setupIntro} from './journey.js';

const $=id=>document.getElementById(id);
const paths={
 addPhoto:'M20.5 11v6.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3H13M4 17l4.4-4.3a1.6 1.6 0 0 1 2.2 0l2.1 2 1.5-1.4a1.6 1.6 0 0 1 2.2 0l4.1 4M10 8a1.2 1.2 0 1 1-2.4 0A1.2 1.2 0 1 1 10 8ZM18.5 2v6M15.5 5h6',
 route:[
   'M8 5.7 2.5 8v12.8l6.3-2.5 6.4 2.5 6.3-2.5v-6M8.8 11v7.3M15.2 16.5v4.3',
   'M19.7 6.7c0 3.2-4.5 6.8-4.5 6.8s-4.5-3.6-4.5-6.8a4.5 4.5 0 0 1 9 0ZM15.2 6.7h.01'
 ],
 up:'m6 15 6-6 6 6',
 crosshair:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0ZM12 1v5m0 12v5M1 12h5m12 0h5M12 12h.01',
 eye:'M2 12S6 5 12 5 22 12 22 12 18 19 12 19 2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 select:'M8 12l3 3 6-7M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
 check:'M4 12l5 5L20 6',
 layers:[
   'm2.5 12.2 9.5 4.7 9.5-4.7M2.5 16.6l9.5 4.7 9.5-4.7',
   'M12 2.7 21.5 7.4 12 12.1 2.5 7.4Z'
 ],
 expand:['M3 9V5a2 2 0 0 1 2-2h4m6 18h4a2 2 0 0 0 2-2v-4','M15 3h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4'],
 contract:['M9 3v4a2 2 0 0 1-2 2H3m18 6h-4a2 2 0 0 0-2 2v4','M15 3v4a2 2 0 0 0 2 2h4M3 15h4a2 2 0 0 1 2 2v4'],
 save:'M12 3V15M7 10l5 5 5-5M3 16v3q0 2 2 2h14q2 0 2-2v-3',
 play:'M7 4l12 8-12 8Z',
 search:'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0ZM15.5 15.5 21 21',
 x:'M6 6 18 18M18 6 6 18',plus:'M4 12H20M12 4V20',minus:'M4 12H20',
 photos:[
   'M6.5 3h12A2.5 2.5 0 0 1 21 5.5V17M5.5 7H14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5.5a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z',
   'm3 17.5 3.6-3.6a1.4 1.4 0 0 1 2 0l2.2 2.2 1.6-1.6a1.4 1.4 0 0 1 2 0l2.1 2.1M12.5 11h.01'
 ],
 image:'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3ZM3 17l5-5 4 4 3-3 6 6M16 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
 locate:[
   'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM10 10l-2.6 6.6L14 14',
   'M10 10l6.6-2.6L14 14Z'
 ],
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
 mouse:'M5.5 9a6.5 6.5 0 0 1 13 0v6a6.5 6.5 0 0 1-13 0ZM12 7v3',
 pointer:'M4 3l6.6 17 2.5-7 7-2.5ZM14 14l6 6',
 drag:'M12 2 9 5M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3 3M2 12l3-3M22 12l-3 3M22 12l-3-3M12 2V22M2 12H22',
 heart:'M20 5.7c-2.3-2.4-6.1-1.8-8 1-2-2.8-5.7-3.4-8-1C0 10 4 15 12 21c8-6 12-11 8-15.3Z',
 trash:'M3 6H21M9 6V3H15V6M5 6 6 20q0 1 1 1H17q1 0 1-1L19 6M10 10v7M14 10v7',
 folder:'M3 6q0-2 2-2H9l3 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10H21',
 back:'M4 12H20M11 5l-7 7 7 7',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 restore:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 sun:[
   'M12 1.7V4m0 16v2.3M1.7 12H4m16 0h2.3M4.7 4.7l1.6 1.6m11.4 11.4 1.6 1.6M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6',
   'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z'
 ],
 moon:[
   'M21.1 13.4A9.3 9.3 0 1 1 10.6 2.9a7.9 7.9 0 0 0 10.5 10.5Z',
   'M17.8 2.8q.45 3.2 3.4 3.5-2.95.3-3.4 3.5-.45-3.2-3.4-3.5 2.95-.3 3.4-3.5Z'
 ],
 globe:['M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0Z','M3 12h18M12 2.5c-5.6 5.7-5.6 13.3 0 19 5.6-5.7 5.6-13.3 0-19Z']
};
const icon=name=>{
  const shape=paths[name];
  const [main,detail]=Array.isArray(shape)?shape:[shape];
  const accent=detail?`<path class="iconDetail" d="${detail}"/>`:'';
  return `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${main}"/>${accent}</svg>`;
};
for(const el of document.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon);
const el=(tag,content,cls)=>{
  const node=document.createElement(tag);
  if(content!=null)node.textContent=content;
  if(cls)node.className=cls;
  return node;
};
const listen=(id,fn)=>$(id).onclick=fn;
const host=window.chrome?.webview;
const send=(op,data={})=>host?host.postMessage({op,...data}):toast('请双击 travel-yolo.exe 使用本地相册');
let notice,fullscreen=false,quietEnteredFull=false;
const video=p=>/\.(mp4|mov|m4v|webm)$/i.test(p.file);
const mediaCount=items=>{
  const videos=items.filter(video).length,photos=items.length-videos;
  return [photos||!videos?photos+' 张照片':'', videos?videos+' 段视频':''].filter(Boolean).join(' · ');
};
let catalogue=new Map(),cityMedia=new Map();
let nearView=false;
function toast(text,ms=3000){
  clearTimeout(notice);$('toast').textContent=text;$('toast').hidden=false;
  notice=setTimeout(()=>$('toast').hidden=true,ms);
}
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s'’.-]/g,'');
const pi=Math.PI/180;
let database=[],library=[],available=[],visited=[],selected=null,placing=false;
let filter='all',galleryCity='',shown=[],current=null,sequence=[],customLabel='';
let importMode=false,results=[],cursor=0;
const cityInfo=({id,name,region,lat,lon})=>({id,name,region,lat,lon});
const coord=({lat,lon})=>`${Number(Math.abs(lat).toFixed(5))}°${lat<0?'S':'N'}   ${Number(Math.abs(lon).toFixed(5))}°${lon<0?'W':'E'}`;
const unique=arr=>Array.from(new Map(arr.map(c=>[c.id,c])).values());

function nearby(point,r,click) {
  if(!point)return;
  const maxD=Math.min(click?5.5:3,(click?32:16)/(r*pi));
  let best=Infinity,found;
  const factor=Math.cos(point.lat*pi);
  // Prefer major cities at world scale. At higher zoom, use nearby towns too.
  for(const c of database){
    const dy=c.lat-point.lat;
    if(Math.abs(dy)>maxD)continue;
    const dx=(((c.lon-point.lon+540)%360)-180)*factor;
    const d=Math.hypot(dy,dx);
    if(d>maxD)continue;
    const score=d+Math.max(0,7.2-Math.log10(Math.max(10,c.rank)))*Math.min(1,385/r)*maxD*.42;
    if(score<best){found=c;best=score}
  }
  return found&&cityInfo(found);
}

function groupByCity(items){
  const groups=new Map();
  for(const p of items){
    if(!groups.has(p.city.id))groups.set(p.city.id,[]);
    groups.get(p.city.id).push(p);
  }
  return groups;
}

const earth=new Earth($('stage'),{
  placing:()=>placing,nearby,
  preview:(label,city)=>{
    const items=cityMedia.get(city.id);
    if(!items){label.textContent=city.name;return}
    label.replaceChildren(coverFor(items),el('strong',city.name),el('small',mediaCount(items)));
  },
  zoom:(z,lat,lon)=>{
    // Temporary folding at high zoom never changes the saved overview preference.
    if((!nearView&&z>1.38)||(nearView&&z<1.2)){
      nearView=!nearView;
      foldLog(nearView || localStorage.getItem('foldLog')==='1');
    }
    $('minus').disabled=z<=.701;
    $('plus').disabled=z>=17.999;
    const zoom=Number(z.toFixed(z<2?2:1))+'×';
    if($('zoomValue').textContent!==zoom)$('zoomValue').textContent=zoom;
    const where=Math.abs(lat).toFixed(2)+'°'+(lat<0?'S':'N')+'   '+Math.abs(lon).toFixed(2)+'°'+(lon<0?'W':'E');
    if($('centerCoord').textContent!==where)$('centerCoord').textContent=where;
  },
  pick:hit=>{
    hideSearch();
    if(!hit){if(!placing)closeCity();return}
    if(placing||!hit.city){
      if(!hit.point)return;
      promptPlace(placing?customLabel:'',hit.point);
    }else selectCity(hit.city);
  }
});
function setPlacing(enabled){
  placing=enabled;
  $('placing').hidden=!placing;
  $('stage').classList.toggle('placing',placing);
  if(!enabled)customLabel='';
}
function closeCity(){
  selected=null;
  $('atlas').classList.remove('open');$('panel').hidden=true;
  earth.setPins(visited,null);
}
function selectCity(city,doImport=false){
  hideSearch();showAtlas();setPlacing(false);
  selected=cityInfo(city);renderPanel();
  earth.setPins(visited,selected);
  earth.fly(city.lat,city.lon,Math.max(1.04,earth.zoom));
  if(doImport)importPhotos();
}
function renderPanel(){
  if(!selected)return;
  const photos=cityMedia.get(selected.id)||[];
  $('atlas').classList.add('open');
  $('panel').hidden=false;
  $('cityName').textContent=selected.name;
  $('region').hidden=!selected.region;
  $('region').textContent=selected.region;
  $('cityLocation').querySelector('span').textContent=coord(selected);
  $('cityMeta').hidden=!photos.length;$('noPhotos').hidden=!!photos.length;
  $('cityCount').textContent=mediaCount(photos);
  clearClips($('previews'));
  $('previews').replaceChildren(...photos.slice(0,12).map(p=>tile(p,photos,true)));
}
function promptPlace(name,point){
  $('customName').value=name;
  $('longitude').value=point?point.lon.toFixed(6):'';
  $('latitude').value=point?point.lat.toFixed(6):'';
  $('newCity').showModal();
  $(name&&!point?'longitude':'customName').focus();
}
listen('coordinate',()=>{
  const name=search.value.trim().slice(0,36);hideSearch();setPlacing(false);
  promptPlace(name);
});
$('create').onsubmit=e=>{
  e.preventDefault();
  const name=$('customName').value.trim();
  if(!name){$('customName').value='';$('customName').reportValidity();return}
  const lat=$('latitude').valueAsNumber, lon=$('longitude').valueAsNumber;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
  $('newCity').close();
  const previous=unique(library.map(p=>p.city)).find(c=>c.id.startsWith('p')&&c.name===name&&Math.hypot(lat-c.lat,lon-c.lon)<1e-6);
  selectCity(previous||{lat,lon,name,region:'',id:'p'+crypto.randomUUID()});
};
listen('cancelCustom',()=>$('newCity').close());
listen('cancelPlace',()=>setPlacing(false));
listen('closeCity',closeCity);
listen('more',()=>showAlbum(selected.id));
listen('reset',()=>{setPlacing(false);closeCity();earth.home()});
listen('plus',()=>earth.scale(1.38));
listen('minus',()=>earth.scale(1/1.38));
function lightIcon(){
  $('light').innerHTML=icon(earth.night?'sun':'moon');
  $('light').setAttribute('aria-pressed',earth.night);
  $('light').title=earth.night?'切换日景':'切换夜景';
}
lightIcon();listen('light',()=>{earth.toggleNight();lightIcon()});
listen('brand',()=>{hideSearch();showAtlas();closeCity();setPlacing(false);earth.home()});

function showOptions(on){
  $('viewOptions').hidden=!on;
  $('options').setAttribute('aria-expanded',on);
}
listen('options',()=>showOptions($('viewOptions').hidden));
for(const [name,key] of [['borders','lines'],['labels','names']]){
  $(name).checked=earth.layers[key];
  $(name).onchange=()=>earth.layers.toggle(key);
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#options,#viewOptions'))showOptions(false)});
function quiet(on){
  showOptions(false);hideSearch();setPlacing(false);
  if(on){
    quietEnteredFull=!fullscreen;
    if(quietEnteredFull)send('fullscreen');
  }else if(quietEnteredFull&&fullscreen)send('fullscreen');
  earth.quiet=on;earth.clearHover();
  document.body.classList.toggle('earthOnly',on);
  earth.resize();
}
listen('full',()=>send('fullscreen'));
listen('quiet',()=>quiet(true));
$('stage').ondblclick=()=>{if(earth.quiet)quiet(false)};
const search=$('search');
listen('firstCity',()=>{
  search.focus();
  if($('suggestions').hidden)suggest();
});
listen('allCities',()=>showAlbum());
listen('cityStat',()=>showAlbum());
listen('photoStat',()=>showAlbum('', 'photo'));
listen('videoStat',()=>showAlbum('', 'video'));
function foldLog(folded){
  $('logDetails').hidden=folded;
  $('fold').setAttribute('aria-expanded',String(!folded));
  $('fold').title=folded?'展开足迹':'收起足迹';
}
foldLog(localStorage.getItem('foldLog')==='1');
listen('fold',()=>{
  foldLog(!$('logDetails').hidden);
  if(!nearView)localStorage.setItem('foldLog',$('logDetails').hidden?'1':'0');
});
function suggest(){
  const q=clean(search.value.trim().replace(/市$/,''));
  if(q){
    const exact=[],prefix=[],contains=[];
    for(const city of [...visited,...database]){
      const name=city.key||clean(city.name),en=city.english||'';
      if(name===q||en===q)exact.push(city);
      else if(name.startsWith(q)||en.startsWith(q))prefix.push(city);
      else if(name.includes(q)||en.includes(q))contains.push(city);
    }
    results=unique([...exact,...prefix,...contains]).slice(0,35);
  }else results=unique([...visited,...database.slice(0,4),...database.filter(c=>['1850147','2988507'].includes(c.id))]).slice(0,7);
  $('searchTitle').textContent=importMode?'选择照片所属城市':q?(results.length?'搜索结果':'未找到城市，可手动标记'):visited.length?'我的城市与常用城市':'常用城市';
  $('results').replaceChildren(...results.map((c,i)=>{
    const b=el('button');b.setAttribute('role','option');b.id='suggest-'+i;
    b.classList.toggle('been',visited.some(v=>v.id===c.id));
    b.innerHTML=icon('pin');b.append(el('span',c.name),el('small',c.region||'自定义地点'));
    b.onclick=()=>selectCity(c,importMode);
    b.onpointermove=()=>highlight(i);
    return b;
  }));
  $('manual').querySelector('span').textContent=q?'手动标记「'+search.value.trim()+'」':'在地球上手动标记';
  $('suggestions').hidden=false;$('clear').hidden=false;search.setAttribute('aria-expanded','true');
  $('results').scrollTop=0;highlight(0);
}
function highlight(i,scroll=false){
  cursor=i;
  for(const b of $('results').children){
    const active=b.id==='suggest-'+cursor;
    b.classList.toggle('active',active);b.setAttribute('aria-selected',active);
    if(active&&scroll)b.scrollIntoView({block:'nearest'});
  }
  if(results[cursor])search.setAttribute('aria-activedescendant','suggest-'+cursor);
  else search.removeAttribute('aria-activedescendant');
}
function hideSearch(){
  search.blur();search.value='';$('suggestions').hidden=true;$('clear').hidden=true;
  search.setAttribute('aria-expanded','false');search.removeAttribute('aria-activedescendant');importMode=false;
}
search.oninput=suggest;search.onfocus=suggest;
search.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    if(results.length)highlight((cursor+(e.key==='ArrowDown'?1:-1)+results.length)%results.length,true);
  }else if(e.key==='Enter'){
    e.preventDefault();
    if(results[cursor])selectCity(results[cursor],importMode);
    else if(search.value.trim())$('manual').click();
  }
};
listen('clear',hideSearch);
listen('manual',()=>{customLabel=search.value.trim().slice(0,36);hideSearch();showAtlas();closeCity();setPlacing(true)});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#finder')&&!$('suggestions').hidden)hideSearch()});
function importPhotos(){
  const city=$('album').hidden?selected:visited.find(c=>c.id===galleryCity);
  if(city)send('import',{city:cityInfo(city)});
  else{importMode=true;search.focus();suggest()}
}
listen('import',importPhotos);listen('addCityPhotos',importPhotos);
listen('count',()=>showAlbum());
listen('albumBtn',()=>{if($('album').hidden)showAlbum();else showAtlas()});
listen('folder',()=>send('folder'));
for(const action of ['backup','recover']){
  listen(action,()=>{
    const save=action==='backup';
    $('transfer').querySelector('h2').textContent=save?'保存完整备份':'从备份恢复';
    $('transfer').querySelector('p').textContent=save?
      '将照片、视频、城市、收藏和已移除记录保存为 ZIP 文件。备份含原始文件，请妥善保管。':
      '选择 travel-yolo 导出的 ZIP 备份。相同城市中的重复文件会保留本地记录，现有内容不会被覆盖。';
    $('startTransfer').textContent=save?'选择保存位置':'选择备份';
    listen('startTransfer',()=>{$('transfer').close();send(action)});
    $('transfer').showModal();
  });
}
listen('cancelTransfer',()=>$('transfer').close());
listen('toMap',()=>{showAtlas();closeCity();search.focus()});
function showAtlas(){
  if($('album').hidden)return;
  setChoosing(false);
  $('album').hidden=true;$('atlas').hidden=false;
  $('albumBtn').innerHTML=icon('photos')+'<span>我的相册</span>';
  $('albumBtn').title='我的相册';earth.resize();
}
function showAlbum(city='',category='all'){
  hideSearch();showOptions(false);setPlacing(false);earth.cancel();
  $('atlas').hidden=true;$('album').hidden=false;
  $('albumBtn').innerHTML=icon('globe')+'<span>返回地球</span>';
  $('albumBtn').title='返回地球';
  filter=category;galleryCity=city;
  renderAlbum();$('album').scrollTop=0;
}
const src=path=>{
  const [folder,...rest]=path.split('/');
  return 'https://'+folder+'.travel-yolo.local/'+rest.map(encodeURIComponent).join('/');
};
const clips=new IntersectionObserver(entries=>{
  for(const {isIntersecting,target} of entries){
    if(!target.isConnected){clips.unobserve(target);continue}
    if(isIntersecting&&!target.hasAttribute('src'))target.src=target.dataset.src;
    else if(!isIntersecting&&target.hasAttribute('src')){target.removeAttribute('src');target.load()}
  }
},{rootMargin:'120px'});
function clearClips(parent){for(const v of parent.querySelectorAll('video')){clips.unobserve(v);v.removeAttribute('src');v.load()}}
let choosing=false,rangeAnchor=null,confirmedBatch=null;
const chosen=new Set();
function refreshChecks(){
  const total=chosen.size;
  $('chosenCount').textContent='已选 '+total+' / '+shown.length+' 项';
  $('batchDelete').disabled=$('batchRestore').disabled=!total;
  $('batchRestore').hidden=filter!=='removed';
  $('batchDelete').querySelector('span').textContent=filter==='removed'?'彻底删除':'移除';
  $('allShown').textContent=total===shown.length?'取消全选':'全选当前结果';
  for(const section of $('gallery').children){
    const buttons=section.querySelectorAll('.tile');
    let count=0;
    for(const b of buttons){
      const active=chosen.has(b.dataset.id);
      if(active)count++;
      if(choosing)b.setAttribute('aria-pressed',String(active));
      else b.removeAttribute('aria-pressed');
    }
    section.querySelector('.citySelect').textContent=count===buttons.length?'取消选择':'全选本组';
  }
}
function setChoosing(on){
  choosing=on;rangeAnchor=null;chosen.clear();
  $('album').classList.toggle('choosing',on);
  $('batchBar').hidden=!on;
  $('choose').setAttribute('aria-pressed',String(on));
  refreshChecks();
}
function toggleSet(ids){
  const all=ids.every(id=>chosen.has(id));
  for(const id of ids){if(all)chosen.delete(id);else chosen.add(id)}
  rangeAnchor=null;refreshChecks();
}
function chooseItem(button,shift){
  const id=button.dataset.id;
  if(shift&&rangeAnchor){
    const buttons=Array.from($('gallery').querySelectorAll('.tile'));
    const a=buttons.indexOf(rangeAnchor),b=buttons.indexOf(button);
    for(const tile of buttons.slice(Math.min(a,b),Math.max(a,b)+1))chosen.add(tile.dataset.id);
  }else if(chosen.has(id))chosen.delete(id);
  else chosen.add(id);
  rangeAnchor=button;refreshChecks();
}
listen('choose',()=>setChoosing(!choosing));
listen('exitSelection',()=>setChoosing(false));
listen('allShown',()=>toggleSet(shown.map(p=>p.id)));
listen('batchDelete',()=>confirmBatch(filter==='removed'?'batchPurge':'batchRemove'));
listen('batchRestore',()=>confirmBatch('batchRestore'));
function confirmBatch(action){
  const items=shown.filter(p=>chosen.has(p.id));
  if(!choosing||!items.length)return;
  const purge=action==='batchPurge',restore=action==='batchRestore';
  const verb=purge?'彻底删除':restore?'恢复':'移除';
  confirmedBatch={action,ids:items.map(p=>p.id)};
  $('confirm').querySelector('h2').textContent=verb+'选中的 '+items.length+' 项？';
  const summary='已选 '+mediaCount(items)+'，涉及 '+unique(items.map(p=>p.city)).length+' 个地点。';
  $('confirm').querySelector('p').textContent=summary+(purge?'相册内的副本和缩略图将永久删除，无法撤销。导入前的原文件和已导出的备份不受影响。':restore?'文件会回到各自的城市相册。':'文件会移至「已移除」，可以恢复。');
  $('remove').textContent=verb;
  $('remove').className=restore?'primary':'danger';
  $('confirm').showModal();
}
function tile(p,photos,small=false){
  const button=el('button',null,'tile');
  button.title=p.name;button.setAttribute('aria-label',p.name);
  if(video(p)){
    const clip=el('video');clip.muted=true;clip.preload='metadata';clip.playsInline=true;
    clip.dataset.src=src(p.file)+'#t=0.1';
    const play=el('i',null,'play');play.innerHTML=icon('play');
    button.append(clip,play);clips.observe(clip);
  }else{
    const img=el('img');img.loading='lazy';img.alt=p.name;img.src=src(p.thumb);
    img.onerror=()=>{img.onerror=null;img.src=src(p.file)};
    button.append(img);
  }
  if(p.favorite&&!small){const label=el('span');label.innerHTML=icon('heart');button.append(label)}
  if(!small){
    button.dataset.id=p.id;
    const check=el('i',null,'tileCheck');check.innerHTML=icon('check');button.append(check);
  }
  button.onclick=e=>{
    if(!small&&choosing)chooseItem(button,e.shiftKey);
    else openPhoto(p,photos);
  };
  return button;
}
function renderAlbum(){
  if($('album').hidden)return;
  if(choosing)setChoosing(false);
  for(const b of $('filters').children){
    b.classList.toggle('active',b.dataset.filter===filter);
    b.setAttribute('aria-pressed',b.dataset.filter===filter);
  }
  const pool=filter==='removed'?library.filter(p=>p.removed):available;
  const cities=unique(pool.map(p=>p.city));
  if(!cities.find(c=>c.id===galleryCity))galleryCity='';
  $('cities').replaceChildren(new Option('所有城市',''),...cities.map(c=>new Option(c.name,c.id)));
  $('cities').value=galleryCity;
  shown=pool.filter(p=>(!galleryCity||p.city.id===galleryCity)&&(filter!=='favorite'||p.favorite)
    &&(filter!=='photo'||!video(p))&&(filter!=='video'||video(p)));
  clearClips($('gallery'));
  const groups=groupByCity(shown);
  $('albumSummary').hidden=!shown.length;
  $('albumSummary').textContent=groups.size+' 个地点 · '+mediaCount(shown);
  $('gallery').replaceChildren(...Array.from(groups.values(),items=>{
    const section=el('section',null,'group'),city=items[0].city;
    const title=el('button',null,'groupTitle');
    title.title=city.name+' · '+coord(city);
    title.innerHTML=icon('pin');
    title.append(el('strong',city.name),el('small',city.region||'自定义地点'));
    title.onclick=()=>selectCity(city);
    const grid=el('div',null,'mediaGrid');
    grid.append(...items.map(p=>tile(p,items)));
    const top=el('div',null,'groupHeading'),toggle=el('button','全选本组','citySelect');
    toggle.onclick=()=>toggleSet(items.map(p=>p.id));
    top.append(title,el('small',mediaCount(items)),toggle);
    section.append(top,grid);return section;
  }));
  $('choose').disabled=!shown.length;
  $('empty').hidden=!!shown.length;$('toMap').hidden=filter!=='all';
  $('empty').querySelector('h2').textContent={all:'还没有旅行记录',favorite:'还没有收藏',photo:'还没有照片',video:'还没有视频',removed:'没有已移除的文件'}[filter];
  $('emptyTip').textContent={
    all:'选一座城市，导入旅途中的照片或视频。',
    favorite:'预览时点击爱心，就能在这里找到喜欢的影像。',
    photo:galleryCity?'试试切换城市，或为这座城市导入照片。':'导入的照片会按城市整理在这里。',
    video:galleryCity?'试试切换城市，或为这座城市导入视频。':'导入的视频会按城市整理在这里。',
    removed:'移除的文件可在这里恢复或彻底删除。'
  }[filter];
}
$('cities').onchange=()=>{galleryCity=$('cities').value;renderAlbum()};
for(const btn of $('filters').children)btn.onclick=()=>{filter=btn.dataset.filter;renderAlbum()};
function coverFor(items){
  const cover=el('i',null,'cover');
  const photo=items.find(p=>!video(p));
  cover.innerHTML=icon(photo?'image':'play');
  if(photo){
    const img=el('img');img.alt='';
    img.onerror=()=>img.remove();
    img.src=src(photo.thumb);
    cover.append(img);
  }
  return cover;
}
function updateFilmstrip(index){
  const strip=$('filmstrip'),total=sequence.length;
  const keepFocus=strip.contains(document.activeElement);
  strip.hidden=total<2;
  strip.replaceChildren();
  if(strip.hidden)return;
  // A fixed window of thumbnails keeps large city albums cheap to browse.
  const first=Math.max(0,Math.min(total-7,index-3));
  const frames=sequence.slice(first,first+7).map((item,i)=>{
    const frame=el('button');
    frame.title=item.name;
    frame.setAttribute('aria-label','第 '+(first+i+1)+' 项，'+item.name);
    frame.setAttribute('aria-current',String(first+i===index));
    frame.append(coverFor([item]));
    frame.onclick=()=>openPhoto(item,sequence);
    return frame;
  });
  strip.append(...frames);
  if(keepFocus)frames[index-first].focus({preventScroll:true});
}
function openPhoto(p,photos){
  current=p;sequence=photos;
  if(!$('viewer').open)$('viewer').showModal();
  $('fileName').textContent=p.name;
  $('showCity').textContent=p.city.name;
  $('showCity').disabled=p.removed;
  $('imageBox').classList.remove('zoomed');
  const isVideo=video(p),node=$(isVideo?'player':'original');
  $('player').hidden=!isVideo;$('original').hidden=isVideo;
  $('unavailable').hidden=true;
  const uri=src(p.file);
  if(node.getAttribute('src')!==uri){
    stopMedia();
    node.onerror=()=>{
      node.hidden=true;$('unavailable').hidden=false;
      $('unavailable').textContent=isVideo?'无法播放此视频。请点击上方文件夹图标，使用本机播放器打开。':'无法显示照片，请检查数据文件夹。';
    };
    node.src=uri;
  }
  const index=photos.findIndex(a=>a.id===p.id);
  $('position').textContent=`${index+1} / ${photos.length}`;
  updateFilmstrip(index);
  $('love').classList.toggle('liked',p.favorite);$('love').title=p.favorite?'取消收藏':'收藏';
  $('prev').hidden=$('next').hidden=photos.length<2;
  $('trash').hidden=$('love').hidden=p.removed;$('restore').hidden=$('purge').hidden=!p.removed;
}
function step(n){
  const i=sequence.findIndex(p=>p.id===current.id);
  openPhoto(sequence[(i+n+sequence.length)%sequence.length],sequence);
}
function stopMedia(){
  $('original').onerror=null;$('original').removeAttribute('src');
  const v=$('player');v.onerror=null;v.pause();v.removeAttribute('src');v.load();
}
listen('prev',()=>step(-1));listen('next',()=>step(1));
listen('original',()=>$('imageBox').classList.toggle('zoomed'));
listen('closeViewer',()=>$('viewer').close());
$('viewer').onclose=()=>{
  // A queued close event may arrive after another photo was opened.
  if($('viewer').open)return;
  current=null;sequence=[];$('filmstrip').replaceChildren();stopMedia();
};
listen('showCity',()=>{const city=current.city;$('viewer').close();selectCity(city)});
listen('love',()=>send('favorite',{id:current.id}));
listen('reveal',()=>send('reveal',{id:current.id}));
function confirmRemoval(permanent){
  confirmedBatch=null;
  $('remove').className='danger';
  $('confirm').querySelector('h2').textContent=permanent?'彻底删除这个文件？':'从相册移除？';
  $('confirm').querySelector('p').textContent=permanent?'将永久删除相册内的副本和缩略图，无法撤销。导入前的原文件和已导出的备份不受影响。':'文件保留在本机，可以从「已移除」恢复。';
  $('remove').textContent=permanent?'彻底删除':'移除';
  $('confirm').showModal();
}
listen('trash',()=>confirmRemoval(false));
listen('purge',()=>confirmRemoval(true));
listen('keep',()=>$('confirm').close());
listen('remove',()=>{
  $('confirm').close();
  if(confirmedBatch){
    const {action,ids}=confirmedBatch;
    confirmedBatch=null;
    if(action==='batchPurge')clearClips($('gallery'));
    send(action,{ids});return;
  }
  if(!current)return;
  if(current.removed)stopMedia();
  send(current.removed?'purge':'remove',{id:current.id});
});
listen('restore',()=>send('restore',{id:current.id}));

function renderLog(){
  const videoCount=available.filter(video).length;
  $('countCities').textContent=visited.length;
  $('countPhotos').textContent=available.length-videoCount;
  $('countVideos').textContent=videoCount;
  for(const n of $('stats').querySelectorAll('strong'))n.classList.toggle('long',n.textContent.length>4);
  $('firstTrip').hidden=!!available.length;
  $('recent').hidden=!available.length;
  // The catalogue is newest first. Reuse only existing thumbnails for this short list.
  $('recentCities').replaceChildren(...visited.slice(0,3).map(city=>{
    const items=cityMedia.get(city.id),btn=el('button');
    btn.title='定位到'+city.name;
    const label=el('span');
    label.append(el('strong',city.name),el('small',mediaCount(items)));
    btn.append(coverFor(items),label);
    btn.insertAdjacentHTML('beforeend',icon('right'));
    btn.onclick=()=>selectCity(city);
    return btn;
  }));
}
function update(photos,report){
  for(const p of photos){
    const canonical=catalogue.get(p.city.id);
    if(canonical)p.city=cityInfo(canonical);
  }
  library=photos.sort((a,b)=>b.added.localeCompare(a.added));
  available=library.filter(p=>!p.removed);
  cityMedia=groupByCity(available);
  visited=Array.from(cityMedia.values(),items=>items[0].city);
  renderLog();
  if(report){
    let msg=`已导入 ${report.added} 个文件`;
    if(report.skipped)msg+=`，跳过 ${report.skipped} 个重复文件`;
    if(report.failed)msg+=`，${report.failed} 个失败 · ${report.firstError}`;
    toast(msg,report.failed?6500:3300);
    if(report.added)filter='all';
  }
  renderPanel();renderAlbum();
  earth.setPins(visited,selected);
  if(current&&$('viewer').open){
    const p=library.find(p=>p.id===current.id);
    if(!p||p.removed!==current.removed){
      $('viewer').close();toast(!p?'已彻底删除':p.removed?'已移除，可在相册中恢复':'已恢复到相册');
    }else{
      sequence=sequence.map(item=>item.id===p.id?p:item);
      openPhoto(p,sequence);
    }
  }
  document.body.dataset.count=available.length;
}
const intro=setupIntro(earth);
listen('replay',()=>{showOptions(false);intro.play()});
host?.addEventListener('message',({data})=>{
  if(data.type==='fullscreen'){
    fullscreen=data.active;
    $('full').innerHTML=icon(fullscreen?'contract':'expand');
    $('full').title=fullscreen?'退出全屏 (F11)':'全屏 (F11)';
  }else if(data.type==='progress'){
    $('busy').hidden=false;$('status').textContent=(data.label||'正在导入')+(data.total?`   ${data.done} / ${data.total}`:'…');
    if(data.total){$('progress').max=data.total;$('progress').value=data.done}
    else $('progress').removeAttribute('value');
  }else if(data.type==='library'){
    $('busy').hidden=true;update(data.photos,data.report);
    if(data.result)toast(data.result);
  }else{
    if(data.type==='error'){$('busy').hidden=true;if($('viewer').open)$('viewer').close()}
    toast(data.message,5000);
  }
});
document.addEventListener('keydown',e=>{
  if(!$('intro').hidden){intro.finish();e.preventDefault();return}
  if(e.isComposing||!$('busy').hidden||$('confirm').open||$('newCity').open||$('transfer').open)return;
  if(earth.quiet){
    if(e.repeat)return;
    if(['Escape','h','H','F11'].includes(e.key)){e.preventDefault();quiet(false)}
    return;
  }
  if(e.key==='F11'){e.preventDefault();if(!e.repeat)send('fullscreen');return}
  if($('viewer').open){
    if(e.target===$('player'))return;
    if(e.key==='ArrowLeft')step(-1);
    if(e.key==='ArrowRight')step(1);
    return;
  }
  if(choosing && $('suggestions').hidden && e.target.tagName!=='INPUT'){
    if(e.key==='Escape'){setChoosing(false);return}
    if(e.ctrlKey&&e.key.toLowerCase()==='a'){
      e.preventDefault();for(const p of shown)chosen.add(p.id);refreshChecks();return;
    }
    if(e.key==='Delete'&&!e.repeat&&chosen.size){$('batchDelete').click();return}
  }
  if(e.key==='Escape'){
    if(!$('suggestions').hidden)hideSearch();
    else if(!$('viewOptions').hidden)showOptions(false);
    else if(placing)setPlacing(false);
    else if(!$('album').hidden)showAtlas();
    else if(selected)closeCity();
    else if(fullscreen)send('fullscreen');
  }
  if(e.target.tagName==='INPUT'&&e.target.type!=='checkbox'||e.target.tagName==='SELECT')return;
  if(e.key==='/'){e.preventDefault();search.focus()}
  if(!$('atlas').hidden&&$('suggestions').hidden){
    if(e.key.toLowerCase()==='h'&&!e.ctrlKey&&!e.altKey&&!e.repeat)quiet(true);
    if(e.key==='+'||e.key==='=')earth.scale(1.38);
    if(e.key==='-')earth.scale(1/1.38);
  }
});
function drawStars(){stars($('stars'))}
async function loadCities(){
  const response=await fetch('assets/cities.json');
  const rows=await response.json();
  // Build the lookup in short batches to keep keyboard and skip input responsive.
  const cities=[],lookup=new Map();
  for(let i=0;i<rows.length;i++){
    const [id,name,region,lat,lon,en,rank]=rows[i];
    const city={id,name,region,lat,lon,key:clean(name),english:clean(en),rank};
    cities.push(city);
    lookup.set(id,city);
    if(i%2048===2047)await new Promise(resolve=>setTimeout(resolve,0));
  }
  database=cities;
  catalogue=lookup;
  if(library.length)update(library);
  if(!$('suggestions').hidden)suggest();
}
async function start(){
  // Let the opening screen paint before uploading the globe textures.
  if(!$('intro').hidden)await new Promise(resolve=>requestAnimationFrame(resolve));
  drawStars();
  window.addEventListener('resize',drawStars);
  if(host)send('init');
  else renderLog();
  await Promise.all([loadCities(),earth.init()]);
  $('loading').hidden=true;
  document.body.dataset.ready='true';
}
start().catch(error=>{
  $('loading').textContent='加载失败，请检查 code 文件夹';
  document.body.dataset.error=String(error);
}).finally(intro.ready);
