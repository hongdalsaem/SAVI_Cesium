import {parseTLE,VDES_ID} from '../scenario/model.js';
import {tle,MU} from '../model.js';
import {LANE_NAMES,laneFor,laneInterval,densityInterval,sampleDue,predictionSeconds,predictEcef} from '../simulation/networkCadence.js';
import {commercialSample,recordFor} from '../simulation/commercialSample.js';
import {footprintGpuLayer} from './footprintGpu.js';
import {coverageMode,densityLayer,mixDensity} from './coverageDensity.js';
import {orbitDescriptor} from '../simulation/orbitPaths.js';
import {networkPointLayer} from './networkPoints.js';
export function prepareNetworks(S,networks,epoch,state,checkDate=epoch,deferLarge=false){
 return networks.filter(n=>n.id!==VDES_ID).map(n=>{
 const parsed=n.source==='tle'?parseTLE(n.tle):null,defer=deferLarge&&parsed?.length>=1000;
 const raw=parsed?parsed.map(t=>{if(defer)return {id:t.id,name:t.name,lines:t.lines};let rec=null;try{rec=S.twoline2satrec(...t.lines)}catch{}return {id:t.id,name:t.name,rec};}):Array.from({length:n.planes*n.count},(_,i)=>{
 const plane=Math.floor(i/n.count),s={id:'D'+(i+1),name:'Demo '+(i+1),plane,inc:n.inc,alt:n.alt,raan:360*plane/n.planes,anomaly:(360*(i%n.count)/n.count+plane*180/n.count)%360,period:2*Math.PI*Math.sqrt((6378.137+n.alt)**3/MU)};
 return {...s,rec:S.twoline2satrec(...tle(s,i,epoch))};});
 const g=S.gstime?.(checkDate);let valid=0;
 for(const s of raw){s.id='NET-'+n.id+'-'+s.id;if(defer)continue;s.period??=2*Math.PI/(s.rec?.no||NaN)*60;let q=null;if(s.rec)try{q=state(s,checkDate,g,false)}catch{}if(q)valid++;else if(n.source==='synthetic')throw Error(n.name+': propagation failed for '+s.name);}
 return {n,sats:raw,valid:defer?null:valid,shown:false,sampleFirst:-1};
 });
}
export function networks(C,S,v,earth,$,state,refresh,onSample=()=>{},orbitTracks,linkLayer){
 const points=networkPointLayer(C,v,earth,$),density=densityLayer(C,v,earth,$);
 const lanes=LANE_NAMES.map(id=>({id,footprints:footprintGpuLayer(C,v,earth,$),groups:[],records:[],worker:null,failed:false,timer:null,pending:null,signature:null,lastWall:-Infinity,lastMs:NaN,lastDensityWall:-Infinity,sampleMs:null,densityMs:null,accum:null,densityCount:0,count:0,workMs:0,interval:50,requests:0,accepted:0,discarded:0,los:[]}));
 let groups=[],groupById=new Map(),shipById=new Map(),mode='individual',lastCost=0,latestMaritime=null,serial=0;
 const css=n=>C.Color.fromCssColorString(n.color);
 const active=lane=>lane.groups.filter(g=>g.n.enabled&&g.sats.length);
 function stop(l){l.worker?.terminate();l.worker=null;if(l.timer!==null)clearTimeout(l.timer);l.timer=null;l.pending=null;}
 function startWorker(l){stop(l);l.failed=false;if(!l.records.some(g=>g.records.length))return;
  try{const w=new Worker('/js/simulation/commercialWorker.js');l.worker=w;w.onmessage=e=>{if(l.worker!==w)return;const m=e.data;if(m.type==='error'){failWorker(l,m.message);return;}if(m.type==='sample')consume(l,m);};w.onerror=e=>{if(l.worker===w)failWorker(l,e.message);};w.postMessage({type:'init',groups:l.records});}
  catch(e){failWorker(l,e.message,false);}
 }
 function failWorker(l,message,schedule=true){console.warn('Commercial '+l.id+' Worker unavailable; time-sliced fallback:',message);stop(l);l.failed=true;l.lastWall=-Infinity;l.lastMs=NaN;l.lastDensityWall=-Infinity;if(schedule&&latestMaritime)update(C.JulianDate.toDate(v.clock.currentTime),latestMaritime);}
 function updateLinks(){
  const links=[],ms=+C.JulianDate.toDate(v.clock.currentTime),smooth=$('networkMotion')?.value!=='exact';
  if($('links').checked&&latestMaritime?.chosen.size){
   for(const l of lanes)for(const row of l.los){if(!latestMaritime.chosen.has(row.ship))continue;const g=groupById.get(row.network),ship=shipById.get(row.ship);
    if(!g?.n.enabled||!ship?.ecefPosition||!row.best)continue;
    const dt=predictionSeconds(ms,l.sampleMs,smooth),xyz=predictEcef(row.best.xyz,row.best.velocity,dt);
    links.push({id:g.n.id+'-'+ship.id,from:ship.ecefPosition,to:new C.Cartesian3(...xyz),color:css(g.n)});
   }
  }
  linkLayer?.setCommercial(links);
 }
 function publishInfo(maritime){
  if(!maritime)return;
  const info=new Map(maritime.ships.map(s=>[s.id,[]])),rows=new Map();
  for(const l of lanes)for(const row of l.los){if(!rows.has(row.network))rows.set(row.network,[]);rows.get(row.network).push(row);}
  for(const g of groups){if(!g.n.enabled)continue;
   for(const row of rows.get(g.n.id)||[]){if(!info.has(row.ship))continue;const n=g.n,best=row.best;info.get(row.ship).push(n.name+(n.source==='synthetic'?' [DEMO]':'')+': '+(!row.valid?'NO DATA':best?'LOS · '+row.count+' · EL '+best.e.toFixed(0)+'°':'NO LOS'));}
  }
  for(const s of maritime.ships)maritime.networkInfo(s,info.get(s.id).join('\n'));
 }
 function mergeCoverage(){const n=lanes.reduce((sum,l)=>sum+l.densityCount,0);if(n)density.setPixels(mixDensity(lanes.map(l=>l.accum)),n);else density.clear();}
 function clearCoverage(l){l.footprints.clear();l.densityCount=0;l.accum=null;l.densityMs=null;l.lastDensityWall=-Infinity;}
 function consume(l,m){
  const job=l.pending;if(!job||job.id!==m.id)return;l.pending=null;l.workMs=m.workerMs;
  if(job.signature!==l.signature||job.maritime!==latestMaritime){l.discarded++;l.lastWall=-Infinity;l.lastMs=NaN;l.lastDensityWall=-Infinity;if(latestMaritime)update(C.JulianDate.toDate(v.clock.currentTime),latestMaritime);return;}
  const start=performance.now();
  for(const pos of m.positions){const g=groupById.get(pos.id);if(!g?.n.enabled)continue;
   g.shown=true;g.sampleFirst=pos.first;points.set(g.n.id,pos,css(g.n),g.sats.length>=1000?3:5,m.ms);
   if(g.valid!==pos.valid){g.valid=pos.valid;updateCount(g);}
  }
  l.los=m.los;l.sampleMs=m.ms;l.accepted++;l.footprints.setPacked(m.packed,m.ms);
  if(m.densityUpdated){l.accum=m.accum;l.densityCount=m.densityCount;l.densityMs=m.ms;mergeCoverage();}
  publishInfo(latestMaritime);updateLinks();syncOrbitSelection();
  lastCost=performance.now()-start;onSample();v.scene.requestRender();
 }
 function updateCount(g){if(!g.countLabel)return;const n=g.sats.length,valid=g.valid;
  g.countLabel.textContent=n?(g.n.source==='synthetic'?'DEMO ':'')+(valid===null?n+' …':valid<n?valid+'/'+n:n):'No TLE';
  g.countLabel.title=n?(valid===null?n+' catalog records · awaiting first propagation':valid<n?(n-valid)+' records currently cannot be propagated; retained in catalog':n+' catalog records'):'No TLE';
  g.countLabel.classList.toggle('ready',n>0&&valid===n);g.countLabel.classList.toggle('catalogWarning',valid!==null&&valid<n);
 }
 function list(){const host=$('networkList');host.replaceChildren();for(const g of groups){const row=document.createElement('div');row.className='networkRow';const sw=document.createElement('span');sw.className='networkSwatch';sw.style.background=g.n.color;const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=g.n.enabled&&g.sats.length>0;c.disabled=!g.sats.length;c.title=g.sats.length?'Show/hide network':'Load a TLE or synthetic demo in Scenario Designer';c.onchange=()=>{g.n.enabled=c.checked;refresh()};l.append(c,g.n.name);const count=document.createElement('span');count.className='networkCount';g.countLabel=count;updateCount(g);row.append(sw,l,count);host.append(row);}}
 function replace(prepared){
  for(const l of lanes){stop(l);clearCoverage(l);l.los=[];l.signature=null;l.sampleMs=null;l.lastWall=-Infinity;l.lastMs=NaN;l.workMs=0;l.count=0;}
  groups=prepared;groupById=new Map(groups.map(g=>[g.n.id,g]));density.clear();points.clear();linkLayer?.setCommercial([]);orbitTracks?.setCommercial([]);
  for(const g of groups){g.shown=false;g.sampleFirst=-1;const first=new Map();if(g.n.source==='synthetic')for(const s of g.sats)if(!first.has(s.plane))first.set(s.plane,s);g.orbitRepresentatives=[...first.values()];}
  for(const l of lanes){l.groups=groups.filter(g=>laneFor(g.sats.length)===l.id);l.records=l.groups.map(g=>({id:g.n.id,el:g.n.el,color:css(g.n),records:g.sats.map(s=>({rec:s.rec,lines:s.lines}))}));}
  for(const l of lanes)startWorker(l);
  list();syncOrbitSelection();
 }
 function cooperate(l,message,job){
  const iterator=commercialSample(S,l.records,message);
  function slice(){
   l.timer=null;if(l.pending!==job)return;
   if(job.signature!==l.signature||job.maritime!==latestMaritime){l.pending=null;l.discarded++;l.lastWall=-Infinity;l.lastMs=NaN;l.lastDensityWall=-Infinity;update(C.JulianDate.toDate(v.clock.currentTime),latestMaritime);return;}
   try{const end=performance.now()+4;let r;do{r=iterator.next();if(r.done){consume(l,r.value);return;}}while(performance.now()<end);l.timer=setTimeout(slice,0);}
   catch(e){console.error('Commercial fallback sample failed',e);l.pending=null;l.lastWall=performance.now();}
  }
  l.timer=setTimeout(slice,0);
 }
 function update(date,maritime,forceTime=false){
  const wall=performance.now(),ms=+date,shipChanged=latestMaritime!==maritime;latestMaritime=maritime;
  if(shipChanged)shipById=new Map(maritime.ships.map(s=>[s.id,s]));
  const count=lanes.reduce((n,l)=>n+active(l).reduce((m,g)=>m+g.sats.length,0),0);mode=coverageMode($('commercialFootprints').value,count);
  const coverage=$('coverage').checked;let changed=false;
  for(const l of lanes){
   const enabled=active(l),ids=enabled.map(g=>g.n.id),n=enabled.reduce((sum,g)=>sum+g.sats.length,0);
   l.count=n;l.interval=laneInterval(n,l.workMs);
   const sig=JSON.stringify([ids,mode,coverage]);
   if(sig!==l.signature||shipChanged||forceTime){
    const configChanged=sig!==l.signature;l.signature=sig;l.lastWall=-Infinity;l.lastMs=NaN;l.lastDensityWall=-Infinity;if(l.pending)l.pending.signature='stale';
    if(configChanged){clearCoverage(l);for(const g of l.groups)if(!g.n.enabled){points.hide(g.n.id);g.shown=false;g.sampleFirst=-1;}l.los=l.los.filter(r=>ids.includes(r.network));changed=true;}
    if(shipChanged||forceTime){l.los=[];changed=true;}
    if(!n){l.sampleMs=null;l.workMs=0;}
   }
   if(!n||l.pending||!sampleDue(ms,wall,l.lastMs,l.lastWall,l.interval))continue;
   const densityDue=coverage&&mode==='density'&&wall-l.lastDensityWall>=densityInterval(n);
   if(densityDue)l.lastDensityWall=wall;
   l.lastWall=wall;l.lastMs=ms;const id=++serial,job={id,signature:l.signature,maritime};l.pending=job;l.requests++;
   const message={type:'sample',id,ms,enabled:ids,mode,coverage,densityDue,mixDensity:true,ships:maritime.ships.filter(s=>s.geo).map(s=>({id:s.id,geo:s.geo}))};
   if(l.worker){try{l.worker.postMessage(message);}catch(e){failWorker(l,e.message);}}
   else cooperate(l,message,job);
  }
  if(changed){mergeCoverage();publishInfo(maritime);syncOrbitSelection();}
  updateLinks();
 }
 function syncOrbitSelection(){
  if(!orbitTracks)return;const list=[];
  for(const g of groups){if(!g.n.enabled)continue;
   const sample=g.n.source==='synthetic'?g.orbitRepresentatives:[g.sats[g.sampleFirst]].filter(Boolean);
   for(const s of sample){const rec=recordFor(S,s);if(!rec)continue;s.period??=2*Math.PI/rec.no*60;if(Number.isFinite(s.period))list.push(orbitDescriptor(s,css(g.n).withAlpha(.6),96,1));}
  }
  orbitTracks.setCommercial(list);
 }
 const sampleTime=()=>{const t=lanes.filter(l=>l.count&&l.sampleMs!==null).map(l=>l.sampleMs);return t.length?Math.min(...t):null;};
 return {replace,update,refreshLinks:updateLinks,footprintCount:()=>lanes.reduce((n,l)=>n+l.footprints.count,0)+density.count,footprintMode:()=>mode,lastCost:()=>lastCost,workerCost:()=>Math.max(...lanes.map(l=>l.workMs)),workerActive:()=>lanes.some(l=>l.worker&&l.count&&l.workMs>0),sampleTime,
  stats:()=>({...points.stats(),requests:lanes.reduce((n,l)=>n+l.requests,0),accepted:lanes.reduce((n,l)=>n+l.accepted,0),discarded:lanes.reduce((n,l)=>n+l.discarded,0),pending:lanes.some(l=>!!l.pending),workerFailed:lanes.some(l=>l.failed&&l.count),worker:lanes.some(l=>l.worker&&l.count),sampleTime:sampleTime(),lanes:lanes.map(l=>({id:l.id,count:l.count,interval:l.interval,cost:l.workMs,sampleMs:l.sampleMs,densityMs:l.densityMs,pending:!!l.pending,worker:!!l.worker,fallback:l.failed,accepted:l.accepted,requests:l.requests}))})};
}
