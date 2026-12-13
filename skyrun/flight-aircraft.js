(function(root){'use strict';
const WHITE='#f6f3ea',BLUE='#2f55b8',NAVY='#25315e',GLASSC='#28547d';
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
 // All trim stays in the two original vertex buffers, including rival liveries.
 const quad=(c,...p)=>parts.push({c,p});
 for(const side of [-1,1]){
  const a=side*.72,b=side*5.62;
  quad('#8097ae',[a,.86,-.25],[b,.86,-.25],[b,.72,-.19],[a,.72,-.19]);
  quad('#b7d5df',[a,.86,1.35],[b,.86,1.35],[b,.73,1.2],[a,.73,1.2]);
  quad('#dee6e7',[a,.72,-.19],[b,.72,-.19],[b,.73,1.2],[a,.73,1.2]);
  quad(BLUE,[b,.88,1.35],[b,.88,-.25],[b,.72,-.19],[b,.73,1.2]);
  for(const [u,v,col] of [[3.96,4.24,BLUE],[4.4,4.59,'#ffad38']]){
   quad(col,[side*u,.88,1.34],[side*v,.88,1.34],[side*v,.88,-.25],[side*u,.88,-.25]);
  }
  quad('#aac5d2',[side*.54,.58,-1.6],[side*.17,.35,-4.39],[side*.17,.12,-4.39],[side*.53,.17,-1.6]);
  quad(BLUE,[side*.54,.39,-1.6],[side*.17,.22,-4.39],[side*.17,.13,-4.39],[side*.54,.23,-1.6]);
  quad('#87bad3',[side*.74,.59,.75],[side*.62,.57,-.9],[side*.62,.43,-.92],[side*.74,.47,.75]);
  quad(BLUE,[side*1.56,.32,-3.4],[side*2.11,.32,-3.4],[side*2.11,.32,-4.35],[side*1.56,.32,-4.35]);
  const x=side*.055;
  quad(BLUE,[x,.34,-3.1],[x,2.15,-3.9],[x,2.15,-4.5],[x,.3,-4.4]);
  quad('#ffbe4c',[x*1.1,1.72,-3.77],[x*1.1,1.98,-3.87],[x*1.1,1.98,-4.5],[x*1.1,1.72,-4.49]);
 }
 quad(NAVY,[-.06,.32,-4.42],[.06,.32,-4.42],[.06,2.15,-4.51],[-.06,2.15,-4.51]);
 quad(GLASSC,[-.56,.28,-1.46],[.56,.28,-1.46],[.62,.75,-.87],[-.62,.75,-.87]);
 quad('#84b5cc',[-.62,.7,-.93],[.62,.7,-.93],[.62,.79,-.86],[-.62,.79,-.86]);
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
 const disk=new T.Mesh(new T.RingGeometry(.49,.9,28),new T.MeshBasicMaterial({color:0xe7f5ff,opacity:.2,transparent:true,side:T.DoubleSide,depthWrite:false}));prop.add(disk);
 const blade=new T.Mesh(new T.BoxGeometry(.105,1.79,.05),new T.MeshLambertMaterial({color:0x283754,transparent:true,opacity:.82}));prop.add(blade);
 const tips=blade.geometry.attributes.position;
 const tinting=[];
 for(let i=0;i<tips.count;i++){
  const c=new T.Color(tips.getY(i)>0?0xffc54c:0x31415a);
  tinting.push(c.r,c.g,c.b);
 }
 blade.material.color.setHex(0xffffff);
 blade.material.vertexColors=true;
 blade.geometry.setAttribute('color',new T.Float32BufferAttribute(tinting,3));
 const hub=new T.Mesh(new T.SphereGeometry(.145,12,8),new T.MeshLambertMaterial({color:0x25315e}));hub.position.z=-.06;prop.add(hub);
 return {root,tilt,prop,disk,blade};
}
root.SkyAircraft={model};
})(globalThis);

