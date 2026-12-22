// TEME axes, consistent with the approximate ecliptic ring in earth.js.
export function viewBasis(key){
 const a=23.44*Math.PI/180, n=[0,-Math.sin(a),Math.cos(a)], e=[0,Math.cos(a),Math.sin(a)];
 const views={axisPlus:[[0,0,1],[0,1,0]],axisMinus:[[0,0,-1],[0,1,0]],equatorEdge:[[0,1,0],[0,0,1]],eclipticNormal:[n,e],eclipticEdge:[[1,0,0],n],isometric:[[1,1,.7],[0,0,1]]};
 if(!views[key])throw Error('Unknown axis view');return views[key];
}
export function axisView(C,v,space,key){
 const [p,u]=viewBasis(key), m=space?C.Matrix3.IDENTITY:C.Transforms.computeTemeToPseudoFixedMatrix(v.clock.currentTime);
 const vector=a=>C.Matrix3.multiplyByVector(m,new C.Cartesian3(...a),new C.Cartesian3());
 const radial=C.Cartesian3.normalize(vector(p),new C.Cartesian3());
 const direction=C.Cartesian3.negate(radial,new C.Cartesian3());
 const right=C.Cartesian3.normalize(C.Cartesian3.cross(direction,vector(u),new C.Cartesian3()),new C.Cartesian3());
 const up=C.Cartesian3.normalize(C.Cartesian3.cross(right,direction,new C.Cartesian3()),new C.Cartesian3());
 const distance=28000000;
 v.camera.cancelFlight();v.camera.lookAtTransform(C.Matrix4.IDENTITY);
 v.camera.setView({destination:C.Cartesian3.multiplyByScalar(radial,distance,new C.Cartesian3()),orientation:{direction,up}});
}
