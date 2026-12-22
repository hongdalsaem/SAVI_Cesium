const rad=Math.PI/180,deg=1/rad,R=6371000;
export const route=[[129.04,35.1],[130.5,35.4],[135,40],[140,45],[145,48],[151,52],[163,54],[175,57],[-170,60],[-169,65.8],[-168,69],[-175,72],[170,73],[155,75],[135,76],[115,77],[105,79],[90,78],[70,76],[55,74],[35,72],[20,71],[8,65],[3,59],[3,54],[4,52],[4.1,51.95]];
const unit=([lon,lat])=>[Math.cos(lat*rad)*Math.cos(lon*rad),Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad)];
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0))));
export function makeRoute(points){
 const segments=points.slice(1).map((p,i)=>{const a=unit(points[i]),b=unit(p),theta=angle(a,b);if(theta<1e-7||Math.PI-theta<1e-7)throw Error('Route has duplicate or antipodal consecutive waypoints');return {a,b,theta,length:R*theta}});
 const length=segments.reduce((s,x)=>s+x.length,0);
 function position(distance){let d=Math.max(0,Math.min(length,distance));for(const s of segments){if(d<=s.length){const f=d/s.length,k=Math.sin(s.theta),p=s.a.map((x,i)=>(x*Math.sin((1-f)*s.theta)+s.b[i]*Math.sin(f*s.theta))/k);return {lon:Math.atan2(p[1],p[0])*deg,lat:Math.atan2(p[2],Math.hypot(p[0],p[1]))*deg};}d-=s.length;}return {lon:points.at(-1)[0],lat:points.at(-1)[1]};}
 return {length,position};
}
const defaultRoute=makeRoute(route);
export const {length,position}=defaultRoute;
export const fleet=['ARCTIC PIONEER','POLAR EXPLORER','NORTHERN STAR','ARCTIC VOYAGER','POLAR NAVIGATOR','NORTHERN EXPRESS'].map((name,i)=>({id:`V0${i+1}`,name,knots:[15,18,12,16,14,17][i],phase:[0,.35,.7,1,1.35,1.7][i]}));
export function motion(ship,seconds,path=defaultRoute){const {length,position}=path;const x=((ship.phase*length+seconds*ship.knots*1852/3600)%(2*length)+2*length)%(2*length),forward=x<length,d=forward?x:2*length-x,p=position(d),q=position(Math.max(0,Math.min(length,d+(forward?100:-100))));const a=p.lat*rad,b=q.lat*rad,l=(q.lon-p.lon)*rad;return {...p,forward,progress:d/length,cog:(Math.atan2(Math.sin(l)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(l))*deg+360)%360};}
export function candidates(S,p,sats,mask){return sats.filter(s=>s.state).map(s=>{const l=S.ecfToLookAngles({longitude:p.lon*rad,latitude:p.lat*rad,height:.02},s.state.p);return {s,e:l.elevation*deg,az:l.azimuth*deg,range:l.rangeSat};}).filter(x=>x.e>=mask).sort((a,b)=>b.e-a.e);}
