import {clone} from './model.js';
// The form edits an isolated draft. Only explicit edits to visibility take
// precedence over a live sidebar toggle made while the designer is open.
export function mergeLiveVisibility(draft,opened,live,explicit=false,touched=new Set()){
 const result=clone(draft);if(explicit)return result;
 for(const n of result.networks){
 const before=opened.networks.find(x=>x.id===n.id),now=live.networks.find(x=>x.id===n.id);
 if(before&&now&&!touched.has(n.id)&&n.enabled===before.enabled)n.enabled=now.enabled;
 }
 return result;
}
export function changesBetween(a,b){
 const keys=['planes','el','networks','stations','vessels','routes'];
 return Object.fromEntries(keys.map(k=>[k,JSON.stringify(a[k])!==JSON.stringify(b[k])]));
}
export function routePoints(text){
 const points=text.trim().split(/\r?\n/).filter(x=>x.trim()).map((l,i)=>{
 const p=l.split(',').map(x=>x.trim());if(p.length!==2||p.some(x=>!x||!Number.isFinite(Number(x))))throw Error('Waypoint '+(i+1)+': use longitude, latitude');
 return p.map(Number);
 });
 if(points.length<2)throw Error('Route requires at least two waypoints');
 return points;
}
export function clampWindow(left,top,width,height,viewportWidth,viewportHeight){
 return {left:Math.max(0,Math.min(left,viewportWidth-width)),top:Math.max(0,Math.min(top,viewportHeight-height))};
}

// Keep VDES runtime rebuild independent of commercial catalog edits and visibility.
export function vdesOrbitChanged(a,b){
 const av=a.networks.find(n=>n.id==='VDES'),bv=b.networks.find(n=>n.id==='VDES');
 return av?.source!==bv?.source||(bv?.source==='tle'?av?.tle!==bv.tle:JSON.stringify(a.planes)!==JSON.stringify(b.planes));
}
