import {parseTLE,VDES_ID} from '../scenario/model.js';
import {tle,MU} from '../model.js';
import {commercialVisibility,commercialInterval} from '../simulation/commercialVisibility.js';
import {footprintGpuLayer,densityFactor} from './footprintGpu.js';
import {footprint} from '../model.js';
import {coverageMode,densityLayer} from './coverageDensity.js';
export function prepareNetworks(S,networks,epoch,state,checkDate=epoch){
 return networks.filter(n=>n.id!==VDES_ID).map(n=>{
 const raw=n.source==='tle'?parseTLE(n.tle).map(t=>{let rec=null;try{rec=S.twoline2satrec(...t.lines)}catch{}return {id:t.id,name:t.name,rec};}):Array.from({length:n.planes*n.count},(_,i)=>{
 const plane=Math.floor(i/n.count),s={id:'D'+(i+1),name:'Demo '+(i+1),plane,inc:n.inc,alt:n.alt,raan:360*plane/n.planes,anomaly:(360*(i%n.count)/n.count+plane*180/n.count)%360,period:2*Math.PI*Math.sqrt((6378.137+n.alt)**3/MU)};
 return {...s,rec:S.twoline2satrec(...tle(s,i,epoch))};});
 const g=S.gstime?.(checkDate);let valid=0;
 for(const s of raw){s.id='NET-'+n.id+'-'+s.id;s.period??=2*Math.PI/(s.rec?.no||NaN)*60;let q=null;if(s.rec)try{q=state(s,checkDate,g,false)}catch{}if(q)valid++;else if(n.source==='synthetic')throw Error(n.name+': propagation failed for '+s.name);}
 return {n,sats:raw,valid,shown:false};
 });
}
export function networks(C,S,v,earth,$,state,refresh,onSample=()=>{}){
 const points=v.scene.primitives.add(new C.PointPrimitiveCollection()),overlay=new C.CustomDataSource('commercial links and footprints'),orbits=new C.CustomDataSource('commercial orbits');v.dataSources.add(overlay);v.dataSources.add(orbits);
 const footprints=footprintGpuLayer(C,v,earth,$),density=densityLayer(C,v,earth,$);
 let groups=[],lastOrbit=NaN,lastWall=-Infinity,mode='individual',lastCost=0,workerCost=0,sampleTime=null,worker=null,pending=null,serial=0,latestMaritime=null,signature='',appearanceSignature='';
 const css=n=>C.Color.fromCssColorString(n.color);
 const pointRotation=new C.Matrix3(),pointMatrix=new C.Matrix4();
 function syncFrame(){if(earth.space()){C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(v.clock.currentTime),pointRotation);C.Matrix4.fromRotationTranslation(pointRotation,C.Cartesian3.ZERO,pointMatrix);}else C.Matrix4.clone(C.Matrix4.IDENTITY,pointMatrix);points.modelMatrix=pointMatrix;}
 v.scene.preUpdate.addEventListener(syncFrame);
 function startWorker(){if(worker)worker.terminate();worker=null;pending=null;if(groups.reduce((n,g)=>n+g.sats.length,0)<1000)return;
  try{const w=new Worker('/js/simulation/commercialWorker.js');worker=w;w.onmessage=e=>{if(worker!==w)return;const m=e.data;if(m.type==='error'){failWorker(m.message);return;}if(m.type==='sample')consume(m);};w.onerror=e=>{if(worker===w)failWorker(e.message);};w.postMessage({type:'init',groups:groups.map(g=>({id:g.n.id,el:g.n.el,color:css(g.n),recs:g.sats.map(s=>s.rec)}))});}catch(e){failWorker(e.message);}
 }
 function failWorker(message){console.warn('Commercial worker unavailable; falling back to main thread:',message);worker?.terminate();worker=null;pending=null;workerCost=0;lastWall=-Infinity;if(latestMaritime)setTimeout(()=>{if(!worker&&latestMaritime)update(C.JulianDate.toDate(v.clock.currentTime),latestMaritime,true)},0);}
 function hideDisabled(){for(const g of groups)if(!g.n.enabled&&g.shown){for(const s of g.sats){s.point.show=false;s.state=null;}g.shown=false;}}
 function setPosition(s,xyz,i){const k=3*i,ok=Number.isFinite(xyz[k]);s.point.show=ok;if(!ok){s.state=null;return;}s.cart??=new C.Cartesian3();s.cart.x=xyz[k];s.cart.y=xyz[k+1];s.cart.z=xyz[k+2];s.point.position=s.cart;s.state={cart:s.cart};}
 function consume(m){
  const job=pending;if(!job||job.id!==m.id)return;pending=null;workerCost=m.workerMs;
  if(job.signature!==signature||job.maritime!==latestMaritime){lastWall=-Infinity;update(C.JulianDate.toDate(v.clock.currentTime),latestMaritime,true);return;}
  const start=performance.now(),maritime=latestMaritime,info=new Map(maritime.ships.map(s=>[s,[]])),byId=new Map(groups.map(g=>[g.n.id,g]));
  overlay.entities.removeAll();for(const pos of m.positions){const g=byId.get(pos.id);if(!g?.n.enabled)continue;g.shown=true;for(let i=0;i<g.sats.length;i++)setPosition(g.sats[i],pos.xyz,i);if(g.valid!==pos.valid){g.valid=pos.valid;updateCount(g);}}
  for(const row of m.los){const g=byId.get(row.network),ship=maritime.ships.find(s=>s.id===row.ship);if(!g?.n.enabled||!ship)continue;const n=g.n,best=row.best,col=css(n);info.get(ship).push(n.name+(n.source==='synthetic'?' [DEMO]':'')+': '+(!row.valid?'NO DATA':best?'LOS · '+row.count+' · EL '+best.e.toFixed(0)+'°':'NO LOS'));const sat=best&&g.sats[best.index];if(sat?.state&&maritime.chosen.has(ship.id)&&$('links').checked)overlay.entities.add({polyline:{positions:[ship.position,earth.transform(sat.cart)],arcType:C.ArcType.NONE,width:2,material:col}});}
  for(const [s,lines] of info)maritime.networkInfo(s,lines.join('\n'));
  footprints.setPacked(m.packed,m.ms);density.setPixels(m.pixels,m.densityCount);updateOrbits(new Date(m.ms),job.force);
  lastCost=performance.now()-start;sampleTime=m.ms;onSample();
 }

 function updateCount(g){if(!g.countLabel)return;const n=g.sats.length,valid=g.valid;g.countLabel.textContent=n?(g.n.source==='synthetic'?'DEMO ':'')+(valid<n?valid+'/'+n:n):'No TLE';g.countLabel.title=n?(valid<n?(n-valid)+' records currently cannot be propagated; retained in catalog':n+' catalog records'):'No TLE';g.countLabel.classList.toggle('ready',n>0&&valid===n);g.countLabel.classList.toggle('catalogWarning',valid<n);}
 function list(){const host=$('networkList');host.replaceChildren();for(const g of groups){const row=document.createElement('div');row.className='networkRow';const sw=document.createElement('span');sw.className='networkSwatch';sw.style.background=g.n.color;const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=g.n.enabled&&g.sats.length>0;c.disabled=!g.sats.length;c.title=g.sats.length?'Show/hide network':'Load a TLE or synthetic demo in Scenario Designer';c.onchange=()=>{g.n.enabled=c.checked;lastOrbit=NaN;refresh()};l.append(c,g.n.name);const count=document.createElement('span');count.className='networkCount';g.countLabel=count;updateCount(g);row.append(sw,l,count);host.append(row);}}
 function replace(prepared){groups=prepared;footprints.clear();density.clear();points.removeAll();overlay.entities.removeAll();orbits.entities.removeAll();lastOrbit=NaN;lastWall=-Infinity;for(const g of groups){g.shown=false;const color=css(g.n),pixelSize=g.sats.length>=1000?3:5;for(const s of g.sats)s.point=points.add({position:C.Cartesian3.ZERO,pixelSize,color,show:false});}list();startWorker();}
 function update(date,maritime,force=false){
 const wall=performance.now(),activeCount=groups.reduce((n,g)=>n+(g.n.enabled?g.sats.length:0),0);
 latestMaritime=maritime;mode=coverageMode($('commercialFootprints').value,activeCount);
 const sig=JSON.stringify([groups.filter(g=>g.n.enabled).map(g=>g.n.id),mode,$('coverage').checked,$('frame').value,$('links').checked,[...maritime.chosen]]);
 const appearance=JSON.stringify([groups.filter(g=>g.n.enabled).map(g=>g.n.id),mode,$('coverage').checked]);if(appearance!==appearanceSignature){appearanceSignature=appearance;footprints.clear();density.clear();hideDisabled();}
 if(sig!==signature){signature=sig;force=true;overlay.entities.removeAll();}
 if(worker&&activeCount>=1000){
  if(pending){if(force)pending.signature='stale';return;}
  if(!force&&wall-lastWall<commercialInterval(activeCount))return;
  lastWall=wall;const id=++serial;pending={id,signature,maritime,force};
  worker.postMessage({type:'sample',id,ms:+date,enabled:groups.filter(g=>g.n.enabled).map(g=>g.n.id),mode,coverage:$('coverage').checked,ships:maritime.ships.filter(s=>s.geo).map(s=>({id:s.id,geo:s.geo}))});return;
 }
 if(pending){pending.signature='stale';return;}
 if(!force&&wall-lastWall<commercialInterval(activeCount))return;
 workerCost=0;const start=performance.now();lastWall=wall;overlay.entities.removeAll();const entries=[],densityGroups=[];const info=new Map(maritime.ships.map(s=>[s,[]])),ms=+date,gstime=S.gstime(date);
 
 for(const g of groups){const n=g.n,col=css(n),sats=g.sats;
 if(!n.enabled){if(g.shown)for(const s of sats){s.point.show=false;s.state=null;}g.shown=false;continue;}
 g.shown=true;let valid=0;
 for(const s of sats){s.state=null;if(s.rec)try{s.state=state(s,date,gstime,false)}catch{}s.point.show=!!s.state;if(s.state){valid++;s.point.position=s.state.cart;}}
 if(valid!==g.valid){g.valid=valid;updateCount(g);}
 if($('coverage').checked&&mode!=='off'){const caps=[];for(const s of sats){if(!s.state)continue;s.state.geo??=S.eciToGeodetic(s.state.teme,gstime);const q=s.state.geo,angle=footprint(q.height,n.el);if(!(angle>0&&q.height>0))continue;if(mode==='density')caps.push({lat:q.latitude,lon:q.longitude,angle});else entries.push({q:s.state,mask:n.el,color:col,density:densityFactor(valid,angle)});}if(caps.length)densityGroups.push({color:col,caps});}
 for(const ship of maritime.ships){if(!ship.geo)continue;const {count,best}=commercialVisibility(S,ship.geo,sats,n.el);info.get(ship).push(n.name+(n.source==='synthetic'?' [DEMO]':'')+': '+(!valid?'NO DATA':best?'LOS · '+count+' · EL '+best.e.toFixed(0)+'°':'NO LOS'));
 if(best&&maritime.chosen.has(ship.id)){if($('links').checked)overlay.entities.add({polyline:{positions:[ship.position,earth.transform(best.s.state.cart)],arcType:C.ArcType.NONE,width:2,material:col}});}}

 }
 footprints.set(entries,date);if(mode==='density')density.set(densityGroups);else density.clear();
 for(const [s,lines] of info)maritime.networkInfo(s,lines.join('\n'));
 updateOrbits(date,force);
 lastCost=performance.now()-start;sampleTime=+date;onSample();
 }
 function updateOrbits(date,force){const ms=+date; if(force||!Number.isFinite(lastOrbit)||Math.abs(ms-lastOrbit)>30000){lastOrbit=ms;orbits.entities.removeAll();if($('orbit').checked)for(const g of groups.filter(x=>x.n.enabled)){
 const sample=g.n.source==='synthetic'?g.sats.filter(s=>s.plane!=null&&s===g.sats.find(x=>x.plane===s.plane)):g.sats.filter(s=>s.state).slice(0,1);
 for(const s of sample){if(!Number.isFinite(s.period))continue;const path=[];for(let i=0;i<=96;i++){let p=null;try{p=state(s,new Date(ms+(i/96-.5)*s.period*1000),undefined,false)}catch{}if(!p)break;path.push(earth.space()?new C.Cartesian3(p.teme.x*1000,p.teme.y*1000,p.teme.z*1000):p.cart);}if(path.length===97)orbits.entities.add({polyline:{positions:path,arcType:C.ArcType.NONE,width:1,material:css(g.n).withAlpha(.6)}});}
 }}
}
 return {replace,update,footprintCount:()=>footprints.count+density.count,footprintMode:()=>mode,lastCost:()=>lastCost,workerCost:()=>workerCost,workerActive:()=>!!worker&&workerCost>0,sampleTime:()=>sampleTime};
}
