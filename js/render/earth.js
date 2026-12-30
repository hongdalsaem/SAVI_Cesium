import {eciGlobe} from './eciGlobe.js';
export function setupEarth(C,v,$){
 const r=6378137,axis=v.entities.add({polyline:{positions:[new C.Cartesian3(0,0,-r*1.5),new C.Cartesian3(0,0,r*1.5)],width:2,arcType:C.ArcType.NONE,material:C.Color.fromCssColorString("#d8b477")}});
 const poles=[-1,1].map(n=>v.entities.add({position:new C.Cartesian3(0,0,n*r*1.5),label:{text:n>0?'N / +Z':'S / −Z',font:'14px sans-serif'}}));
 const ring=(radius,tilt,time)=>Array.from({length:181},(_,i)=>{const a=i*Math.PI/90,p=new C.Cartesian3(radius*Math.cos(a),radius*Math.sin(a)*Math.cos(tilt),radius*Math.sin(a)*Math.sin(tilt));return time?C.Matrix3.multiplyByVector(C.Transforms.computeTemeToPseudoFixedMatrix(time),p,p):p;});
 const eq=v.entities.add({polyline:{positions:ring(r*1.25,0),width:1,arcType:C.ArcType.NONE,material:C.Color.fromCssColorString("#82b8ce")}});
 const ec=v.entities.add({polyline:{positions:new C.CallbackProperty(t=>ring(r*1.4,C.Math.toRadians(23.44),t),false),width:1,arcType:C.ArcType.NONE,material:C.Color.fromCssColorString("#c3a0db")}});
 const lines=[];for(let lat=-60;lat<=60;lat+=30)lines.push(Array.from({length:181},(_,i)=>C.Cartesian3.fromDegrees(i*2-180,lat,1000)));for(let lon=-180;lon<180;lon+=30)lines.push(Array.from({length:91},(_,i)=>C.Cartesian3.fromDegrees(lon,i*2-90,1000)));const gr=lines.map(positions=>v.entities.add({polyline:{positions,width:1,material:C.Color.WHITE.withAlpha(.25)}}));
 const meridianPoints=Array.from({length:181},(_,i)=>{const a=i*2*Math.PI/180;return C.Cartesian3.fromRadians(Math.cos(a)>=0?0:Math.PI,Math.asin(Math.sin(a)),3000);});const meridian=v.entities.add({polyline:{positions:new C.CallbackProperty(t=>meridianPoints.map(p=>transform(p,t)),false),arcType:C.ArcType.NONE,width:1.6,material:C.Color.fromCssColorString("#d18e91")}});function show(){meridian.show=$("meridian").checked;axis.show=$('axis').checked;poles.forEach(p=>p.show=axis.show);eq.show=$('equator').checked;ec.show=$('ecliptic').checked;gr.forEach(p=>p.show=$('gridlines').checked);}for(const k of ['axis','equator','ecliptic','gridlines','meridian'])$(k).onchange=show;
 // ECI globe is a single GPU draw command in 3D; no hemisphere splitting.
 eciGlobe(C,v,$);
 const space=()=>$('frame').value==='eci';
 const cachedRotation=new C.Matrix3(),cachedTime=new C.JulianDate();let rotationReady=false;
 function transform(p,t=v.clock.currentTime){if(!space())return p;
  if(!rotationReady||!C.JulianDate.equals(t,cachedTime)){C.JulianDate.clone(t,cachedTime);C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(t),cachedRotation);rotationReady=true;}
  return C.Matrix3.multiplyByVector(cachedRotation,p,new C.Cartesian3());
 }
 for(const e of gr){const original=e.polyline.positions.getValue(v.clock.currentTime);e.polyline.positions=new C.CallbackProperty(t=>original.map(p=>transform(p,t)),false);}
 ec.polyline.positions=new C.CallbackProperty(t=>ring(r*1.4,C.Math.toRadians(23.44),space()?null:t),false);
 function update(){const on=space()&&v.scene.mode===C.SceneMode.SCENE3D,x=$('xray').checked;v.scene.globe.show=!on;v.scene.globe.translucency.enabled=!on&&x;v.scene.globe.translucency.frontFaceAlpha=.35;}
 show();v.scene.preUpdate.addEventListener(update);return {transform,space,update};
}
