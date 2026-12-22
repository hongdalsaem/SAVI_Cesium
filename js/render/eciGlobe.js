// A single, indexed, full WGS84 ellipsoid in TEME space. No geometry
// projection/split at the date line, per-hemisphere culling, or CPU rebuild.
export function globeMesh(n=192,m=96){
 if(!Number.isInteger(n)||!Number.isInteger(m)||n<4||m<2||(n+1)*(m+1)>65536)throw new Error('Invalid globe mesh dimensions');
 const uv=new Float32Array((n+1)*(m+1)*2),indices=new Uint16Array(n*m*6);
 let k=0;for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){uv[k++]=i/n;uv[k++]=j/m;}
 k=0;for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;indices.set([a,b,c,b,d,c],k);k+=6;}
 return {uv,indices};
}
const VS=`
in vec2 a_uv;
out vec2 v_uv;
void main(){
 float lon=(a_uv.x*2.-1.)*3.141592653589793;
 float lat=(a_uv.y-.5)*3.141592653589793;
 vec3 normal=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
 // Snap the duplicated longitude seam and pole vertices exactly together.
 if(a_uv.x==0.||a_uv.x==1.)normal=vec3(-cos(lat),0.,sin(lat));
 if(a_uv.y==0.)normal=vec3(0.,0.,-1.);
 if(a_uv.y==1.)normal=vec3(0.,0.,1.);
 vec3 k=normal*vec3(1.,1.,.9933056200098587);
 vec3 p=6378137.*k/sqrt(dot(k,normal));
 gl_Position=czm_modelViewProjection*vec4(p,1.);
 v_uv=a_uv;
 czm_vertexLogDepth();
}`;
const FS=`
in vec2 v_uv;
uniform sampler2D u_map;
uniform float u_alpha;
uniform vec4 u_pickColor;
void main(){
 vec3 rgb=texture(u_map,v_uv).rgb;
 out_FragColor=vec4(rgb,u_alpha);
 czm_writeLogDepth();
}`;
export function eciGlobe(C,v,$){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#183747';ctx.fillRect(0,0,2048,1024);ctx.strokeStyle='#83c4d0';ctx.lineWidth=2;
 for(let i=0;i<=12;i++){ctx.beginPath();ctx.moveTo(i*2048/12,0);ctx.lineTo(i*2048/12,1024);ctx.stroke();}
 for(let i=0;i<=6;i++){ctx.beginPath();ctx.moveTo(0,i*1024/6);ctx.lineTo(2048,i*1024/6);ctx.stroke();}
 const image=new Image();
 let ready=false,destroyed=false;image.onload=()=>{if(!destroyed){ready=true;v.scene.requestRender();}};image.onerror=()=>console.warn('ECI texture unavailable; grid remains visible');image.src='/data/earth.jpg';
 const matrix=new C.Matrix4(),rotation=new C.Matrix3(),bounds=new C.BoundingSphere(C.Cartesian3.ZERO,6378137+1000);
 let grid=null,local=null,va=null,shader=null,opaque=null,ghost=null,active=null,pick=null;
 function texture(context,source){return new C.Texture({context,source,flipY:true,sampler:new C.Sampler({wrapS:C.TextureWrap.CLAMP_TO_EDGE,wrapT:C.TextureWrap.CLAMP_TO_EDGE,minificationFilter:C.TextureMinificationFilter.LINEAR,magnificationFilter:C.TextureMagnificationFilter.LINEAR})});}
 const layer={
  update(fs){
   if($('frame').value!=='eci'||fs.mode!==C.SceneMode.SCENE3D||!(fs.passes.render||fs.passes.pick||fs.passes.depth))return;
   const context=fs.context;
   if(!opaque){
    const mesh=globeMesh();
    const vb=C.Buffer.createVertexBuffer({context,typedArray:mesh.uv,usage:C.BufferUsage.STATIC_DRAW});
    const ib=C.Buffer.createIndexBuffer({context,typedArray:mesh.indices,usage:C.BufferUsage.STATIC_DRAW,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
    va=new C.VertexArray({context,attributes:[{index:0,vertexBuffer:vb,componentsPerAttribute:2,componentDatatype:C.ComponentDatatype.FLOAT}],indexBuffer:ib});
    shader=C.ShaderProgram.fromCache({context,vertexShaderSource:VS,fragmentShaderSource:FS,attributeLocations:{a_uv:0}});
    grid=texture(context,canvas);
    pick=context.createPickId({primitive:layer});
    const command=(transparent)=>new C.DrawCommand({
     vertexArray:va,primitiveType:C.PrimitiveType.TRIANGLES,count:mesh.indices.length,shaderProgram:shader,
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:!transparent,cull:{enabled:transparent,face:C.CullFace.BACK},...(transparent?{blending:C.BlendingState.ALPHA_BLEND}:{})}),
     uniformMap:{u_map:()=>active,u_alpha:()=>transparent ? .35 : 1,u_pickColor:()=>pick.color},
     pickId:'u_pickColor',
     modelMatrix:matrix,boundingVolume:bounds,cull:false,occlude:false,
     pass:transparent?C.Pass.TRANSLUCENT:C.Pass.OPAQUE,owner:layer
    });
    // Opaque mode draws both faces with depth testing: rear faces cannot
    // obscure the near surface even if a platform reverses raster winding.
    opaque=command(false);ghost=command(true);
   }
   if(ready&&!local)local=texture(context,image);
   active=$('imagery').value==='grid'?grid:local||grid;
   C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(fs.time),rotation);
   C.Matrix4.fromRotationTranslation(rotation,C.Cartesian3.ZERO,matrix);
   fs.commandList.push($('xray').checked?ghost:opaque);
  },
  isDestroyed(){return destroyed;},
  destroy(){destroyed=true;image.onload=image.onerror=null;va?.destroy();shader?.destroy();grid?.destroy();local?.destroy();pick?.destroy();}
 };
 v.scene.primitives.add(layer);return layer;
}
