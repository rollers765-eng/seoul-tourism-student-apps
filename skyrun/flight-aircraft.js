(function(root){'use strict';
const WHITE='#f6f3ea',BLUE='#2f55b8',NAVY='#25315e',GLASSC='#5a7fb6';
const PLANE=(()=>{
 const sec=[[3.6,.42,-.42,.42],[1.0,.72,-.72,.8],[-1.6,.5,-.42,.62],[-4.4,.16,0,.36]]; // f, 반폭, 아래, 위
 const parts=[];
 for(let i=0;i<sec.length-1;i++){
  const [fa,wa,da,ua]=sec[i],[fb,wb,db,ub]=sec[i+1];
  parts.push({c:WHITE,p:[[-wa,ua,fa],[wa,ua,fa],[wb,ub,fb],[-wb,ub,fb]]});
  parts.push({c:'#d8d4ca',p:[[-wa,da,fa],[-wb,db,fb],[wb,db,fb],[wa,da,fa]]});
  for(const s of [-1,1]){
   parts.push({c:WHITE,p:[[s*wa,da,fa],[s*wa,ua,fa],[s*wb,ub,fb],[s*wb,db,fb]]});
   const m=(da+ua)/2,mb=(db+ub)/2;
   parts.push({c:BLUE,p:[[s*(wa+.01),m-.12,fa],[s*(wa+.01),m+.04,fa],[s*(wb+.01),mb+.04,fb],[s*(wb+.01),mb-.12,fb]]});
  }
 }
 for(const s of [-1,1])parts.push({c:GLASSC,p:[[s*.73,.12,.9],[s*.73,.68,.75],[s*.6,.66,-.9],[s*.6,.1,-1.0]]});
 parts.push({c:GLASSC,p:[[-.55,.55,1.9],[.55,.55,1.9],[.66,.78,.95],[-.66,.78,.95]]});
 parts.push({c:NAVY,p:[[-.42,-.42,3.6],[.42,-.42,3.6],[.42,.42,3.6],[-.42,.42,3.6]]});
 parts.push({c:WHITE,p:[[-5.6,.86,1.35],[5.6,.86,1.35],[5.6,.86,-.25],[-5.6,.86,-.25]],wing:true});
 for(const s of [-1,1])parts.push({c:BLUE,p:[[s*5.0,.87,1.35],[s*5.65,.87,1.35],[s*5.65,.87,-.25],[s*5.0,.87,-.25]],wing:true});
 parts.push({c:WHITE,p:[[-2.1,.3,-3.4],[2.1,.3,-3.4],[2.1,.3,-4.35],[-2.1,.3,-4.35]],wing:true});
 parts.push({c:BLUE,p:[[0,.34,-3.1],[0,2.15,-3.9],[0,2.15,-4.5],[0,.3,-4.4]],wing:true});
 for(const s of [-1,1])parts.push({c:'#3b3f4a',p:[[s*1.1,-1.3,1.1],[s*1.1,-.7,1.1],[s*1.1,-.7,.6],[s*1.1,-1.3,.6]],wing:true});
 return parts;
})();

let geometry;
function model(T,tint=BLUE){
 if(!geometry){const xyz=[],colors=[],accents=[];
  for(const panel of PLANE){const out=panel.c===BLUE?accents:xyz,color=new T.Color(panel.c);
   for(const n of [0,1,2,0,2,3]){const [x,y,z]=panel.p[n];out.push(x*.72,y*.72,-z*.72);if(out===xyz)colors.push(color.r,color.g,color.b);}
  }
  const make=(p,c)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(c)g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;};geometry=[make(xyz,colors),make(accents,null)];
 }
 const root=new T.Group(),tilt=new T.Group(),prop=new T.Group();root.add(tilt);
 tilt.add(new T.Mesh(geometry[0],new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),new T.Mesh(geometry[1],new T.MeshLambertMaterial({color:tint,side:T.DoubleSide})));
 prop.position.z=-2.67;tilt.add(prop);
 const disk=new T.Mesh(new T.CircleGeometry(.9,24),new T.MeshBasicMaterial({color:0xe7f5ff,opacity:.2,transparent:true,side:T.DoubleSide,depthWrite:false}));prop.add(disk);
 const blade=new T.Mesh(new T.BoxGeometry(.105,1.79,.05),new T.MeshLambertMaterial({color:0x283754,transparent:true,opacity:.82}));prop.add(blade);
 const hub=new T.Mesh(new T.SphereGeometry(.145,12,8),new T.MeshLambertMaterial({color:0x25315e}));hub.position.z=-.06;prop.add(hub);
 return {root,tilt,prop,disk,blade};
}
root.SkyAircraft={model};
})(globalThis);

