import {orbitGpuLayer} from './orbitTracks.js';
import {packOrbits} from '../simulation/orbitPaths.js';
// ECEF positions for every link; shared matrix rotates both endpoints with Earth.
// One persistent GPU line batch for VDES + commercial LOS, no Entity geometry.
export function packLinks(links){
 return packOrbits(links.map(({id,from,to,color})=>({id,points:new Float32Array([from.x,from.y,from.z,to.x,to.y,to.z]),color:[color.red,color.green,color.blue,color.alpha??1],width:2,radius:Math.max(Math.hypot(from.x,from.y,from.z),Math.hypot(to.x,to.y,to.z))})));
}
export function shipLinkLayer(C,v,earth,$){
 const layer=orbitGpuLayer(C,v,earth);let vdes=[],commercial=[],enabled=false,dirty=true;
 function same(a,b){return a.length===b.length&&a.every((x,i)=>{const y=b[i];return x.id===y.id&&C.Cartesian3.equals(x.from,y.from)&&C.Cartesian3.equals(x.to,y.to)&&C.Color.equals(x.color,y.color);});}
 function setChannel(key,links){const old=key==='vdes'?vdes:commercial;if(same(old,links))return;if(key==='vdes')vdes=links;else commercial=links;dirty=true;v.scene.requestRender();}
 function update(){
  const on=$('links').checked;
  if(dirty||on!==enabled){enabled=on;dirty=false;if(!enabled||(!vdes.length&&!commercial.length))layer.clear();else layer.set(packLinks([...vdes,...commercial]));}
  layer.syncFallback(earth.space()&&v.scene.mode!==C.SceneMode.SCENE3D?C.SceneMode.MORPHING:v.scene.mode);
 }
 v.scene.preUpdate.addEventListener(update);
 return {setVdes:links=>setChannel('vdes',links),setCommercial:links=>setChannel('commercial',links),stats:()=>({...layer.stats(),enabled})};
}
