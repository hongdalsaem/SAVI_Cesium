// Isolate dense networks from lower-count networks. All records are still analyzed.
export const LANE_NAMES=['fast','bulk'];
export const laneFor=count=>count>=1000?'bulk':'fast';
export const baseInterval=count=>count>=10000?1000:count>=1000?500:50;
// Reserve CPU headroom when Worker service time is high; no dropped records.
export const laneInterval=(count,cost=0)=>Math.max(baseInterval(count),Math.min(5000,Math.max(0,cost)*3));
export const densityInterval=count=>count>=10000?2000:1000;
export function sampleDue(ms,wall,lastMs,lastWall,interval){
 return (!Number.isFinite(lastMs)||Math.abs(ms-lastMs)>=250)&&wall-lastWall>=interval;
}
export const predictionSeconds=(ms,sampleMs,enabled=true)=>enabled&&Number.isFinite(sampleMs)?Math.max(-60,Math.min(60,(ms-sampleMs)/1000)):0;
// ECEF visual-only Taylor prediction; includes rotating-frame acceleration.
// Same formula in the point vertex shader and selected LOS endpoint helper.
export function predictEcef(position,velocity,dt){
 const [x,y,z]=position,[vx,vy,vz]=velocity||[0,0,0];
 if(!velocity||!dt)return position.slice();
 const radius=Math.hypot(x,y,z);if(!(radius>0))return position.slice();
 const omega=7.292115e-5,k=-3.986004418e14/(radius*radius*radius),h=.5*dt*dt;
 return [x+vx*dt+h*(k*x+2*omega*vy+omega*omega*x),y+vy*dt+h*(k*y-2*omega*vx+omega*omega*y),z+vz*dt+h*k*z];
}
