const RAD=Math.PI/180;
// Same WGS84 observer and elevation definition as satellite.js ecfToLookAngles.
// No per-satellite allocation, sort, or repeated observer conversion.
export function commercialVisibility(S,geo,sats,mask){
 const lat=geo.lat*RAD,lon=geo.lon*RAD,obs=S.geodeticToEcf({latitude:lat,longitude:lon,height:.02});
 const upX=Math.cos(lat)*Math.cos(lon),upY=Math.cos(lat)*Math.sin(lon),upZ=Math.sin(lat),limit=Math.sin(mask*RAD);
 let count=0,bestSat=null,bestSin=-Infinity;
 for(const s of sats){const p=s.state?.p;if(!p)continue;const x=p.x-obs.x,y=p.y-obs.y,z=p.z-obs.z,range=Math.sqrt(x*x+y*y+z*z);if(!(range>0))continue;
 const sin=(x*upX+y*upY+z*upZ)/range;
 if(sin>=limit){count++;if(sin>bestSin){bestSin=sin;bestSat=s;}}
 }
 return {count,best:bestSat?{s:bestSat,e:Math.asin(Math.max(-1,Math.min(1,bestSin)))/RAD}:null};
}
// Preserve the original small-catalog cadence; bound large catalog CPU/GPU work.
export function commercialInterval(count){return count>=10000?1000:count>=1000?500:0;}
