/* Flight-only city, runway and scenery. The central STR track stays untouched. */
(function(root){
'use strict';
const C=root.SkyRegion,P=C.RUNWAY;
function build(T,world,base){
 const geom=new T.PlaneGeometry(1200,1200,240,240);geom.rotateX(-Math.PI/2);
 const pos=geom.attributes.position,colors=[],near=new T.Color(0xa9c989),far=new T.Color(0x91af99),shade=new T.Color(0x476753),color=new T.Color();
 const h=(x,z)=>C.height(base,x,z);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),y=h(x,z),s=Math.min(.92,Math.max(0,(Math.max(Math.abs(x),Math.abs(z))-70)/255));
  pos.setY(i,y-.33);
  color.copy(near).lerp(far,s).lerp(shade,Math.min(.46,Math.abs(h(x,z+1)-h(x,z-1))*.38)).multiplyScalar(.94+.06*Math.cos(y*.9)+s*.065*Math.sin(x*.127)*Math.cos(z*.152));
  colors.push(color.r,color.g,color.b);
 }
 geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
 // Bake the fixed daylight once, keeping every vertex on the flight height grid.
 const normals=geom.attributes.normal, rgb=geom.attributes.color;
 const sun=new T.Vector3(-16,32,14).normalize(),normal=new T.Vector3();
 const light=new T.Color(0xffe5bd).multiplyScalar(1.9),sky=new T.Color(0xfff5dc).multiplyScalar(2);
 for(let i=0;i<pos.count;i++){
  const dot=Math.max(0,normal.fromBufferAttribute(normals,i).dot(sun));
  rgb.setXYZ(i,rgb.getX(i)*(sky.r+light.r*dot)/Math.PI,
   rgb.getY(i)*(sky.g+light.g*dot)/Math.PI,rgb.getZ(i)*(sky.b+light.b*dot)/Math.PI);
 }
 // Share the buffers and cull distant tiles outside the flight camera.
 const turf=new T.MeshBasicMaterial({vertexColors:true});
 const stride=geom.parameters.widthSegments,tile=60;
 for(let z=0;z<stride;z+=tile)for(let x=0;x<stride;x+=tile){
  const section=new T.BufferGeometry(),indices=[],bounds=new T.Box3(),point=new T.Vector3();
  for(let row=z;row<z+tile;row++){
   const start=(row*stride+x)*6;
   indices.push(...geom.index.array.subarray(start,start+tile*6));
  }
  for(const id of indices)bounds.expandByPoint(point.fromBufferAttribute(pos,id));
  section.setIndex(indices);section.setAttribute('position',pos);section.setAttribute('color',rgb);
  section.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  const terrain=new T.Mesh(section,turf);
  terrain.renderOrder=2;
  world.scene.add(terrain);
 }
 const boxes=[],pines=[],leaves=[],walls=[],roofs=[],cottageRoofs=[];
 const add=(list,c,x,y,z,w,g,d,ry=0)=>list.push({c,x,y,z,w,g,d,ry});
 const box=(...args)=>add(boxes,...args);
 const roads=[],roadColors=[];
 const asphalt=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 function finishRoad(){
  if(!roads.length)return;
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(roads,3));
  surface.setAttribute('color',new T.Float32BufferAttribute(roadColors,3));
  surface.computeVertexNormals();
  world.scene.add(new T.Mesh(surface,asphalt));
  roads.length=roadColors.length=0;
 }
 function quad(a,b,c,d,col){
  const color=new T.Color(col);for(const v of [a,b,c,c,b,d]){roads.push(...v);roadColors.push(color.r,color.g,color.b);}
 }
 function strip(r,t0,t1,l,rgt,col,y){
  const [x,z,ex,ez]=r,dx=ex-x,dz=ez-z,len=Math.hypot(dx,dz);
  const pt=(t,l)=>{const a=x+dx*t-dz/len*l,b=z+dz*t+dx/len*l;return [a,h(a,b)+y,b];};
  if(t1>t0)quad(pt(t0,l),pt(t0,rgt),pt(t1,l),pt(t1,rgt),col);
 }
 const entries=C.ROADS;
 for(const r of entries){
  const len=Math.hypot(r[2]-r[0],r[3]-r[1]),steps=Math.ceil(len/4);
  for(let i=0;i<steps;i++){
   if(i%100===0)finishRoad();
   const a=i/steps,b=(i+1)/steps,m=(a+b)*.5,x=r[0]+(r[2]-r[0])*m,z=r[1]+(r[3]-r[1])*m;
   const cross=entries.some(other=>other!==r&&C.distance(x,z,other)<other[4]+2.6);
   strip(r,a,b,-r[4],r[4],0x4d565b,.078);
   if(cross)continue;
   strip(r,a,b,-r[4]-1.05,-r[4],0xa7a399,.092);strip(r,a,b,r[4],r[4]+1.05,0xa7a399,.092);
   strip(r,a,b,-r[4]+.24,-r[4]+.34,0xd9d9c7,.103);strip(r,a,b,r[4]-.34,r[4]-.24,0xd9d9c7,.103);
   if(i%2===0)strip(r,a+.10/steps,b-.18/steps,-.10,.10,0xd8bd69,.107);
  }
 }
 finishRoad();
 const city=C.layout();
 const palette=[0xf1ddc1,0xc4dae0,0xe3c7ba,0xdce2be,0xe8d2a8,0xd6cec8],top=[0xb36552,0x5f7b86,0xa66d77,0x7b8864,0xbb865d,0x826c8c];
 for(const q of city.buildings){
  const {x,z,w,d,h:height,tint,apartment}=q,y=h(x,z);
  add(walls,palette[tint],x,y+height/2-.46,z,w,height+.8,d);
  if(apartment)add(roofs,top[tint],x,y+height+.05,z,w+.7,.47,d+.7);
  else add(cottageRoofs,top[tint],x,y+height+.47,z,w+.8,1.45,d+.72);
  box(0xa0957e,x+w*.22,y+height+.87,z-d*.16,.83,1.15,.89);
  box(0x827262,x,y+1.0,z+d*.5+.048,.79,1.9,.13);
  if(apartment)box(0xc9bf9d,x,y-.06,z,w+2,.22,d+2);
 }
 const greens=[0x527b56,0x637f53,0x699165,0x789962,0x438066];
 for(const q of city.trees){
  const {x,z,h:height,pine,tint}=q,y=h(x,z)-.25;
  box(0x76604c,x,y+height*.19,z,.23,height*.43,.23);
  if(pine){
   add(pines,greens[tint],x,y+height*.58,z,height*.54,height*.73,height*.54);
   add(pines,greens[(tint+1)%5],x,y+height*.84,z,height*.39,height*.64,height*.39);
  }else add(leaves,greens[tint],x,y+height*.7,z,height*.68,height*.76,height*.66);
 }
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=80;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#eee8d9';ctx.fillRect(0,0,128,80);
 for(let y=13;y<53;y+=24){ctx.fillStyle='#dccdb6';ctx.fillRect(0,y+13,128,3);
  for(let x=14;x<116;x+=42){
   ctx.fillStyle='#73959f';ctx.fillRect(x,y,18,12);ctx.fillStyle='#aed0d0';ctx.fillRect(x+1,y,7,10);ctx.fillStyle='#f6e9d6';ctx.fillRect(x+8,y,1,12);
  }
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 function emit(list,geo,mat){
  const buckets=new Map(),o=new T.Object3D(),c=new T.Color();
  for(const q of list){const k=Math.floor(q.x/155)+','+Math.floor(q.z/155);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(q);}
  for(const rows of buckets.values()){const mesh=new T.InstancedMesh(geo,mat,rows.length);rows.forEach((q,i)=>{o.position.set(q.x,q.y,q.z);o.scale.set(q.w,q.g,q.d);o.rotation.y=q.ry;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.set(q.c));});mesh.computeBoundingSphere();world.scene.add(mesh);}
 }
 const half=P.length/2,wide=P.width/2;
 function marking(col,x,z,w,d,l=.014){box(col,x,P.y+l-.017,z,w,.037,d);}
 // The terrace and its runway markings share the same rendered and simulated height.
 box(0x8b9480,P.x,P.y-.36,P.z,P.width+2,.69,P.length+3);
 box(0x394858,P.x,P.y-.13,P.z,P.width,.26,P.length);
 marking(0x4b575b,P.x+2,P.z+half-2,P.width-4,2,.005);
 for(const side of [-1,1]){
  marking(0xe6ecdf,P.x+side*(wide-.54),P.z,.28,P.length-2);
  for(let i=0;i<6;i++)marking(0xf2eee0,P.x-4+i*1.6,P.z+side*(half-3.4),.88,4.1);
  for(let i=0;i<5;i++){
   const lx=P.x-wide-.45+i*(P.width+.9)/4;
   box(0x49605e,lx,P.y+.10,P.z+side*(half+.2),.21,.25,.21);
   box(0xafffe0,lx,P.y+.26,P.z+side*(half+.2),.26,.14,.26);
  }
 }
 for(let z=-24;z<=24;z+=6)marking(0xfffae5,P.x,P.z+z,.48,3.6);
 for(const end of [-1,1]){
  marking(0xfff4cf,P.x,P.z+end*(half-.75),P.width-1,.46);
  for(const side of [-1,1]){
   marking(0xffe8aa,P.x+side*3.5,P.z+end*20,1.18,5.4);
   for(let i=0;i<4;i++)marking(0xf3ad42,P.x+side*(wide-.99),P.z+end*(6+i*6),.55,2.6);
  }
 }
 for(const side of [-1,1])for(let z=-28;z<=28;z+=7)box(0xffde91,P.x+side*(wide+.34),P.y+.16,P.z+z,.22,.23,.22);
 box(0x424d53,P.x-10,P.y-.146,P.z+15,6,.28,13);
 box(0x424d53,P.x-7.25,P.y-.141,P.z+15,2.4,.28,3.6);
 box(0xe4ebce,P.x-10,P.y+.02,P.z+15,.22,.05,9);
 const flagX=P.x-11,flagZ=P.z+7;
 box(0x777f78,flagX,P.y+2.05,flagZ,.11,4.1,.11);
 for(let i=0;i<5;i++)box(i%2?0xffead1:0xd3704e,flagX+.28+i*.42,P.y+3.75-i*.14,flagZ,.47,.56-i*.062,.15);
 const solid=new T.MeshLambertMaterial({color:0xffffff}),facade=new T.MeshLambertMaterial({color:0xffffff,map:texture});
 const block=new T.BoxGeometry(1,1,1);
 emit(boxes,block,solid);emit(roofs,block,solid);emit(walls,block,facade);
 const shape=new T.Shape();shape.moveTo(-.5,-.5);shape.lineTo(.5,-.5);shape.lineTo(0,.5);shape.closePath();
 const peak=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});peak.translate(0,0,-.5);emit(cottageRoofs,peak,solid);
 emit(pines,new T.ConeGeometry(.5,1,7),solid);emit(leaves,new T.DodecahedronGeometry(.56,0),solid);
 const locals=buildLocalLife(T,world,h,city.meadows);
 world.scene.background=new T.Color(0xb7d7e4);world.scene.fog=new T.Fog(0xc3dedf,165,575);
 return {city,floor:h,locals};
}
function buildLocalLife(T,world,h,meadows){
 const residents=[],o=new T.Object3D(),c=new T.Color(),batches=[];
 const town=[0xd78471,0x7fa6c7,0x9a7ca7,0xc69f62,0x699784],flowers=[0xffb8c1,0xf7e3a1,0xe0caef];
 const flat=(width,depth)=>{const g=new T.CircleGeometry(1,36);g.rotateX(-Math.PI/2);g.scale(width,1,depth);return g;};
 const orb=new T.SphereGeometry(1,7,5),block=new T.BoxGeometry(1,1,1);
 const make=(geo,n)=>{const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({color:0xffffff}),n);mesh.frustumCulled=false;world.scene.add(mesh);batches.push(mesh);return mesh;};
 function set(mesh,i,color,x,y,z,wx,wy,wz,a=0){
  o.position.set(x,y,z);o.scale.set(wx,wy,wz);o.rotation.set(0,a,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.set(color));mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 }
 const blossoms=make(new T.IcosahedronGeometry(1,0),meadows.length*36);
 meadows.forEach((m,k)=>{
  if(m.pond){
   const floor=h(m.x,m.z),pond=new T.Mesh(flat(10,6),new T.MeshBasicMaterial({color:0x95d0d2,transparent:true,opacity:.88,depthWrite:false}));
   const pos=pond.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,h(m.x+x,m.z+z)-floor-.23);}
   pond.position.set(m.x,floor,m.z);world.scene.add(pond);
  }
  for(let i=0;i<36;i++){
   const a=i*2.4+k,x=m.x+Math.sin(a)*(m.r-3-i%7),z=m.z+Math.cos(a)*(m.r-5-i%7);
   set(blossoms,k*36+i,flowers[(i+k)%3],x,h(x,z)-.19,z,.51,.19,.44);
  }
  for(let i=0;i<6;i++)residents.push({m,k,i,human:i<2,s:i<2?.14:.065+.007*(i%3),phase:k*1.77+i*1.02});
 });
 const bodies=make(orb,residents.length),heads=make(orb,residents.length),legs=make(block,residents.length*4),caps=make(orb,residents.length);
 function update(t){
  residents.forEach((v,i)=>{
   const a=t*v.s+v.phase,R=(v.m.pond?12:7)+(v.i%3)*2.0,x=v.m.x+Math.sin(a)*R,z=v.m.z+Math.cos(a)*R*.79,y=h(x,z)-.31;
   const yaw=Math.atan2(Math.cos(a),-Math.sin(a)*.79),walk=Math.sin(t*(v.human?7:5)+i)*.12,fur=v.i===5?0xa88770:0xfff0dc;
   const bob=v.human?Math.abs(walk)*.39:Math.abs(walk)*.18,C=town[(v.i+v.k)%town.length];
   if(v.human){
    set(bodies,i,C,x,y+.94+bob,z,.29,.50,.22,yaw);
    set(heads,i,0xeac5a0,x,y+1.58+bob,z,.23,.24,.21);
    set(caps,i,v.k%2?0x966855:0xd9be7f,x,y+1.77+bob,z,.27,.13,.24);
   }else{
    set(bodies,i,fur,x,y+.59+bob,z,.38,.35,.64,yaw);
    set(heads,i,v.i===5?0x6f5846:0x8b7867,x+Math.sin(yaw)*.55,y+.68+bob,z+Math.cos(yaw)*.55,.22,.24,.27,yaw);
    set(caps,i,fur,x+Math.sin(yaw)*.6,y+.86+bob,z+Math.cos(yaw)*.6,.25,.09,.16,yaw);
   }
   for(let j=0;j<4;j++){
    const side=j%2===0?1:-1,fore=j<2?1:-1,L=v.human?side*.13:side*.23,B=(v.human?0:fore*.30)+side*fore*walk;
    const sx=x+Math.cos(yaw)*L+Math.sin(yaw)*B,sz=z-Math.sin(yaw)*L+Math.cos(yaw)*B;
    set(legs,i*4+j,v.human?0x555b60:0x745f54,sx,y+(v.human?.27:.19),sz,v.human?.13:.09,v.human?.48:.28,v.human?.16:.11,yaw);
   }
  });
 }
 update(0);return {update,count:residents.length};
}
root.SkyLandscape={build};
})(globalThis);
