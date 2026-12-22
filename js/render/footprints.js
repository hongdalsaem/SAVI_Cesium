import {footprint} from '../model.js';
// Spherical angular cap mapped onto WGS84 geodetic coordinates.
export function capBoundary(lat,lon,angle,segments=96){
 const center=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)], east=[-Math.sin(lon),Math.cos(lon),0], north=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
 return Array.from({length:segments},(_,i)=>{const b=i*2*Math.PI/segments;const p=center.map((x,j)=>x*Math.cos(angle)+(north[j]*Math.cos(b)+east[j]*Math.sin(b))*Math.sin(angle));return [Math.atan2(p[1],p[0]),Math.atan2(p[2],Math.hypot(p[0],p[1]))];});
}
export function drawFootprint(C,entities,earth,s,cfg,color,alpha,outline){
 const q=s.state.geo,angle=footprint(q.height,cfg.el);if(!(angle>0))return;
 // Lift slightly above the ellipsoid to avoid depth fighting; not terrain clamped.
 const points=capBoundary(q.latitude,q.longitude,angle).map(([lon,lat])=>earth.transform(C.Cartesian3.fromRadians(lon,lat,15000)));
 if(alpha>0)entities.add({polygon:{hierarchy:new C.PolygonHierarchy(points),perPositionHeight:true,arcType:C.ArcType.GEODESIC,granularity:C.Math.toRadians(1),material:color.withAlpha(alpha)}});
 if(outline)entities.add({polyline:{positions:[...points,points[0]],arcType:C.ArcType.GEODESIC,granularity:C.Math.toRadians(1),width:1.5,material:color.withAlpha(.9)}});
}
