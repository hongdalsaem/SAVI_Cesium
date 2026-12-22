export const networks=['Digital VHF','VDES','LTE / 5G','Satellite'];
export const capacity=[9.6,300,50000,25000]; // illustrative kbps, not rated radio capacity
export const ships=[['01',129.12,35.02,12,120,2],['02',103.7,1.2,15,85,3],['03',-42,38,16,70,3],['04',4,55,10,180,2],['05',-123,35,14,220,3],['06',150,-30,11,40,3]].map(([id,lon,lat,speed,heading,active])=>({id,lon,lat,speed,heading,active,history:[[lon,lat]],tx:0,rx:0}));
export function rates(s,t){return capacity.map((c,i)=>c*(i===s.active?.42+.12*Math.sin(t*.3+Number(s.id)): .008+.003*Math.cos(t+i)));}
export function advance(s,dt){const d=s.speed*1852/3600*dt/6378137,b=s.heading*Math.PI/180,p=s.lat*Math.PI/180,l=s.lon*Math.PI/180;const q=Math.asin(Math.sin(p)*Math.cos(d)+Math.cos(p)*Math.sin(d)*Math.cos(b));s.lon=((l+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(p),Math.cos(d)-Math.sin(p)*Math.sin(q)))*180/Math.PI+540)%360-180;s.lat=q*180/Math.PI;}
