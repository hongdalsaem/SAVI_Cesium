import {defaults,design} from '../model.js';
import {fleet,route,makeRoute} from '../simulation/vesselMotion.js';
export const clone=x=>JSON.parse(JSON.stringify(x));
const names=['IRIDIUM','INMARSAT','VSAT','STARLINK','ONEWEB'];
const colors=['#d0b17c','#c49bd9','#d78f89','#79aee3','#b6c681'];
export const VDES_ID='VDES';
export const MAX_VDES_RECORDS=288;
export const defaultVDES=()=>({id:VDES_ID,name:'VDES',color:'#65c6ae',enabled:true,source:'planes',tle:''});
export const vdesNetwork=s=>s.networks.find(n=>n.id===VDES_ID)??defaultVDES();
export const commercialNetworks=s=>s.networks.filter(n=>n.id!==VDES_ID);
export function baseline(vdesTLE){
 return {version:1,el:defaults.el,planes:Array.from({length:defaults.planes},(_,i)=>({id:'P'+(i+1),name:'Plane '+(i+1),alt:defaults.alt,inc:defaults.inc,count:defaults.count,raan:i*defaults.raan,phase:i*defaults.phase})),networks:[...names.map((name,i)=>({id:name,name,color:colors[i],enabled:false,source:'tle',tle:'',alt:1000,inc:80,planes:1,count:4,el:10})),{...defaultVDES(),...(vdesTLE===undefined?{}:{source:'tle',tle:vdesTLE})}],stations:[],routes:[{id:'arctic',name:'Busan – Rotterdam (illustrative)',points:clone(route)}],vessels:fleet.map(s=>({...s,routeId:'arctic'}))};
}
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const number=(x,min,max,label,int=false)=>check(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max&&(!int||Number.isInteger(x)), 'Invalid '+label+' ('+min+'–'+max+')');
const rows=(x,max,label)=>{check(Array.isArray(x)&&x.length<=max,'Invalid '+label+' list (max '+max+')');const ids=new Set();for(const a of x){check(a&&typeof a.id==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(a.id)&&!ids.has(a.id),'Invalid or duplicate '+label+' ID');ids.add(a.id);check(typeof a.name==='string'&&a.name.trim()&&a.name.length<=80,'Invalid '+label+' name');}return ids;};
// Shared import/validation limits. Catalog counts refer to ALL records, not a display sample.
export const MAX_TLE_BYTES=10*1024*1024;
export const MAX_TLE_RECORDS=20000;
export const MAX_COMMERCIAL_RECORDS=30000;
export const MAX_SCENARIO_BYTES=64*1024*1024;
export function parseTLE(text){
 check(typeof text==='string','TLE data must be text');
 check(text.length<=MAX_TLE_BYTES&&new TextEncoder().encode(text).length<=MAX_TLE_BYTES,'TLE file exceeds 10 MiB');
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
 const result=[],ids=new Set();
 let i=0;
 function next(){while(i<lines.length){const lineNo=++i,value=lines[lineNo-1].trimEnd();if(value.trim())return {value,lineNo};}return null;}
 let item;
 while((item=next())){
  let name='';
  if(!item.value.startsWith('1 ')){name=item.value.replace(/^0 /,'').trim();item=next();}
  const a=item?.value,bItem=next(),b=bItem?.value;
  check(a?.startsWith('1 ')&&b?.startsWith('2 ')&&a.length===69&&b.length===69,'Expected complete 69-character TLE pair near line '+(item?.lineNo??i));
  const id=a.slice(2,7).trim();
  check(id&&id===b.slice(2,7).trim()&&!ids.has(id),'Invalid or duplicate TLE catalog ID '+id+' near line '+item.lineNo);
  for(const [line,lineNo] of [[a,item.lineNo],[b,bItem.lineNo]]){
   let sum=0;for(let j=0;j<68;j++){const c=line.charCodeAt(j);if(c>=48&&c<=57)sum+=c-48;else if(c===45)sum++;}
   check(/^\d$/.test(line[68])&&sum%10===Number(line[68]),'Invalid TLE checksum: '+id+' (line '+lineNo+')');
  }
  ids.add(id);result.push({id,name:name||id,lines:[a,b]});
  check(result.length<=MAX_TLE_RECORDS,'TLE catalog exceeds '+MAX_TLE_RECORDS.toLocaleString('en-US')+' records per network');
 }
 return result;
}
export function validate(s){
 check(s?.version===1,'Unsupported scenario schema');number(s.el,0,89,'VDES elevation');
 rows(s.planes,12,'plane');for(const p of s.planes){design({alt:p.alt,inc:p.inc,planes:1,count:p.count,raan:p.raan,phase:p.phase,el:s.el});}
 // Migrate older schema-1 files without changing their original planes/elevation.
 s=clone(s);rows(s.networks,21,'network');
 if(!s.networks.some(n=>n.id===VDES_ID))s.networks.push(defaultVDES());
 rows(s.networks,21,'network');check(commercialNetworks(s).length<=20,'Maximum 20 commercial networks');
 const vd=vdesNetwork(s);check(vd.name==='VDES'&&typeof vd.enabled==='boolean'&&['planes','tle'].includes(vd.source),'Invalid VDES network settings');
 check(/^#[0-9a-f]{6}$/i.test(vd.color),'Invalid VDES network color');
 const catalog=parseTLE(vd.tle);check(catalog.length<=MAX_VDES_RECORDS,'VDES supports up to '+MAX_VDES_RECORDS+' TLE records');
 if(vd.source==='tle')vdesTLECatalog(s);
 let total=0;for(const n of commercialNetworks(s)){check(/^#[0-9a-f]{6}$/i.test(n.color)&&typeof n.enabled==='boolean','Invalid network display settings');number(n.el,0,89,n.name+' elevation');check(['tle','synthetic'].includes(n.source),'Invalid network source');if(n.source==='tle'){const t=parseTLE(n.tle);total+=t.length;}else{number(n.alt,200,36000,'altitude');number(n.inc,0,180,'inclination');number(n.planes,1,24,'planes',true);number(n.count,1,100,'satellites per plane',true);total+=n.planes*n.count;}}
 check(total<=MAX_COMMERCIAL_RECORDS,'Commercial satellite total exceeds '+MAX_COMMERCIAL_RECORDS.toLocaleString('en-US'));
 rows(s.stations,100,'station');for(const p of s.stations){number(p.lat,-90,90,'station latitude');number(p.lon,-180,180,'station longitude');number(p.height,0,10000,'station height');}
 const routes=rows(s.routes,30,'route');for(const r of s.routes){check(Array.isArray(r.points)&&r.points.length>=2&&r.points.length<=500,'Route requires 2–500 waypoints');for(const p of r.points){check(Array.isArray(p)&&p.length===2,'Waypoint must be [longitude, latitude]');number(p[0],-180,180,'longitude');number(p[1],-90,90,'latitude');}makeRoute(r.points);}
 rows(s.vessels,100,'vessel');const satIds=new Set(vdesSatellites(s).map(x=>x.id));for(const v of s.vessels){check(!satIds.has(v.id),'Vessel ID conflicts with VDES satellite: '+v.id);check(routes.has(v.routeId),'Unknown route for '+v.name);number(v.knots,0,80,'speed');number(v.phase,0,2,'route phase');}
 return s;
}
export function vdesTLECatalog(s){
 const records=parseTLE(vdesNetwork(s).tle),groups=new Map(),names=new Map();
 for(const r of records)names.set(r.name,(names.get(r.name)||0)+1);
 return records.map(r=>{
  const line=r.lines[1],inc=Number(line.slice(8,16)),raan=Number(line.slice(17,25)),anomaly=Number(line.slice(43,51)),meanMotion=Number(line.slice(52,63));
  check(Number.isFinite(inc)&&inc>=0&&inc<=180&&Number.isFinite(raan)&&raan>=0&&raan<=360&&Number.isFinite(anomaly)&&meanMotion>0&&Number.isFinite(meanMotion),'Invalid VDES orbital elements: '+r.id);
  // Designed names preserve stable selections; other records use catalog IDs.
  const named=/^VDES-P([A-Za-z0-9_-]+)-(\d+)$/.exec(r.name),stable=named&&names.get(r.name)===1;
  const key=stable?'named:'+named[1]:'raan:'+raan.toFixed(4)+':inc:'+inc.toFixed(4);
  if(!groups.has(key))groups.set(key,{plane:groups.size,planeId:key,planeName:stable?'Plane '+named[1]:'RAAN '+raan.toFixed(4)+'° / i '+inc.toFixed(4)+'°'});
  return {...groups.get(key),id:stable?r.name:'VDES-TLE-'+r.id,name:r.name,inc,raan,anomaly,period:86400/meanMotion,lines:r.lines};
 });
}
export function vdesPlaneSatellites(s){return s.planes.flatMap((p,i)=>design({alt:p.alt,inc:p.inc,planes:1,count:p.count,raan:0,phase:0,el:s.el}).map((x,j)=>({...x,id:'VDES-'+p.id+'-'+(j+1),plane:i,raan:p.raan%360,anomaly:(x.anomaly+p.phase)%360})));}

export function vdesSatellites(s){return vdesNetwork(s).source==='tle'?vdesTLECatalog(s):vdesPlaneSatellites(s);}
