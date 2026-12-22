// One camera owner; render coordinates are fixed or TEME depending on view.
export function cameraController(C,v,frame,points){
 let mode='free',target=null,offset=null,lastFrame=frame(),lastCenter=null;
 const matrix=()=>C.Transforms.computeTemeToPseudoFixedMatrix(v.clock.currentTime);
 function convert(p,from,to){if(from===to)return C.Cartesian3.clone(p);const m=matrix();return C.Matrix3.multiplyByVector(from==='eci'?m:C.Matrix3.transpose(m,new C.Matrix3()),p,new C.Cartesian3());}
 function switchFrame(){const next=frame();if(next===lastFrame)return;const c=v.camera;const pos=convert(c.positionWC,lastFrame,next),direction=convert(c.directionWC,lastFrame,next),up=convert(c.upWC,lastFrame,next);c.cancelFlight();c.lookAtTransform(C.Matrix4.IDENTITY);c.setView({destination:pos,orientation:{direction,up}});lastFrame=next;lastCenter=null;}
 function release(){mode='free';target=null;lastCenter=null;offset=null;}
 function sphere(){const p=points(mode==='single'?target:null);return p.length?C.BoundingSphere.fromPoints(p):null;}
 function fit(){const b=sphere();if(!b)return;v.camera.viewBoundingSphere(b,new C.HeadingPitchRange(0,-Math.PI/2,Math.max(2500000,b.radius*3)));v.camera.lookAtTransform(C.Matrix4.IDENTITY);lastCenter=C.Cartesian3.clone(b.center);}
 function toggle(next,id){if(mode===next){release();return;}release();mode=next;target=id;fit();}
 function update(){switchFrame();if(mode==='free'||v.scene.mode!==C.SceneMode.SCENE3D)return;const b=sphere();if(!b){release();return;}if(lastCenter){const delta=C.Cartesian3.subtract(b.center,lastCenter,new C.Cartesian3());v.camera.position=C.Cartesian3.add(v.camera.position,delta,new C.Cartesian3());}lastCenter=C.Cartesian3.clone(b.center);}
 return {switchFrame,release,fit:()=>{release();fit();lastCenter=null;},toggle,update,mode:()=>mode};
}
