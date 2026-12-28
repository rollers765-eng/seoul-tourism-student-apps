// All scenery and car parts are generated locally, in track metres.
// C1 — prefers-reduced-motion을 프레임마다 새로 묻지 않고 한 번만 만들어 둔다.
const STR_REDUCED_MOTION=window.matchMedia('(prefers-reduced-motion: reduce)');
const strReducedMotion=()=>STR_REDUCED_MOTION.matches;
class QuarterWorld {
 static create(canvas,track,racers){
  let last;
  for(const [antialias,powerPreference] of [[true,'low-power'],[false,'default']]){
   const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;
   let renderer;
   try{renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias,powerPreference});
    if(renderer.getContext().isContextLost())throw Error('WebGL context lost during setup');
    return new QuarterWorld(canvas,track,racers,renderer);
   }catch(e){last=e;try{renderer?.dispose();renderer?.forceContextLoss?.();}catch{}}
  }
  throw last||Error('WebGL unavailable');
 }
 constructor(canvas,track,racers,readyRenderer=null){
  const T=THREE;this.track=track;this.racers=racers;this.renderer=readyRenderer??new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,Config.mobileQuality.pixelRatio));this.scene=new T.Scene();this.scene.background=new T.Color(track.night?0xaaa9ba:0xf1e5c9);
  this.camera=new T.PerspectiveCamera(40,1,.1,150);this.focus=new T.Vector3();this.first=true;this.waveArms=[];this.labels=[];this.cache=new Map();this.geos=new Set();this.factor=1;this.slow=0;this.textures=[];this.batches=new Map();this.tmp=new T.Object3D();
  this.scene.add(new T.HemisphereLight(0xfff6e9,0x94a6b2,1.72));const light=new T.DirectionalLight(0xffe5bd,1.9);light.position.set(-16,32,14);this.scene.add(light);
  this.makeSky(track);
  this.makeShapes();this.ground(track);this.brickBoundary(track);this.makePuddles(track);this.onLand=true;this.landmarkScale=Config.courseScale;this.cone=new T.ConeGeometry(1,1,8);this.gable=new T.CylinderGeometry(1,1,1,3);this.gable.rotateZ(Math.PI/2);this.westSites=this.leftCampusSites(track);this.landmarks(track);this.onLand=false;this.landmarkScale=1;this.rallyScenery(track);this.downhillRoadside(track);this.outerRoads(track);this.southWalk(track);
  for(const batch of this.batches.values()){const mesh=new T.InstancedMesh(batch.geo,batch.mat,batch.mats.length);batch.mats.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,batch.colors[i]);});this.scene.add(mesh);}this.batches.clear();
  this.cars=racers.map((r,i)=>this.car(r,i));this.traces=[];this.clouds=[];this.nextMark=0;
  if(track.weather!=='맑음'){
   const snow=track.weather==='눈',geom=new T.BufferGeometry();
   const position=new T.BufferAttribute(new Float32Array((snow?144:112*2)*3),3);position.setUsage(T.DynamicDrawUsage);geom.setAttribute('position',position);
   this.rain=snow?new T.Points(geom,new T.PointsMaterial({size:.15,color:0xffffff})):new T.LineSegments(geom,new T.LineBasicMaterial({color:0xc3e9ff,transparent:true,opacity:track.night?.39:.36,depthWrite:false}));
   this.rain.frustumCulled=false;this.scene.add(this.rain);
  }
  if(track.night){this.scene.background.set(0x787f98);light.intensity=.80;this.scene.children[0].intensity=1.02;this.scene.children[0].color.set(0xc1c8ec);}
  if(track.weather!=='맑음'){this.scene.background.set(track.night?0x646e84:track.weather==='비'?0xa1b7c3:0xcad4d2);light.intensity*=.76;}
  if(track.night||track.weather!=='맑음'){
   const wet=track.weather==='비';
   this.scene.fog=new T.Fog(this.scene.background,wet?19:24,wet?(track.night?91:105):118);
  }
  this.nextDust=0;
  this.lamp=new T.PointLight(0xffa34e,0,4);this.scene.add(this.lamp);
 }
 // STR8 first-corner warm-up: Three.js compiles each material's shader
 // program lazily on its first visible draw, so scenery that first enters
 // the frustum at the opening corner (apartments, stone wall, villas,
 // labels, rival cars) used to compile mid-race and hitch the frame.
 // Compile every program up front from viewpoints along the first third
 // of the lap, and pre-build the skid/dust/impact effect meshes so the
 // first contacts do not allocate meshes mid-race either. render()
 // repositions the camera every frame, so no camera state is restored.
 warmup(){const t=this.track;
  try{const cam=this.camera;
   for(const f of [0,.06,.12,.2,.3]){const p=t.at(f*t.length),a=t.at(Math.min(t.length,f*t.length+6));
    cam.position.set(p.x,landHeight(p.x,p.z)+3.2,p.z);cam.lookAt(a.x,a.h+1,a.z);
    this.renderer.compile(this.scene,cam);}
  }catch(e){console.warn(e);}
  for(const [list,max,geo,col] of [[this.traces,Config.mobileQuality.skids,this.boxGeo,0x424441],[this.clouds,Config.mobileQuality.dust,this.ball,0xcbbaa4]])while(list.length<max){const fx=this.effect(list,max,geo,col,0,-50,0,.1,.02,.1,0,0);fx.mesh.visible=false;}
  const pool=this.impacts||(this.impacts=[]);while(pool.length<32){const fx=this.effect(pool,32,this.plain,0xffdc70,0,-50,0,.05,.05,.05,0,0);fx.mesh.visible=false;}
 }
 makeSky(t){
  const T=THREE,night=t.night,wet=t.weather==='비',snow=t.weather==='눈';
  const c=document.createElement('canvas');c.width=256;c.height=128;
  const g=c.getContext('2d'),sky=g.createLinearGradient(0,0,0,128);
  const palette=night?(wet?['#222942','#8499bb','#323649']:snow?['#34385e','#b8c9e2','#656a85']:['#292450','#998bbf','#302c45']):
   wet?['#566e88','#c1d4dd','#515968']:snow?['#abbfd2','#fffefa','#ccd4de']:['#76b5e3','#fff1d4','#88745c'];
  sky.addColorStop(0,palette[0]);sky.addColorStop(.48,palette[1]);sky.addColorStop(.56,palette[2]);sky.addColorStop(1,'#242536');
  g.fillStyle=sky;g.fillRect(0,0,256,128);
  g.fillStyle=night?'#f4f8ff':'#fffde5';g.beginPath();g.arc(89,32,night?7:10,0,Math.PI*2);g.fill();
  for(let i=0;i<32;i++){
   const h=3+(i*13%11);g.fillStyle=palette[2];g.fillRect(i*8,68-h,6,h);
   g.fillStyle=i%3?'#ffdb98':'#d9f6ff';g.fillRect(i*8+1,69-h,4,night?3:1);
  }
  const gl=this.renderer.getContext();
  if(this.renderer.capabilities.isWebGL2?gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'):gl.getExtension('EXT_color_buffer_half_float')&&gl.getExtension('OES_texture_half_float_linear')){
   const src=new T.CanvasTexture(c),pm=new T.PMREMGenerator(this.renderer);
   src.colorSpace=T.SRGBColorSpace;src.generateMipmaps=false;src.minFilter=T.LinearFilter;
   try{
    this.skyTarget=pm.fromEquirectangular(src);
    this.scene.environment=this.skyTarget.texture;
   }finally{pm.dispose();src.dispose();}
  }
  this.paint=new T.MeshStandardMaterial({roughness:wet?.29:.38,metalness:.16,envMapIntensity:night?.85:.34});
  // r160 passes linear instance color to the fragment shader. Keep glass in the same draws.
  this.paint.onBeforeCompile=shader=>{
   shader.uniforms.strGlass={value:new T.Color(0x102b42)};
   shader.fragmentShader='uniform vec3 strGlass;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\n#ifdef USE_COLOR\n if(distance(vColor.rgb,strGlass)<0.002) roughnessFactor=0.115;\n#endif');
  };
 }
 makeShapes(){const T=THREE;
  this.boxGeo=new T.BoxGeometry(1,1,1,3,3,3);const v=this.boxGeo.attributes.position;
  for(let i=0;i<v.count;i++){const p=new T.Vector3().fromBufferAttribute(v,i),q=p.clone().clampScalar(-.34,.34);p.sub(q).normalize().multiplyScalar(.16).add(q);v.setXYZ(i,p.x,p.y,p.z);}this.boxGeo.computeVertexNormals();
  this.plain=new T.BoxGeometry(1,1,1);this.ball=new T.SphereGeometry(1,8,5);this.cyl=new T.CylinderGeometry(1,1,1,14);}
 material(color){if(!this.cache.has(color))this.cache.set(color,new THREE.MeshLambertMaterial({color}));return this.cache.get(color);}
 put(geo,col,x,y,z,w,h,d,ry=0,parent=null,rx=0,rz=0){
  if(parent){const m=new THREE.Mesh(geo,this.material(col));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);parent.add(m);return m;}
  if(this.building){const [cx,cz,dx,dz,sx,sy,sz]=this.building;x=cx+dx+(x-cx)*sx;z=cz+dz+(z-cz)*sz;y*=sy;w*=sx;h*=sy;d*=sz;}
  if(geo===this.boxGeo&&(this.onLand||Math.min(w,h,d)<.36))geo=this.plain;
  const scale=this.landmarkScale||1;x*=scale;z*=scale;w*=scale;d*=scale;if(this.onLand)y+=this.building?landHeight((this.building[0]+this.building[2])*scale,(this.building[1]+this.building[3])*scale):this.baseHeight??landHeight(x,z);
  const lit=(this.track.night||this.track.weather==='비')&&
   (col===0xffdb98||col===0xffdb82||col===0xffdf9a||col===0xf6cc89||col===0xffda88);
  const mat=lit?(this.lantern??=new THREE.MeshLambertMaterial({
   emissive:0xffc066,emissiveIntensity:this.track.night?.83:.38})):this.material(0xffffff);
  const key=geo.uuid+mat.uuid+Math.floor(x/20)+","+Math.floor(z/20);if(!this.batches.has(key))this.batches.set(key,{geo,mat,mats:[],colors:[]});const b=this.batches.get(key),o=this.tmp;o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();b.mats.push(o.matrix.clone());b.colors.push(new THREE.Color(col));
 }
 box(...args){return this.put(this.boxGeo,...args);}
 surface(vertices,colors,road=null){const T=THREE,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();this.geos.add(g);const mat=road||(this.surfaceMaterial??=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));const m=new T.Mesh(g,mat);m.renderOrder=1;this.scene.add(m);return m;}
 quad(color,a,b,c,d){const k=new THREE.Color(color),verts=[],cols=[];for(const p of [a,b,c,c,b,d]){verts.push(p[0],p[1],p[2]);cols.push(k.r,k.g,k.b);}this.surface(verts,cols);}
 roadFinish(t){
  const T=THREE,wet=t.weather==='비',snow=t.weather==='눈';
  // Periodic broad patches under fine aggregate. A private seed preserves race RNG.
  let seed=317;
  const tile=rough=>{
   const c=document.createElement('canvas');c.width=c.height=128;
   const g=c.getContext('2d'),im=g.createImageData(128,128);
   for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const u=x*Math.PI/64,v=y*Math.PI/64,n=seed/4294967296-.5;
    const patches=Math.sin(2*u+Math.cos(v*3))*Math.cos(3*v+Math.sin(u*4))+.45*Math.sin(u*5+v*7);
    const streak=wet?Math.sin(11*u+1.7*Math.sin(2*v)+patches):0;
    const shade=rough?98+44*patches+29*n+16*streak:
     (wet?220+20*patches+11*streak:236+6*patches)+(snow?12:38)*n;
    const i=(y*128+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=shade;im.data[i+3]=255;
   }
   g.putImageData(im,0,0);
   const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;this.textures.push(tex);return tex;
  };
  const opts={map:tile(false),vertexColors:true,side:T.DoubleSide};
  if(!wet)return new T.MeshLambertMaterial(opts);
  const mat=new T.MeshStandardMaterial({...opts,roughnessMap:tile(true),roughness:.95,envMapIntensity:t.night?.72:.35});
  // Warm dirt, kerbs and lane paint keep a matte finish within the road draw.
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\n if(vColor.r>vColor.b) roughnessFactor=0.88;');
  };
  return mat;
 }
 ground(t){
  const T=THREE;
  const land=new THREE.PlaneGeometry(250,250,50,50);land.rotateX(-Math.PI/2);const pos=land.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),h=landHeight(x,z);pos.setY(i,h-.33);const c=new THREE.Color(t.weather==='눈'?0xc3d4bd:0xa9c989);const gradient=(landHeight(x,z-1)-landHeight(x,z+1))/2;c.lerp(new THREE.Color(t.weather==='눈'?0x859ba3:0x708b66),Math.min(.65,Math.abs(gradient)*1.5));c.multiplyScalar(.95+.065*Math.cos(h*.9));colors.push(c.r,c.g,c.b);}
  land.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));land.computeVertexNormals();
  // Static hills receive one lighting calculation per vertex at race load.
  const grass=land.attributes.color, normals=land.attributes.normal;
  const sun=new T.Vector3(-16,32,14).normalize(), normal=new T.Vector3();
  const sky=new T.Color(t.night?0xc1c8ec:0xfff6e9).multiplyScalar(t.night?1.02:1.72);
  const light=new T.Color(0xffe5bd).multiplyScalar((t.night?.80:1.9)*(t.weather==='맑음'?1:.76));
  for(let i=0;i<grass.count;i++){
   const diffuse=Math.max(0,normal.fromBufferAttribute(normals,i).dot(sun));
   grass.setXYZ(i,grass.getX(i)*(sky.r+light.r*diffuse)/Math.PI,
    grass.getY(i)*(sky.g+light.g*diffuse)/Math.PI,grass.getZ(i)*(sky.b+light.b*diffuse)/Math.PI);
  }
  const hillside=new T.Mesh(land,new T.MeshBasicMaterial({vertexColors:true}));
  hillside.renderOrder=2;
  this.scene.add(hillside);
  const road=this.roadFinish(t),verts=[],cols=[];
  const flush=()=>{
   const geo=this.surface(verts,cols,road).geometry,uv=[];
   // World-space projection keeps adjacent sections and the lap seam aligned.
   for(let i=0;i<verts.length;i+=3)uv.push(verts[i]/3.2,verts[i+2]/3.2);
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));verts.length=cols.length=0;
  };
  const add=(a,b,c,d,col)=>{const k=new THREE.Color(col);for(const p of [a,b,c,c,b,d]){verts.push(...p);cols.push(k.r,k.g,k.b);}};
  const pt=(q,l,lift=0)=>{const x=q.x+q.tz*l,z=q.z-q.tx*l;return [x,landHeight(x,z)+lift,z];};let last=t.at(0);
  for(let i=1;i<=Math.ceil(t.length/.65);i++){const q=t.at(Math.min(t.length,i*.65)),w=t.width;
   const band=(l,r,h,col)=>add(pt(last,l,h),pt(last,r,h),pt(q,l,h),pt(q,r,h),col);
   const surface=t.weather==='눈'?0xd6e2ec:last.surface==='dirt'?0xbc9170:t.weather==='비'?0x344254:0x505c69;
   // Shared edges only: no full-width shoulder underneath an independently triangulated road.
   for(const side of [-1,1]){
    const strip=(lo,hi,color)=>band(Math.min(side*lo,side*hi),Math.max(side*lo,side*hi),0,color);
    strip(0,.045,i%10<4?0xf3dfb4:surface);strip(.045,w*.5,surface);const edge=t.weather==='눈'?0xe8eff2:last.surface==='dirt'?0xb88a69:t.weather==='비'?0x404e61:0x4c5864;
    strip(w*.5,w-.13,edge);
    strip(w-.13,w+.13,Math.floor(i/3)%2?0xd97760:0xffedcc);strip(w+.13,w+.75,0xd9c298);
    const a=pt(last,side*(w+.75),-.04),b=pt(q,side*(w+.75),-.04);add(a,[a[0],a[1]-.37,a[2]],b,[b[0],b[1]-.37,b[2]],Math.floor(i/4)%2?0xc8ab85:0xd1b58f);}
   // Separate bounds let the camera cull road sections behind the driver.
   if(i%48===0)flush();
   last=q;}
  if(verts.length)flush();
  for(let j=0;j<2;j++){const p=t.at(.3+j*.36);for(let k=-7;k<=7;k++)this.box((j+k)%2?0xffefd0:0x33464c,p.x+p.tz*k*.40,p.h+.035,p.z-p.tx*k*.40,.40,.032,.38,Math.atan2(p.tx,p.tz));}
 }
 brickBoundary(t){
  if(!(t.brickEnd>t.brickStart))return;
  const T=THREE,canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#bc9381';ctx.fillRect(0,0,256,128);
  const clay=['#a95943','#ae624b','#984d3e','#b5674f','#a45645'];
  for(let row=0;row<4;row++)for(let col=-1;col<4;col++){ctx.fillStyle=clay[(col+5+row*3)%5];
   ctx.fillRect(col*64+(row%2)*32,32*row,62,30);}
  const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;this.textures.push(texture);
  const verts=[],uv=[],indices=[],caps=[],capColors=[];
  const point=(q,l,h)=>{const x=q.x+q.tz*l*side,z=q.z-q.tx*l*side;return [x,landHeight(x,z)+h,z];};
  // Negative lateral is the left side in the fixed race camera on this descent.
  const side=-1,width=t.width+3.05,length=t.brickEnd-t.brickStart,steps=Math.ceil(length/.75);
  for(let i=0;i<=steps;i++){
   const d=length*i/steps,q=t.at(t.brickStart+d),inside=point(q,width,0),top=point(q,width,1.24),back=point(q,width+.42,1.24),outside=point(q,width+.42,0);
   verts.push(...inside,...top,...back,...outside);uv.push(d/2.5,0,d/2.5,1,d/2.5,1,d/2.5,0);
   if(i){const n=i*4;indices.push(n-4,n,n-3,n,n+1,n-3,n-2,n+2,n-1,n+2,n+3,n-1);
    const prev=t.at(t.brickStart+length*(i-1)/steps);for(const pt of [point(prev,width-.06,1.27),point(prev,width+.48,1.27),point(q,width-.06,1.27),point(q,width-.06,1.27),point(prev,width+.48,1.27),point(q,width+.48,1.27)]){caps.push(...pt);capColors.push(.48,.29,.22);}}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();this.geos.add(geo);this.scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({map:texture,side:T.DoubleSide})));this.surface(caps,capColors);
 }
 downhillRoadside(t){
  if(!['hill','pass'].includes(t.id)||!(t.brickEnd>t.brickStart))return;
  const begin=t.brickStart-8,end=t.brickEnd+8,vertices=[],colors=[],T=THREE;
  const side=(q,l,y=0)=>{const x=q.x-q.tz*l,z=q.z+q.tx*l;return [x,landHeight(x,z)+y,z];};
  const quad=(a,b,c,d,color)=>{const k=new T.Color(color);for(const p of [a,b,c,c,b,d]){vertices.push(...p);colors.push(k.r,k.g,k.b);}};
  const box=this.box.bind(this),shrub=(c,x,y,z,w,h,d)=>this.put(this.ball,c,x,y,z,w,h,d);
  const snow=t.weather==='눈',steps=Math.ceil((end-begin)/.85);
  for(let i=0;i<steps;i++){
   const d=begin+(end-begin)*i/steps,dd=begin+(end-begin)*(i+1)/steps;
   const q=t.at(d),n=t.at(dd),w=t.width;
   // Warm pavers between the shoulder and the original brick wall; tread follows the grade.
   for(const [inner,outer,lift,col] of [[.78,.92,.06,0x98897a],[.92,2.94,.065,snow?0xc7d4d1:(i%2?0xcbb9a3:0xc4b39f)],[2.94,2.99,.068,0xe3d5b8]]){
    quad(side(q,w+inner,lift),side(q,w+outer,lift),side(n,w+inner,lift),side(n,w+outer,lift),col);
   }
   // Break the bare hillside into short planted terraces instead of masking the slope.
   if(i%12<9){
    const base=w+4.20,back=w+4.73;
    quad(side(q,base,-.16),side(q,base,.46),side(n,base,-.16),side(n,base,.46),i%3?0x8c877c:0xa9a194);
    quad(side(q,base,.46),side(q,back,.46),side(n,base,.46),side(n,back,.46),0xc4b6a1);
    quad(side(q,back,-.16),side(q,back,.46),side(n,back,-.16),side(n,back,.46),0x8b8a7f);
    quad(side(q,back,.09),side(q,w+6.70,.07),side(n,back,.09),side(n,w+6.70,.07),snow?0xb8cbc3:(i%2?0x7e9e75:0x87a681));
   }
   if(i%4===1&&i%12<9){
    const [x,y,z]=side(q,w+5.50);
    shrub(i%3?0x83a775:0x9bb98a,x,y+.32,z,.55,.56,.60);
    shrub(i%3?0xb1be8d:0xd6b5a6,x+.11,y+.53,z+.25,.32,.37,.36);
   }
   if(i%12===10){
    const a=Math.atan2(q.tx,q.tz);
    for(let j=0;j<6;j++){
     const [x,y,z]=side(q,w+3.91+j*.48);
     box(j%2?0xc5baaa:0xaea599,x,y+.13,z,.56,.25,1.15,a);
    }
    const [x,y,z]=side(q,w+7.10);
    box(0x977657,x,y+.37,z,.48,.14,1.18,a);
    for(const b of [-.36,.36])box(0x657276,x+q.tx*b,y+.17,z+q.tz*b,.18,.34,.18,a);
   }
   if(i%13===4){
    const [x,y,z]=side(q,w+3.70),a=Math.atan2(q.tx,q.tz);
    box(0x565e64,x,y+1.40,z,.105,2.8,.105,a);
    box(0x665f58,x,y+2.82,z,.36,.13,.28,a);
    shrub(t.night||t.weather==='비'?0xffdb98:0xf4deb5,x,y+2.73,z,.16,.09,.12);
   }
  }
  this.surface(vertices,colors);
 }
 puddleEdge(pool,angle){return puddleShapeEdge(pool,angle);}
 makePuddles(t){
  if(!t.pools?.length)return;
  const T=THREE;
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  for(const pool of t.pools||[]){
   const vertices=[],rgba=[],rings=[0,.54,.84,1,1.12],steps=48,base=new T.Color(t.at(pool.d).surface==='dirt'?0x515354:0x384c53),sky=new T.Color(t.night?0xabbde7:0xaebec5);
   const alphas=[.68,.70,.62,.34,0];
   const vertex=(i,k)=>{
    const ang=(i%steps)*2*Math.PI/steps,r=rings[k]*this.puddleEdge(pool,ang);
    const along=Math.sin(ang)*pool.rz*r,lateral=Math.cos(ang)*pool.rx*r;
    const p=t.at(pool.d+along),l=pool.lane+lateral,x=p.x+p.tz*l,z=p.z-p.tx*l;
    const shine=Math.exp(-((lateral*.70+along*.42-.22)**2)/.075)*rings[k]*.32;
    const ripple=.5+.5*Math.cos(12*along+3*Math.sin(5*lateral));
    const color=base.clone().lerp(sky,.07+shine*(1.1+ripple)+.13*rings[k]*ripple);
    vertices.push(x,landHeight(x,z)+.023,z);rgba.push(color.r,color.g,color.b,alphas[k]);
   };
   for(let i=0;i<steps;i++){
    vertex(i,0);vertex(i,1);vertex(i+1,1);
    for(let k=1;k<rings.length-1;k++){vertex(i,k);vertex(i,k+1);vertex(i+1,k+1);vertex(i,k);vertex(i+1,k+1);vertex(i+1,k);}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
   this.scene.add(new T.Mesh(geo,mat));
  }
 }
 lightCones(){
  // Two tapered shells in one draw. Back faces avoid double blending on mobile.
  const T=THREE,pos=[],rgb=[],idx=[];
  for(const side of [-1,1]){
   for(let j=0;j<4;j++)for(let k=0;k<10;k++){
    const a=k*Math.PI/5,f=j/3,i=pos.length/3;
    pos.push(side*.55+(.14+f*.84)*Math.cos(a),-.31*f+(.06+f*.38)*Math.sin(a),f*5.6);
    const v=(1-f)**3;rgb.push(v,v*.81,v*.42);
    if(j){const next=k===9?i-9:i+1;idx.push(i-10,next-10,i,i,next-10,next);}
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(idx);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.BackSide,
   fog:false,blending:T.AdditiveBlending,opacity:this.track.weather==='비'?.145:.095});
  return {geo,mat};
 }
 nightKit(body,l){
  const T=THREE,front=this.headlamp??=new T.MeshLambertMaterial({color:0xffe4a6,emissive:0xfff4c9}),
   rear=new T.MeshLambertMaterial({color:0x741420,emissive:0xc12321});
  const cones=this.cones??=this.lightCones(),shaft=new T.Mesh(cones.geo,cones.mat);
  shaft.position.set(0,.60,l*.5+.08);body.add(shaft);
  for(const [z,mat] of [[l*.5+.04,front],[-l*.5-.045,rear]]){
   const pair=new T.InstancedMesh(this.ball,mat,2);
   for(let i=0;i<2;i++)pair.setMatrixAt(i,new T.Matrix4().makeScale(.205,.092,.086).setPosition(i?-.55:.55,.6,z));
   body.add(pair);}
  const positions=[],colors=[],indices=[],rows=7;
  for(let j=0;j<rows;j++)for(let k=0;k<5;k++){positions.push(0,0,0);const v=(1-j/(rows-1))*(1-Math.abs(k-2)/2)*.225;colors.push(v,v*.89,v*.53);if(j&&k){const i=j*5+k;indices.push(i-6,i-5,i,i-6,i,i-1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  const beam=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));beam.frustumCulled=false;this.scene.add(beam);
  return {rear,beam};
 }
 updateNight(kit,r,t){
  kit.rear.emissive.setHex(r.braked?0xff4935:0xc12321);
  const a=kit.beam.geometry.attributes.position,dx=Math.sin(r.yaw),dz=Math.cos(r.yaw);
  for(let j=0;j<7;j++){const f=j/6,d=1.4+f*8.25,cx=r.x+dx*d,cz=r.z+dz*d,q=t.project(cx,cz,r.d+d);
   for(let k=0;k<5;k++){const side=(k-2)*(.38+f*.66),x=cx+dz*side,z=cz-dx*side;
    a.setXYZ(j*5+k,x,landHeight(x,z)+.085,z);}}
  a.needsUpdate=true;
 }
 water(w,r,t,time){
  if(!t.pools?.length||r.speed<1||time<(w.nextSplash||0))return;
  const dx=Math.sin(r.yaw),dz=Math.cos(r.yaw);
  for(const pool of t.pools){let delta=(r.d-pool.d)%t.length;if(delta>t.length/2)delta-=t.length;if(delta<-t.length/2)delta+=t.length;if(Math.abs(delta)>4)continue;
   const q=t.at(pool.d);for(const side of [-1,1])for(const axle of [-.84,.84]){
    const x=r.x+dx*axle+side*.80*dz,z=r.z+dz*axle-side*.80*dx;
    const longitudinal=(x-q.x)*q.tx+(z-q.z)*q.tz,lateral=(x-q.x)*q.tz-(z-q.z)*q.tx-pool.lane;
    const unitX=lateral/pool.rx,unitZ=longitudinal/pool.rz;if(Math.hypot(unitX,unitZ)>this.puddleEdge(pool,Math.atan2(unitZ,unitX)))continue;
    w.nextSplash=time+.11;const list=this.sprays||(this.sprays=[]);
    for(let i=0;i<6;i++){const f=this.effect(list,36,this.ball,0xc7efff,x,q.h+.16,z,.09,.20,.09,0,time+.44);Object.assign(f,{x,y:q.h+.16,z,born:time,dx:-dx*(1+i*.16)+side*dz*(1+i*.36),dz:-dz*(1+i*.16)-side*dx*(1+i*.36),up:2+i*.26});}return;
   }}
 }
 hood(c,r,time,gentle){
  const stage=r.contacts>=10?2:r.contacts>=5?1:0;
  if(!stage)return;
  if(!c.damage){c.damage=new THREE.Group();c.body.add(c.damage);for(let i=0;i<8;i++){const m=new THREE.Mesh(i<6?this.ball:this.cone,this.material(i<6?(i%2?0x302f35:0x474448):(i===6?0xf76d29:0xffc446)));c.damage.add(m);}}
  const d=c.damage;d.position.set(0,.82,bodyLength[r.visualShape??r.model.shape]*.33);
  d.children.forEach((m,i)=>{m.visible=i<(stage===2?8:3);if(!m.visible)return;const u=(time*(i<6?1.1:3)+i*.37)%1;
   if(i<6){const size=(.12+u*.24)*(stage===2?1.32:1);m.scale.setScalar(size);m.position.set(Math.sin(i+u*4)*u*.23,u*(stage===2?2.1:1.5),-u*.43);}
   else{m.position.set((i-6.5)*.24,.22,-.03);m.scale.set(.16,.38+u*.34,.18);}});
  if(!gentle)c.body.rotation.z+=Math.sin(time*47)*(stage===2?.025:.012);
 }
 label(name,x,y,z){if(this.building){const [cx,cz,dx,dz,sx,sy,sz]=this.building;x=cx+dx+(x-cx)*sx;z=cz+dz+(z-cz)*sz;y*=sy;}const T=THREE,c=document.createElement('canvas');c.width=320;c.height=80;const g=c.getContext('2d');const led=name.startsWith('관악03');g.fillStyle=led?'#142925':'#fff5db';g.beginPath();g.roundRect(4,5,312,66,led?7:23);g.fill();g.strokeStyle='#658379';g.lineWidth=5;g.stroke();g.fillStyle=led?'#bef17e':'#304c45';const max=284;let font=led?30:37;g.font='bold '+font+'px system-ui';const measured=g.measureText(name).width;if(measured>max){font=Math.max(14,Math.floor(font*max/measured));g.font='bold '+font+'px system-ui';}g.textAlign='center';g.textBaseline='middle';if(led&&(this.track.night||this.track.weather==='비')){
   g.shadowColor='#65ff81';g.shadowBlur=10;g.fillStyle='#deffa4';
  }
  g.fillText(name,160,39,max);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;this.textures.push(tex);const m=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:true}));m.position.set(x*Config.courseScale,y+landHeight(x*Config.courseScale,z*Config.courseScale),z*Config.courseScale);m.scale.set(name.includes('마을버스')?5.4:4,1,1);m.userData.label=name;this.scene.add(m);this.labels.push(m);}
 landmarks(t){const b=this.box.bind(this),s=(...a)=>this.put(this.ball,...a),safe=(x,z)=>Math.min(...t.path.map(p=>Math.hypot(x-p.x/Config.courseScale,z-p.z/Config.courseScale)));
 // STR3: register circular building colliders (world metres) on the track.
 // A circle is kept only when its surface stays 1.0-3.0 m beyond the road
 // edge, so normal on-road driving never touches it but a car leaving the
 // road can no longer pass through the wall.
 t.colliders=[];
 const hit=(x,z,w,d)=>{let cx=x,cz=z;if(this.building){const q=this.building;cx=q[0]+q[2]+(x-q[0])*q[4];cz=q[1]+q[3]+(z-q[1])*q[6];w*=q[4];d*=q[6];}
  const S=Config.courseScale,r=Math.min(w,d)/2,n=Math.max(1,Math.ceil(Math.max(w,d)/Math.min(w,d)-.25)),span=Math.max(w,d)-2*r;
  for(let i=0;i<n;i++){const o=n>1?-span/2+span*i/(n-1):0,px=(cx+(w>=d?o:0))*S,pz=(cz+(w>=d?0:o))*S,rr=r*S;let md=Infinity;for(const p of t.path){const dd=Math.hypot(p.x-px,p.z-pz);if(dd<md)md=dd;}
   if(md-rr>=t.width+1&&md-rr<=t.width+3)t.colliders.push({x:px,z:pz,r:rr});}};
  const house=(x,z,w,d,h,col,wall=0xe9d0a9)=>{this.baseHeight=landHeight(x*Config.courseScale,z*Config.courseScale);b(0xbda889,x,-.32,z,w+.2,.82,d+.18);b(0x9db087,x+.34,.01,z+.32,w+.8,.12,d+.5);b(wall,x,h/2,z,w,h,d);b(0x754c3c,x,h-.12,z,w+.29,.19,d+.33);
   b(col,x,h+.16,z,w+.5,.48,d+.55);
   for(const side of [-1,1]){
    b(0xffe3b6,x+side*(w/2-.15),h*.48,z+d/2,.26,h*.95,.32);
    b(0x527383,x+side*w/2,h*.54,z,.13,.74,d*.54);
    b(0xf6dcad,x+side*w/2,h*.54-.44,z,.28,.13,d*.61);
   }b(col,x,h+.42,z,w*.87,.25,d*.74);
   for(let k=-w/2+.7;k<w/2-.25;k+=1.35){b(0xffe9c7,x+k,h*.54,z+d/2,1,.94,.10);b(0x73999e,x+k,h*.54,z+d/2+.07,.80,.71,.09);}
   b(0x64857f,x,.76,z+d/2+.12,.85,1.48,.17);b(0xd39b74,x,1.63,z+d/2+.23,1.45,.22,.62);hit(x,z,w,d);this.baseHeight=null;};
  // Original miniature facades. Locations and connecting paths are stylized.
  const main=[0,14.1,-.5,-1.5,1.32,1.42,1.18],somang=[0,1,-.5,1.25,1.32,1.35,1.18],gym=[18.4,-12.5,0,0,1.19,1.45,1.26],faith=[-2.9,-32.9,-.75,-1.25,1.2,1.24,1.08],dining=[0,-42,-.5,1.25,1.15,1.20,1.10];
  this.building=main;
  b(0xc6cdd0,0,1.5,14.1,14.6,3,3.35);b(0x759f87,0,3.05,14.1,15,.23,3.75);hit(0,14.1,14.6,3.35);
  for(const side of [-1,1])for(const y of [.60,1.52,2.47])for(let x=-6.35;x<6.7;x+=1.43){
   b(0xe1e3de,x,y,14.1+side*1.69,1.17,.50,.09);b(t.night||t.weather==='비'?0xf6cc89:0x345568,x,y,14.1+side*1.75,1.03,.39,.06);
   b(0xabc6ca,x,y,14.1+side*1.79,.045,.40,.06);
   b(0xf1ead6,x,y-.24,14.1+side*1.79,1.23,.08,.23);
  }
  for(const side of [-1,1]){
   b(0x425c58,0,2.89,14.1+side*1.76,14.78,.12,.25);
   b(0xdbebd9,0,3.06,14.1+side*1.89,15,.095,.10);
  }
  b(0xd5dbd9,-.4,1.9,14.2,1.67,3.8,3.48);b(0x749786,-.4,3.85,14.2,1.85,.18,3.64);
  const arch=(x,y,z,w,d,color)=>{x=main[0]+main[2]+(x-main[0])*main[4];z=main[1]+main[3]+(z-main[1])*main[6];y*=main[5];w*=main[4];d*=main[6];const v=[],idx=[],S=Config.courseScale;for(let k=0;k<=10;k++){const angle=Math.PI*k/10;for(const side of [-1,1])v.push((x+side*w/2)*S,landHeight(x*S,z*S)+y+Math.sin(angle)*d*.42,(z+Math.cos(angle)*d*.5)*S);if(k){const i=k*2;idx.push(i-2,i-1,i,i,i-1,i+1);}}
   const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geom.setIndex(idx);geom.computeVertexNormals();const mat=new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.85});this.scene.add(new THREE.Mesh(geom,mat));};
  for(let j=0;j<6;j++){const x=-5.8+j*.68; b(0xbdc4c3,x,.10+j*.12,16.32,.72,.2+j*.24,1.03);arch(x,.92+j*.24,16.32,.76,1.23,0x267cb8);}
  for(let j=0;j<6;j++){const x=-5.8+j*.68;arch(x,1.16+j*.24,11.93,.76,1.6,0x267cb8);b(0x9ba6a9,x,.2+j*.13,11.93,.7,.4+j*.26,1.45);}
  arch(4.1,.98,16.05,2.48,1.4,0xedbd58);
  const [gx,gz]=[18.4,-12.5];
  this.building=somang;house(0,1,14.2,3,3.15,0x628c94,0xf0dfb3);this.label('소망관',0,4.8,1);
  b(0x4f7e8a,4.6,2.35,1,2.3,4.7,3.24);b(0xe7d5a7,4.6,4.78,1,2.55,.20,3.5);
  for(let j=0;j<3;j++){b(0xd3e4dc,-4.5+2.6*j,3.43,1,1.64,.42,1.2);b(0x698b96,-4.5+2.6*j,3.66,1,1.85,.12,1.38);}
  this.building=faith;house(-2.9,-32.9,9,4.2,3.65,0xb5a29b,0xad675a);this.label('믿음관',-2.9,4.6,-32.9);
  this.building=dining;house(0,-42,8,3.8,3.8,0xd5a452,0xf3dcc0);this.label('후생관(급식실)',0,4.8,-42);
  for(const side of [-1,1]){
   this.building=somang;for(let j=0;j<4;j++)b(0x758b95,-5+j*3.1,1.9,1+side*1.52,1.95,1.05,.13);
   this.building=faith;for(let j=0;j<5;j++)b(0x86584b,-6.5+j*1.80,1.85,-32.9+side*2.13,.21,3.5,.16);
   this.building=dining;b(0xe8be66,0,3.07,-42+side*1.94,7.7,.38,.2);}
  for(let j=0;j<3;j++)b(0xd7ddda,-2+j*1.7,4.03,-42,.9,.64,.82);
  this.building=null;house(-12.5,17.1,5,3.6,3,0xa83c2a,0xe6cdb2);this.label('구암관',-12.5,4.6,17.1);
  house(13.3,30.5,5.4,3.6,2.8,0x7d8f69,0xdfe4da);this.label('실습관',13.3,4.4,30.5);
  b(0x878d88,21.5,.75,-6,2.3,1.5,1.9);b(0x5f6a66,21.5,1.62,-6,2.5,.24,2.1);b(0xd8c98a,22.35,.75,-5.05,.18,1.1,.12);hit(21.5,-6,2.5,2.1);this.label('변전실',21.5,2.9,-6);
  this.building=null;b(0x879093,-14.5,.03,17.4,6.4,.15,3.3);for(let i=0;i<6;i++)b(0xf6eaca,-17.1+i,.13,17.4,.065,.03,2.5);this.label('주차장',-14.5,1.6,17.4);for(const gate of t.gates){
   const x=gate.x/Config.courseScale,z=gate.z/Config.courseScale,q=gate.road,front=gate.name==='정문';
   this.baseHeight=landHeight(gate.x,gate.z);const theta=Math.atan2(q.tx,q.tz);
   b(0xd6c9ae,x,.12,z,1.1,.25,4.6,theta);
   for(const sign of [-1,1]){const px=x+sign*q.tx*1.68,pz=z+sign*q.tz*1.68;
    b(front?0xd0a476:0xb47665,px,1.2,pz,.65,2.4,.65);b(0xf4e2c0,px,2.47,pz,.8,.2,.8);
    b(0x654d44,px,.21,pz,.79,.41,.79);
    for(let j=1;j<=6;j++)b(0x995945,px,.34+j*.31,pz,.67,.065,.67);
    b(0x344951,px,2.64,pz,.52,.15,.52);
    b(t.night||t.weather==='비'?0xffdb82:0xffedbe,px,2.86,pz,.35,.34,.35);
    b(0x344951,px,3.07,pz,.5,.11,.5);
   }
   // Low stepped brick returns hug the outside of each gate.
   for(const dir of [-1,1])for(let j=0;j<5;j++){
    const d=dir*(2.17+j*.43),u=x+q.tx*d,v=z+q.tz*d;
    if(safe(u,v)*Config.courseScale<t.width+1.15)continue;
    const h=landHeight(u*Config.courseScale,v*Config.courseScale)-this.baseHeight;
    for(let row=0;row<4;row++)b((row+j)%2?0x9e4e39:0xc47051,u,h+.12+row*.22,v,.39,.21,.419,theta);
    b(0xedcf9e,u,h+.95,v,.46,.12,.43,theta);
    b(0x51625c,u,h+1.19,v,.05,.38,.05);
    b(0x455654,u,h+1.4,v,.09,.085,.45,theta);
   }
   b(front?0x407d70:0x8d564e,x,2.48,z,.45,.39,3.7,theta);
   this.label(gate.name,x,3.88,z);this.baseHeight=null;
  }
  this.building=gym;this.gymLocation=[gx,gz];this.baseHeight=landHeight(gx*Config.courseScale,gz*Config.courseScale);b(0xbba491,gx,-.28,gz,6.4,.88,8.1);// Recess the gym lobby behind the existing footprint.
  b(0x314854,gx,.56,gz,4.8,1.12,6.15);
  b(0xaa604e,gx,2.19,gz,6.3,2.26,7.8);
  b(0xd9d4c5,gx,1.1,gz,6.47,.19,7.95);
  for(const side of [-1,1]){
   for(let j=-3;j<=3;j+=2)b(0xdddacf,gx+side*2.95,.53,gz+j*1.2,.35,1.06,.36);
   b(0xb6bcba,gx+side*1.18,.93,gz+4.42,.085,.09,1.03);
  }
  b(0xb6c1c2,gx,3.23,gz,6.52,.42,8.0);s(0xb6c1c2,gx,3.28,gz,3.2,1.2,3.9);
  for(const side of [-1,1]){b(0xe0e5dd,gx+side*3.21,3.1,gz,.16,.55,8.04);for(let j=-3;j<=3;j++){b(0x637d87,gx+side*3.3,1.85,gz+j,.10,.86,.57);b(0x83949a,gx+side*3.32,3.13,gz+j,.08,.15,.38);}}
  for(let j=0;j<10;j++)b(0x71848a,gx-2.88+j*.64,3.24,gz+4.02,.25,.10,.05);
  for(const side of [-1,1])for(let j=0;j<6;j++)for(const y of [1.04,2.20]){
   b(0xbac1bf,gx-2.58+j*1.03,y,gz+side*3.92,.78,.69,.08);b(0x536977,gx-2.58+j*1.03,y,gz+side*3.97,.63,.50,.05);}
  for(let j=0;j<3;j++){b(0xb6b7ae,gx,.1+j*.13,gz+4.7-j*.28,2.2,.2+j*.26,.36);for(const side of [-1,1])b(0x6e7d7d,gx+side*1.06,.54+j*.13,gz+4.7-j*.28,.065,.68,.065);}
  b(0x283d42,gx,2.38,gz+4.09,3.1,.62,.13);hit(gx,gz,6.3,7.8);this.label('서광 랠리',gx,2.42,gz+4.03);this.label('이루어짐 체육관',gx,4.22,gz);this.baseHeight=null;this.building=null;this.basketballCourt();

  this.building=main;for(const x of [-4.8,3.2])b(0xc0cfac,x,3.24,13.85,1.05,.23,.64);
  for(let x=-6;x<7;x+=1.5)b(0x8db395,x,3.15,14.1,.045,.04,2.5);
  this.building=null;for(const [x,z,k] of [[-7,-2,.81],[-9,1,.55],[4,-1,.64],[8,1,.47],[-5,18,.75],[10,19,.7],[-9,18.5,.49]]){
   if(safe(x,z)<t.width/Config.courseScale+1.8)continue;
   s(0x97b982,x+.26,.035,z+.24,k*.94,.055,k*.66);b(0xa08060,x,.55*k,z,.22*k,1.15*k,.22*k);s(0x94bd88,x,1.44*k,z,.75*k,.87*k,.72*k);s(0xa8c997,x-.32*k,1.76*k,z,.48*k,.51*k,.44*k);
  }this.label('사랑관 · 서울관광고',-.5,5.95,12.65);
  const court=(x,z,w,d)=>{this.baseHeight=landHeight(x*Config.courseScale,z*Config.courseScale);b(0xb69e80,x,-.36,z,w+.52,.9,d+.58);b(0xcaaa83,x,.02,z,w+.52,.16,d+.58);b(0x72aa94,x,.13,z,w,.09,d);for(const sign of [-1,1]){b(0xffedcc,x+sign*w*.44,.19,z,.09,.04,d*.83);b(0xffedcc,x,.19,z+sign*d*.40,w*.88,.04,.09);b(0x708d80,x,.46,z+sign*d*.49,.13,.88,.13);}b(0xcad5bd,x,.47,z,.08,.62,d);b(0xffefd4,x,.80,z,.11,.11,d);this.baseHeight=null;};
  court(4.35,34.8,9.8,4.6);this.label('테니스장',4.35,1.7,34.8);court(0,-14.5,12,7);this.label('운동장',0,1.8,-14.5);
  b(0xe1d2ae,12,.06,4,3.6,.17,2.6);for(let i=0;i<2;i++){b(0x72a797,11.4+i,.76,4,.53,1.45,.46);b(0x3d606a,11.4+i,1.04,4.24,.34,.40,.06);}this.label('전기차충전소',12,2.2,4);
  for(let i=0;i<6;i++){const z=-36+i*8,x=-39-Math.cos(i)*2;if(safe(x,z)<t.width/Config.courseScale+9||t.stops.some(([a,b])=>Math.hypot(a-x*Config.courseScale,b-z*Config.courseScale)<17))continue;s(i%2?0x89ae78:0x9dbb82,x,-1.5,z,7,4.2+i%3,8.7);}
  for(let i=0;i<42;i++){const x=-32-(i%3)*2.9+Math.sin(i)*.8,z=-32+Math.floor(i/3)*3.8;if(t.stops.some(([a,b])=>Math.hypot(a-x*Config.courseScale,b-z*Config.courseScale)<9)||safe(x,z)<t.width/Config.courseScale+2.2)continue;
   const k=.8+(i%4)*.16,base=Math.max(0,(-x-31)*.36);s(0x94b27b,x+.25,base+.02,z+.24,1.05*k,.09,k*.69);
   b(0x967653,x,base+.45*k,z,.32*k,.88*k,.32*k);
   for(let j=0;j<2;j++)this.put(this.cone,j?0x9abd83:0x689978,x,base+(1.23+j*.8)*k,z,(1.12-j*.29)*k,1.9*k,(1.12-j*.29)*k);
  }
  const student=(x,z,kit,longHair,wave=false)=>{
   const color=kit?0x324866:0x785941,skin=0xeebd9a;
   for(const side of [-1,1])b(0x394250,x+side*.105,.24,z,.15,.48,.17);
   b(color,x,.67,z,.40,.46,.22);s(skin,x,1.05,z,.205,.22,.195);
   s(0x433933,x,1.17,z-.025,.213,.14,.199);
   if(longHair)s(0x433933,x,1.01,z-.14,.19,.23,.10);
   if(!kit)b(0xe2d6bc,x,.78,z+.12,.08,.12,.04);
   b(color,x-.235,.64,z,.095,.32,.13);
   if(wave){const arm=new THREE.Mesh(this.plain,this.material(color));arm.scale.set(.13,.43,.15);
    arm.position.set((x+.24)*Config.courseScale,landHeight(x*Config.courseScale,z*Config.courseScale)+.95,z*Config.courseScale);
    this.scene.add(arm);this.waveArms.push(arm);}
   else b(color,x+.235,.64,z,.095,.32,.13);
  };
  for(const [wx,wz,name] of t.stops){const x=wx/Config.courseScale,z=wz/Config.courseScale;this.baseHeight=landHeight(wx,wz);b(0xd6c3a3,x,-.15,z,4.6,.96,3.1);if(name.startsWith('2호')){
    b(0x395546,x,0,z,3.1,.18,2.45);for(let j=0;j<5;j++)b(0xb8c2b7,x,.1+j*.09,z-.9+j*.38,2.15,.16,.40);
    for(const side of [-1,1]){b(0x519a66,x+side*1.38,.64,z,.27,1.17,2.46);b(0xdce5ce,x+side*1.38,1.25,z,.29,.10,2.50);}
    b(0x378258,x,2.55,z+.8,3.2,.78,.22);for(const side of [-1,1])b(0x60756a,x+side*1.35,1.3,z+.8,.14,2.6,.16);
   }else{b(0xd6cbb3,x,.05,z,3.25,.18,1.77);for(const side of [-1,1])b(0x596e72,x+side*1.35,1.15,z+.45,.12,2.25,.13);
    b(0x97b9bd,x,1.21,z+.48,2.62,1.50,.08);b(0xce986a,x,.51,z+.17,2.2,.16,.58);b(name.startsWith('5524')?0x527991:0x60956b,x,2.34,z,3.22,.20,1.62);}
   const edge=t.path.reduce((a,b)=>Math.hypot(a.x-wx,a.z-wz)<Math.hypot(b.x-wx,b.z-wz)?a:b);
   const dist=Math.hypot(edge.x-wx,edge.z-wz),dx=(edge.x-wx)/dist,dz=(edge.z-wz)/dist;
   for(let i=0;i<4;i++){const offset=(i-1.5)*.68;student(x+1.9*dx+offset*dz,z+1.9*dz-offset*dx,i%2,i===1||i===2);}

   if(name.startsWith('관악03')){b(0x40534c,x-1.2,2.65,z,.1,1.3,.1);b(0x40534c,x+1.2,2.65,z,.1,1.3,.1);}this.label(name,x,3.65,z);this.baseHeight=null;}
  for(const fraction of [.24,.63]){const q=t.at(t.length*fraction),l=t.width+1.8;for(let i=0;i<2;i++)student((q.x+q.tz*l+q.tx*i)/Config.courseScale,(q.z-q.tx*l+q.tz*i)/Config.courseScale,i,i,true);}
  // Small paved approaches follow each facade and stop at the outside of the curb.
  for(const site of t.frontages){
   if(site.gap>16)continue;
   const plate=this.labels.find(m=>m.userData.label.includes(site.name));if(plate){const boardX=site.x+(site.road.x-site.x)*.06,boardZ=site.z+(site.road.z-site.z)*.06;plate.position.set(boardX,landHeight(boardX,boardZ)+2.5,boardZ);plate.scale.set(3.6,.9,1);plate.material.depthTest=false;plate.renderOrder=2;}

   const q=site.road,dx=site.x-q.x,dz=site.z-q.z,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
   for(let d=t.width+1.25;d<len-.45;d+=.75){
    const x=(q.x+d*ux)/Config.courseScale,z=(q.z+d*uz)/Config.courseScale;
    b(0xdbccb0,x,.08,z,1.43,.16,.60,Math.atan2(ux,uz));
   }
  }
  this.label('국사봉',-32,6,-12);
  const west=this.westSites,reserved=(x,z)=>{x*=Config.courseScale;z*=Config.courseScale;return !!west&&(Math.hypot(x-west.x,z-west.z)<5.25||Math.hypot(x-west.px,z-west.pz)<7.3);};
  let seed=134;const random=()=>((seed=seed*16807%2147483647)/2147483647);const plots=[];
  for(let z=-26;z<=26;z+=6)for(let x=-37;x<=34;x+=7){if(reserved(x,z)||t.gates.some(g=>Math.hypot(g.x-x*Config.courseScale,g.z-z*Config.courseScale)<7)||t.stops.some(([a,b])=>Math.hypot(a-x*Config.courseScale,b-z*Config.courseScale)<8)||(Math.abs(x-gx)<5.4&&Math.abs(z-gz)<4.6)||safe(x,z)<t.width/Config.courseScale+3.5||Math.abs(x)<24&&z>-48&&z<38)continue;const color=[0xc67e6b,0x7c9bb7,0xdba582][plots.length%3];house(x,z,3.6,2.65,2.1,color);
  this.put(this.gable,color,x,2.72,z,3.95,1.1,1.75);plots.push([x,z]);}
  for(let i=0;i<180;i++){const x=random()*78-39,z=random()*60-30,k=.52+random()*.7;if(reserved(x,z)||t.gates.some(g=>Math.hypot(g.x-x*Config.courseScale,g.z-z*Config.courseScale)<7)||t.stops.some(([a,b])=>Math.hypot(a-x*Config.courseScale,b-z*Config.courseScale)<8)||(Math.abs(x-gx)<4.3&&Math.abs(z-gz)<3.4)||safe(x,z)<t.width/Config.courseScale+1.7||Math.abs(x)<24&&z>-48&&z<38||plots.some(([a,b])=>Math.abs(a-x)<2.5&&Math.abs(b-z)<2))continue;
   b(0x92765e,x,.65*k,z,.33*k,1.3*k,.33*k);s(0x9cb48a,x+.25,.01,z+.2,k,.065,k*.76);s(i%4?0x83ae8a:0xd6ac91,x,1.65*k,z,k,1.1*k,k*.8);s(i%4?0xa4c59a:0xe7c2a0,x-.35*k,2.24*k,z,k*.65,k*.67,k*.58);}
  for(let i=0;i<48;i++){const west=i<24,x=(west?-1:1)*(31+(i%3)*2.6)+Math.sin(i*2)*1.5,z=-53+Math.floor((i%24)/3)*11;
   if(reserved(x,z)||safe(x,z)<t.width/Config.courseScale+4||t.stops.some(([wx,wz])=>Math.hypot(x*Config.courseScale-wx,z*Config.courseScale-wz)<9))continue;
   if(west){const k=.85+(i%3)*.15;this.put(this.cone,0x709775,x,2*k,z,2*k,4*k,2*k);this.put(this.cone,0x98ae82,x,3*k,z,1.45*k,3*k,1.45*k);}
   else if(i%3===1){house(x,z,3.2,2.5,2,[0xbc7f66,0x819eb4][i%2]);}else s(0x92b681,x,1.4,z,1.2,1.7,1.3);
  }
    this.building=null;
    // STR4 (satellite-photo surroundings): east apartment towers, west/south
    // low-rise villas, east stone retaining wall, pine clusters, cherry trees.
    // Pure scenery - no hit() colliders; every item was verified statically to
    // stay outside all three course corridors (see review notes).
    const apt=(x,z,h)=>{const bh=this.baseHeight;this.baseHeight=landHeight(x*1.3,z*1.3);
      b(0xd8d3c8,x,0,z,7.8,.18,5); b(0xb9c0c9,x,h/2,z,7.8,h,5);
      for(let f=0;f<3;f++)b(0x8fa3b8,x,.8+f*(h-1.6)/2,z,7.9,.34,5.1);
      b(0x6d6a63,x,h+.22,z,8.3,.45,5.5); this.baseHeight=bh;};
    apt(50,-44,17); apt(50,-33,20); apt(50,-22,15); apt(50,27,19); apt(50,38,16);
    const villa=(x,z,c)=>{const bh=this.baseHeight;this.baseHeight=landHeight(x*1.3,z*1.3);
      b(0xcfc8bb,x,0,z,6,.16,4.4); b(c,x,1.5,z,5.6,3,4);
      this.put(this.gable,0xb0563f,x,3.3,z,6.2,.55,2.9);
      b(0x5d5148,x,1.1,z+2.06,1.1,1.5,.14); this.baseHeight=bh;};
    villa(-54,-18,0xd9cfc0); villa(-55,-6,0xc9d4dc); villa(-53,6,0xe3d7c3);
    villa(-55,18,0xd6c9bd); villa(-52,28,0xccd6c2);
    villa(-30,67,0xd9cfc0); villa(-19,69,0xc9d4dc); villa(-8,67,0xe3d7c3);
    villa(3,69,0xd6c9bd); villa(14,67,0xccd6c2); villa(24,69,0xd9cfc0);
    const stoneWall=(z0,z1)=>{const n=Math.max(2,Math.round((z1-z0)/2.2));
      for(let i=0;i<n;i++){const za=z0+(z1-z0)*i/n,zb=z0+(z1-z0)*(i+1)/n,zc=(za+zb)/2;
        const bh=this.baseHeight;this.baseHeight=landHeight(39.5*1.3,zc*1.3);
        b(i%2?0x8c877c:0x9a958a,39.5,.3,zc,.7,.6,zb-za-.06);
        b(0xa9a194,39.5,.68,zc,.86,.16,zb-za-.04); this.baseHeight=bh;}};
    stoneWall(-34,-2); stoneWall(2,17);
    const pine=(x,z,k)=>{const gy=landHeight(x*1.3,z*1.3),bh=this.baseHeight;this.baseHeight=gy;
      b(0x7a5c43,x,.7*k,z,.26*k,1.4*k,.26*k);
      this.put(this.cone,0x4e7a4a,x,2.2*k,z,2.2*k,3.2*k,2.2*k);
      this.put(this.cone,0x5d8a52,x,3.4*k,z,1.5*k,2.4*k,1.5*k);
      this.baseHeight=bh;};
    pine(44,-48,1.15); pine(48,-44,1.3); pine(42,-39,1); pine(47,-36,1.2); pine(52,-38,.9);
    pine(-40,-44,1.1); pine(-39,-37,1.25); pine(-38,-35,.95);
    const cherry=(x,z,k)=>{const bh=this.baseHeight;this.baseHeight=landHeight(x*1.3,z*1.3);
      b(0x966c57,x,.62*k,z,.2*k,1.24*k,.2*k);
      s(0xf19dba,x,1.55*k,z,.98*k,.72*k,.9*k); s(0xffc9da,x+.55*k,1.25*k,z+.2*k,.62*k,.5*k,.58*k);
      s(0xffc9da,x-.5*k,1.3*k,z-.25*k,.55*k,.45*k,.5*k); this.baseHeight=bh;};
    cherry(-25,61.8,1.05); cherry(-15,61.8,.9); cherry(-5,61.8,1.1); cherry(5,61.8,.95); cherry(15,61.8,1);
    cherry(-28,-54,1.05); cherry(-40.5,-10,.95); cherry(-40.5,8,1.1);
  this.landmarkScale=1;this.onLand=false;for(let d=1;d<t.length;d+=2.6){const p=t.at(d);if(p.h<2.7||(d>=t.brickStart-1&&d<=t.brickEnd+1))continue;const x=p.x+p.tz*(t.width+3.4),z=p.z-p.tx*(t.width+3.4);if(!this.railClear(t,p,x,z,2.65))continue;b(0x977d64,x,landHeight(x,z)+.33,z,.18,.75,.18);b(0xedc89e,x,landHeight(x,z)+.60,z,.16,.19,2.65,Math.atan2(p.tx,p.tz));}
 }
 outerRoads(t){
  // STR4: roads outside the campus (from the satellite photo). Segmented
  // surface strips following the terrain, dashed yellow centre lines, and
  // paver sidewalks flanking the south road. Scenery only, no colliders.
  const road=(x0,z0,x1,z1,hw)=>{const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),n=Math.max(2,Math.round(len/7)),ux=dx/len,uz=dz/len,px=-uz,pz=ux;
   for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,ax=x0+dx*a,az=z0+dz*a,bx=x0+dx*b,bz=z0+dz*b;
    const c1=[ax+px*hw,az+pz*hw],c2=[ax-px*hw,az-pz*hw],c3=[bx-px*hw,bz-pz*hw],c4=[bx+px*hw,bz+pz*hw];
    const H=(c,l)=>landHeight(c[0],c[1])+l;
    this.quad(0x565b60,[c1[0],H(c1,.045),c1[1]],[c2[0],H(c2,.045),c2[1]],[c3[0],H(c3,.045),c3[1]],[c4[0],H(c4,.045),c4[1]]);
    if(i%2===0){const cw=.14,d1=[ax+px*cw,az+pz*cw],d2=[ax-px*cw,az-pz*cw],d3=[bx-px*cw,bz-pz*cw],d4=[bx+px*cw,bz+pz*cw];
     this.quad(0xe9bd45,[d1[0],H(d1,.058),d1[1]],[d2[0],H(d2,.058),d2[1]],[d3[0],H(d3,.058),d3[1]],[d4[0],H(d4,.058),d4[1]]);}}};
  road(-56,-66,-56,44,2.6);
  road(56.5,-36,56.5,74,2.6);
  road(-60,75.4,52,75.4,2.9);
  const pave=(zc)=>{const n=16;for(let i=0;i<n;i++){const ax=-60+112*i/n,bx=-60+112*(i+1)/n;
   const ya=(x)=>landHeight(x,zc)+.05;
   this.quad(i%2?0xcbb9a3:0xc4b39f,[ax,ya(ax),zc-1.1],[ax,ya(ax),zc+1.1],[bx,ya(bx),zc+1.1],[bx,ya(bx),zc-1.1]);}};
  pave(71.2); pave(79.6);
 }
 southWalk(t){
  // STR4: paver sidewalk + yellow edge line on the south side of the yard
  // course's southern straight (main-gate approach). Starts outside the
  // driving corridor (width+0.90 > width+0.83 car reach), yard course only.
  if(t.id!=='yard')return;
  const P=t.path,N=P.length,W=t.width;
  const seg=(i,a0,a1,c)=>{const p=P[i],q=P[(i+1)%N],tx=q.x-p.x,tz=q.z-p.z,L=Math.hypot(tx,tz)||1;
   let sx=-tz/L,sz=tx/L; if(sz<0){sx=-sx;sz=-sz;}
   const A=[p.x+sx*a0,0,p.z+sz*a0],B=[p.x+sx*a1,0,p.z+sz*a1],
         C=[q.x+sx*a1,0,q.z+sz*a1],D=[q.x+sx*a0,0,q.z+sz*a0];
   A[1]=landHeight(A[0],A[2])+.055; B[1]=landHeight(B[0],B[2])+.055;
   C[1]=landHeight(C[0],C[2])+.055; D[1]=landHeight(D[0],D[2])+.055;
   this.quad(c,A,B,C,D);};
  for(let i=0;i<N;i++){const p=P[i],q=P[(i+1)%N],dx=q.x-p.x,dz=q.z-p.z;
   if(Math.abs(dz)>Math.abs(dx)*.6||Math.abs(dx)<2)continue;
   if(Math.abs(p.z-P[0].z)>4.5)continue;
   seg(i,W+.90,W+2.45,i%2?0xcbb9a3:0xc4b39f);
   seg(i,W+2.45,W+2.72,0xe9bd45);}
 }
 basketballCourt(){
  // A compact half court fits beside the gym without narrowing any of the three courses.
  const x=17.5,z=-21.5,w=4.3,d=4.3,S=Config.courseScale,b=this.box.bind(this);
  this.baseHeight=landHeight(x*S,(z-d*.5)*S);
  b(0x9eacac,x,-.66,z,w+.42,1.43,d+.42);
  b(0x306db5,x,.085,z,w,.10,d);
  b(0x789ed2,x,.143,z,.91,.025,1.35);
  const line=0xfff9e9;
  for(const k of [-1,1]){
   b(line,x+k*2,.162,z,.044,.024,4);
   b(line,x,.162,z+k*2,4,.024,.044);
   b(line,x+k*.46,.162,z,.044,.024,1.35);
  }
  b(line,x,.162,z+.675,.96,.024,.044);
  for(let i=0;i<16;i++){
   const a=(i+.5)*Math.PI/16;
   b(line,x+1.41*Math.cos(a),.162,z-.51+1.41*Math.sin(a),.28,.024,.043,Math.PI/2-a);
  }
  b(0x536b7f,x,1.05,z-1.90,.10,1.90,.11);
  b(0xf5f5e9,x,1.84,z-1.81,.87,.51,.09);
  b(0x457797,x,1.82,z-1.75,.44,.25,.032);
  const ring=[.19,.18];for(let j=0;j<8;j++){
   const a=(j+.5)*Math.PI/4;
   b(0xf0733d,x+ring[0]*Math.cos(a),1.69,z-1.52+ring[1]*Math.sin(a),.16,.036,.032,Math.PI/2-a);
  }
  for(const k of [-1,1])b(0xfff6df,x+k*.14,1.59,z-1.50,.021,.18,.024,0,0,k*.24);
  this.label('농구장',x,2.28,z);this.baseHeight=null;
 }
 railClear(t,q,x,z,length){
  // Protect the full rectangular car, including a yawed pickup or bus,
  // at the existing driving edge (width + .83). No physics changes.
  const reach=t.width+.83+Math.hypot(1.06,1.61)+.40;
  for(const step of [-.5,-.25,0,.25,.5]){
   const xx=x+step*length*q.tx,zz=z+step*length*q.tz;
   if(t.path.some(p=>Math.hypot(xx-p.x,zz-p.z)<reach))return false;
  }
  return true;
 }
 leftCampusSites(t){
  // Same west-side bend as the annotated driving view. The camera's right axis is (+10.6,+6.6) in X/Z.
  const candidates=t.path.filter(p=>p.x<-12&&p.tz>.45);
  const anchor=candidates.reduce((best,p)=>!best||Math.hypot(p.x+39,p.z-12)<Math.hypot(best.x+39,best.z-12)?p:best,null)||t.at(t.length*.86);
  const right=(x,z)=>10.6*x+6.6*z;
  const clear=(x,z)=>{
   let distance=Infinity;
   for(let i=1;i<t.path.length;i++){
    const p=t.path[i-1],q=t.path[i],dx=q.x-p.x,dz=q.z-p.z;
    const u=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1),0,1);
    distance=Math.min(distance,Math.hypot(x-p.x-dx*u,z-p.z-dz*u)-t.width);
   }
   return Math.min(distance,...t.frontages.map(a=>Math.hypot(Math.max(0,Math.abs(x-a.cx)-a.rx),Math.max(0,Math.abs(z-a.cz)-a.rz))));
  };
  const find=(screenSide,startOffset,need)=>{
   for(let j=0;j<18;j++)for(const along of [0,-2,2,-4,4,-6,6]){
    const d=anchor.d+along,q=t.at(d),sense=right(q.tz,-q.tx)>=0?1:-1,lateral=screenSide*sense*(t.width+startOffset+j*.6);
    const x=q.x+q.tz*lateral,z=q.z-q.tx*lateral;
    if(screenSide*right(x-q.x,z-q.z)>0&&clear(x,z)>=need)return{x,z,at:d};
   }
   return null;
  };
  const store=find(1,6.45,4.6),pond=find(-1,7.55,6.6);
  if(!store||!pond)return null;
  const q=t.at(store.at-2.9),left=t.at(pond.at+3.1);
  return {q,left,x:store.x,z:store.z,px:pond.x,pz:pond.z,anchor};
 }
 rallyScenery(t){
  const S=Config.courseScale, box=this.box.bind(this), ball=(c,x,y,z,w,h,d)=>this.put(this.ball,c,x,y,z,w,h,d);
  const sign=(title,x,y,z)=>this.label(title,x/S,y,z/S);
  const start=t.at(0), angle=Math.atan2(start.tx,start.tz), span=t.width+1.2;
  for(const side of [-1,1])box(0x206867,start.x+side*span*start.tz,start.h+2.65,start.z-side*span*start.tx,.42,5.3,.42);
  box(0x284954,start.x,start.h+5.25,start.z,2*span+.5,.8,.45,angle);
  for(let i=0;i<20;i++)for(let j=0;j<2;j++){
   const lateral=(i-9.5)*span/10;
   box((i+j)%2?0xfff0cb:0x354659,start.x+lateral*start.tz-.26*start.tx,start.h+5.06+j*.32,start.z-lateral*start.tx-.26*start.tz,span/10,.32,.08,angle);
  }
  for(const side of [-1,1]){
   const u=start.x+side*span*start.tz,v=start.z-side*span*start.tx;
   box(0x263e49,u,start.h+.43,v,.81,.86,.81,angle);
   for(const y of [.92,1.34,4.65])box(0xffbd50,u,start.h+y,v,.52,.19,.52,angle);
   box(0xffda88,u,start.h+5.76,v,.68,.19,.68,angle);
  }
  box(0xeab250,start.x,start.h+5.7,start.z,span*2,.10,.58,angle);
  sign('서울관광고 서광 랠리',start.x,6,start.z);
  const f=t.frontages[0];
  this.campusFocus=new THREE.Vector3(f.cx,2,f.cz);
  if(this.westSites){
  const {q,left,x,z,px,pz}=this.westSites,y=landHeight(x,z),py=landHeight(px,pz);
  box(0xf2c897,x,y+1.15,z,3.8,2.3,2.9);box(0x3d6867,x,y+1.25,z+1.48,2.9,.94,.1);
  for(let i=0;i<7;i++)box([0xea796d,0xffdb87,0x78b5a8][i%3],x+(i-3)*.58,y+2.27,z+1.15,.59,.24,1.65);
  sign('왔다가게',x,3.15,z);
  box(0xa47a54,x+2.85,y+.46,z,.73,.19,1.8);for(const k of [-.65,.65])box(0x566c61,x+2.85,y+.23,z+k,.52,.46,.12);
  ball(0x789d83,px,py+.07,pz,5.95,.26,3.58);
  ball(0x69b3bc,px,py+.19,pz,5.7,.25,3.35);
  for(let i=0;i<11;i++){
   const a=i*Math.PI*2/11,k=.68+(i%3)*.14;
   ball(i%2?0x9caa94:0xbebba2,px+5.57*Math.cos(a),py+.20,pz+3.26*Math.sin(a),k,.31,k*.69);
  }
  for(const [dx,dz] of [[-.8,.6],[1.15,-1.1],[2.4,.74]]){
   const top=py+.19+.25*Math.sqrt(1-(dx/5.7)**2-(dz/3.35)**2);
   ball(0x579d70,px+dx,top+.008,pz+dz,.37,.035,.27);
   ball(0xf3bed2,px+dx,top+.052,pz+dz,.115,.055,.09);
  }
  for(const [dx,dz] of [[-3.2,2],[-3.55,-1.8],[-.8,-2.65]]){
   const y=landHeight(px+dx,pz+dz);
   box(0x966c57,px+dx,y+1,pz+dz,.31,2,.31);
   ball(0xf19dba,px+dx,y+2.55,pz+dz,1.86,1.53,1.74);
   ball(0xffc9da,px+dx+.48,y+3.05,pz+dz+.24,1.34,1.18,1.33);
  }
  sign('벚꽃 연못',px,4.35,pz);
  this.campusFocus=new THREE.Vector3((x+px+t.frontages[0].cx)/3,2,(z+pz+t.frontages[0].cz)/3);
  for(const p of t.path){if(p.label==='정문'||p.label==='후문')continue;if(Math.hypot(p.x-q.x,p.z-q.z)<4.5)p.label='왔다가게';else if(Math.hypot(p.x-left.x,p.z-left.z)<4.5)p.label='벚꽃 연못';}
  }
  const fx=f.cx-3,fz=f.cz+f.rz+.8,fy=landHeight(fx,fz);
  box(0x9ca5a3,fx,fy+2.2,fz,.12,4.4,.12);box(0xfff7e4,fx+.54,fy+3.96,fz,1.02,.63,.07);
  ball(0xcd565c,fx+.54,fy+4.04,fz+.05,.28,.16,.05);ball(0x527aa3,fx+.54,fy+3.91,fz+.05,.28,.16,.05);
  box(0xaa7960,fx+3.28,fy+.11,fz,5.32,.27,.84);
  box(0x54805b,fx+3.28,fy+.31,fz,5.14,.24,.68);
  for(let i=0;i<10;i++)ball(i%2?0xf5b47d:0xe998ac,fx+1+i*.51,fy+.51,fz,.27,.21,.25);
  if(this.westSites){const {x,z}=this.westSites,y=landHeight(x,z);
  const ax=x-2.8,az=z-.6;box(0x956b4b,ax,y+.95,az,.12,1.9,.12);this.put(this.cone,0xf4a98a,ax,y+2.02,az,1.14,.62,1.14);box(0xdfbb91,ax,y+.75,az,.97,.13,.97);
  box(0xe3ac66,x,y+.65,z-2.12,2.4,1.3,.85);sign('외식조리 부스',x,1.85,z-2.15);sign('관광 안내',ax,1.4,az-1);}
  const glow=(lx,lz)=>{
   if(!t.night)return;
   if(!this.glowMat){
    const c=document.createElement('canvas');c.width=c.height=64;
    const wet=t.weather==='비',g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,'rgba(255,240,175,.54)');r.addColorStop(.28,'rgba(255,203,112,.29)');
    r.addColorStop(.68,'rgba(255,168,76,.09)');r.addColorStop(1,'rgba(255,164,75,0)');
    g.fillStyle=r;g.fillRect(0,0,64,64);
    if(wet){
     g.fillStyle='rgba(255,224,156,.085)';
     for(let i=0;i<27;i++)g.fillRect(21+i*17%23,14+i*13%31,1,1+i%4);
    }
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;this.textures.push(tex);
    this.glowMat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    this.glowGeo=new THREE.PlaneGeometry(wet?7.4:6.6,wet?8.6:6.6);
   }
   const g=new THREE.Mesh(this.glowGeo,this.glowMat);g.rotation.x=-Math.PI/2;g.position.set(lx,landHeight(lx,lz)+.16,lz);this.scene.add(g);
  };
  for(const gate of t.gates)glow(gate.x,gate.z);
  if(this.westSites){const {x,z,px,pz}=this.westSites;glow(x,z+2);glow(px,pz);}
  const rear=t.gates[1].road;for(let i=-2;i<=2;i++){
   const road=t.at((rear.d+i*3.8+t.length)%t.length),side=(t.gates[1].x-rear.x)*rear.tz-(t.gates[1].z-rear.z)*rear.tx>0?1:-1;
   const lx=road.x+side*(t.width+3.55)*road.tz,lz=road.z-side*(t.width+3.55)*road.tx,h=landHeight(lx,lz),a=Math.atan2(road.tx,road.tz);
   if(!this.railClear(t,road,lx,lz,3.8))continue;
   box(0xb1b7af,lx,h+.65,lz,.17,.25,3.8,a);box(0x656d67,lx,h+.6,lz,.16,1.2,.16);
   box(0xf3a252,lx,h+1.37,lz,.14,.77,1.28,a);
   for(const k of [-1,1])this.put(this.plain,0xfff4d5,lx-side*.10*road.tz,h+1.37+k*.135,lz+side*.10*road.tx,.11,.13,.52,a,null,k*.55);
   if(t.night){box(0x686c69,lx,h+1.85,lz,.13,3.7,.13);ball(0xffdf9a,lx,h+3.76,lz,.54,.44,.54);glow(lx-side*road.tz,lz+side*road.tx);}
  }
 }
 car(r,number){const T=THREE,root=new T.Group(),body=new T.Group();root.add(body);this.scene.add(root);const col=[0xe85444,0x4c95c6,0x56b390][teams.indexOf(r.team)]??r.team[1],trim=r.team[2],k=r.visualShape??(r.model.shape===3&&!ui.save.owned.includes('berry')?1:r.model.shape),l=bodyLength[k];
  const part=(geo,clr,x,y,z,w,h,d)=>this.put(geo,clr,x,y,z,w,h,d,0,body);
  const b=(...a)=>part(Math.min(a[4],a[5],a[6])<.10?this.plain:this.boxGeo,...a),s=(...a)=>part(this.ball,...a);
  const glass=0x102b42,rubber=0x151b25,ivory=0xffefce;
  // Flattened contact patch and highlights stay in the two existing body batches.
  s(0x29333c,0,.013,0,1.02,.023,l*.55);
  if(k===0||k===1||k===4){
   const roof=k===1?1.07:1.21;
   s(k===1?0xabc3ce:ivory,0,roof,-.19,.64,.105,.56);
   for(const side of [-1,1]){
    b(0x759daf,side*.655,.92,-.42,.025,.065,.36);
    b(col,side*.76,.85,.34,.25,.115,.16);
    s(0xffefd7,side*.54,.62,-l*.50,.19,.115,.067);
    s(0xe12d29,side*.54,.635,-l*.52,.156,.09,.045);
   }
  }
  b(rubber,0,.31,0,1.5,.28,l*.95);
  if(k===0){
   b(col,0,.55,0,1.62,.52,l);s(col,0,.68,.61,.77,.20,.61);
   b(glass,0,.89,-.19,1.31,.60,1.22);b(ivory,0,1.17,-.20,1.38,.16,1.25);
   b(rubber,0,.48,1.15,.77,.24,.10);
   for(const y of [.43,.50,.57])b(0xd9e1df,0,y,1.215,.61,.025,.03);
   for(const side of [-1,1]){
    b(ivory,side*.66,.92,-.19,.05,.42,.07);
    for(const z of [-.74,.74])s(col,side*.71,.60,z,.24,.23,.43);
    s(0x708391,side*.53,.68,1.12,.27,.255,.17);
   }
   for(const side of [-1,1]){s(rubber,side*.53,.67,1.08,.23,.21,.13);s(0xfff8d9,side*.53,.71,1.25,.183,.173,.095);}
  }else if(k===1){
   b(col,0,.49,0,1.57,.45,l);b(col,0,.64,.83,1.46,.21,1.16);
   b(glass,0,.80,-.17,1.29,.47,1.48);b(col,0,1.02,-.20,1.21,.14,.98);
   b(0xc8dddf,0,1.047,-.18,1.04,.065,.78);b(rubber,0,.52,1.51,.80,.26,.09);
   for(let j=0;j<3;j++)b(0xd1d6cb,0,.44+j*.075,1.56,.69,.028,.035);
   for(const side of [-1,1])b(ivory,side*.59,.65,1.51,.40,.09,.09);
  }else if(k===2){
   b(col,0,.71,0,1.63,.68,l);b(glass,0,1.11,-.30,1.51,.60,1.98);b(ivory,0,1.43,-.31,1.60,.16,2.05);
   for(const side of [-1,1]){b(col,side*.75,1.13,-.42,.065,.50,.10);b(rubber,side*.51,1.55,-.31,.09,.10,1.65);b(ivory,side*.56,.79,1.38,.30,.18,.08);}
   b(rubber,0,.38,1.40,1.71,.26,.20);s(rubber,0,.82,-1.42,.37,.37,.17);
  }else if(k===4){b(col,0,.55,0,1.66,.64,l);b(glass,0,.94,-.16,1.40,.58,1.23);b(0xffc276,0,1.23,-.16,1.38,.16,1.12);b(ivory,0,.88,.72,.23,.06,.86);for(const x of [-.4,.4])s(ivory,x,.77,1.17,.20,.16,.11);b(rubber,0,.85,-1.13,1.61,.12,.30);
  }else if(k===5){b(0x428b59,0,.84,0,1.76,1.22,l);b(glass,0,1.49,0,1.66,.67,2.82);b(0x9ed989,0,1.86,0,1.79,.23,3.02);for(const x of [-.85,.85])for(const z of [-.72,0,.72])b(0x71bf7c,x,1.49,z,.07,.68,.09);
   for(const x of [-.57,.57])s(ivory,x,.71,1.48,.18,.15,.09);
   const texCanvas=document.createElement('canvas');texCanvas.width=256;texCanvas.height=80;const ctx=texCanvas.getContext('2d');const led=this.track.night||this.track.weather==='비';
   ctx.fillStyle=led?'#102823':'#ae302d';ctx.fillRect(0,0,256,80);ctx.fillStyle=led?'#deffa4':'white';
   if(led){ctx.shadowColor='#65ff81';ctx.shadowBlur=9;}ctx.font='bold 60px sans-serif';ctx.textAlign='center';ctx.fillText('관악03',128,60);
   const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;this.textures.push(tex);const mat=new T.MeshBasicMaterial({map:tex});for(const [x,y,z,ry] of [[0,1.78,1.52,0],[-.89,.92,0,-Math.PI/2],[.89,.92,0,Math.PI/2]]){const plate=new T.Mesh(new T.PlaneGeometry(1.23,.38),mat);plate.position.set(x,y,z);plate.rotation.y=ry;body.add(plate);}
  }else{
   const section=new T.Shape();section.moveTo(-1.52,.39);section.lineTo(1.52,.39);section.lineTo(1.48,.69);section.lineTo(.05,1.29);section.lineTo(-1.50,.82);section.closePath();
   const shell=new T.ExtrudeGeometry(section,{depth:1.63,bevelEnabled:false});shell.rotateY(-Math.PI/2);shell.translate(.815,0,0);
   part(shell,0xe1e5e6,0,0,0,1,1,1).material=this.paintShell??=this.paint.clone();
   this.paintShell.color.setHex(0xe1e5e6);
   b(glass,0,1.081,.51,1.49,.045,1.00).rotation.x=.395;
   b(0x65737b,0,1.055,-.76,1.41,.04,1.35).rotation.x=-.295;
   b(ivory,0,.69,1.49,1.55,.09,.075);b(col,0,.53,-1.49,1.44,.10,.07);
  }
  // One batch for tyres and rims. Only update the front axle on steering changes.
  const wheels=new T.InstancedMesh(this.cyl,this.material(0xffffff),12);
  const radius=[.34,.32,.41,.43,.36,.39][k],pivot=new T.Object3D(),piece=new T.Object3D();
  piece.rotation.z=Math.PI/2;
  body.add(wheels);
  const wheelParts=[[0,radius,.28,rubber],[.158,radius*.69,.06,0xffe4ad],[.194,radius*.31,.026,0x475663]];
  function axle(front,angle){
   let index=front?6:0;
   pivot.rotation.y=angle;
   for(const side of [-1,1]){
    pivot.position.set(side*(k===3?.89:.82),radius,(front?1:-1)*l*.31);
    pivot.updateMatrix();
    for(const [offset,r,width,color] of wheelParts){
     piece.position.x=side*offset;
     piece.scale.set(r,width,r);
     piece.updateMatrix();
     wheels.setMatrixAt(index,piece.matrix.premultiply(pivot.matrix));
     if(!wheels.userData.ready)wheels.setColorAt(index,new T.Color(color));
     index++;
    }
   }
   wheels.instanceMatrix.needsUpdate=true;
  }
  axle(false,0);axle(true,0);wheels.userData.ready=true;
  let lastAngle=0;
  const steerWheels=angle=>{if(angle!==lastAngle){axle(true,angle);lastAngle=angle;}};
  for(const side of [-1,1]){
   for(const z of [-l*.31,l*.31]){
    if(k===3)b(rubber,side*.83,.69,z,.30,.16,.83);
    if(k===2)b(rubber,side*.77,.75,z,.29,.21,.84);
   }
   b(k===3?0xbac9d3:ivory,side*.803,.56,0,.045,.065,l*.40);b(0xb43739,side*.55,.55,-l*.49,.32,.12,.08);}
  if(k===1){for(const side of [-1,1])b(0xd0dbe2,side*.66,.78,-.18,.055,.045,1.28);}
  if(k===0||k===4){for(const side of [-1,1]){s(0xfff5d2,side*.53,.72,l*.48,.12,.10,.10);b(trim,side*.49,.77,.70,.12,.05,.59);}}
  if(k===2)b(0x334346,0,1.53,-.36,.86,.08,.75);
  if(k===3)b(0x34454c,0,.85,-1.08,1.35,.06,.45);
  if(number===0){const pointer=new T.Mesh(new T.ConeGeometry(.18,.34,3),this.material(0xffc32e));pointer.position.y=k===5?2.24:k===2?1.94:1.67;pointer.rotation.z=Math.PI;body.add(pointer);}
  const flame=s(0xffbb55,0,.37,-l*.59,.18,.17,.45);flame.visible=false;
  // Body pieces share three instanced draws per car; steering pivots stay independent.
  for(const geom of [this.boxGeo,this.ball,this.plain]){const parts=body.children.filter(m=>m.isMesh&&m.geometry===geom&&m!==flame);
   if(!parts.length)continue;const merged=new T.InstancedMesh(geom,this.paint,parts.length);
   parts.forEach((m,i)=>{m.updateMatrix();merged.setMatrixAt(i,m.matrix);merged.setColorAt(i,m.material.color);body.remove(m);});body.add(merged);}
  return {root,body,steerWheels,flame,night:this.track.night?this.nightKit(body,l):null};}
 impact(x,y,z,strong,time,player){
  if(Math.hypot(player.x-x,player.z-z)>26)return;
  const pool=this.impacts||(this.impacts=[]);
  for(let i=0;i<(strong?8:5);i++){
   const smoke=i>=5,angle=i*2.4+time*3;
   const fx=this.effect(pool,32,smoke?this.ball:this.plain,smoke?0x686c70:0xffdc70,x,y,z,.05,.05,.05,angle,time+(smoke?.55:.24));
   if(!smoke){this.sparkMaterial??=new THREE.MeshBasicMaterial({color:0xffe798});fx.mesh.material=this.sparkMaterial;}fx.mesh.geometry=smoke?this.ball:this.plain;Object.assign(fx,{x,y,z,angle,time,smoke});
  }
 }
 flutterPetals(game,gentle){
  if(!this.westSites)return;
  const p=game.player,{left}=this.westSites,dx=p.x-left.x,dz=p.z-left.z;
  const nearby=!gentle&&game.phase==='race'&&dx*dx+dz*dz<14*14;
  if(!nearby){if(this.petals)this.petals.visible=false;return;}
  const T=THREE;
  if(!this.petals){
   const petal=new T.CircleGeometry(1,5);
   const mat=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
   this.petals=new T.InstancedMesh(petal,mat,24);
   this.petals.frustumCulled=false;this.petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
   for(let i=0;i<24;i++)this.petals.setColorAt(i,new T.Color([0xf58bb3,0xffbbcf,0xffdbe4][i%3]));
   this.scene.add(this.petals);
  }
  const o=this.tmp,windX=left.x-this.westSites.px,windZ=left.z-this.westSites.pz,a=Math.atan2(windZ,windX);
  this.petals.visible=true;
  for(let i=0;i<24;i++){
   const time=game.elapsed,u=(time*(.35+(i%4)*.025)+i*.137)%1;
   const lateral=(i*2.03%9)-4.5,drift=(u-.38)*13,bob=Math.sin(time*2.5+i)*.46;
   const x=left.x+Math.cos(a)*drift-Math.sin(a)*(lateral+bob),z=left.z+Math.sin(a)*drift+Math.cos(a)*(lateral+bob);
   o.position.set(x,landHeight(x,z)+.4+(1-u)*(1.9+(i%5)*.33),z);
   const scale=.077+(i%5)*.016;o.scale.set(scale,scale*.66,scale);
   o.rotation.set(time*2.9+i,time*1.9+i*.61,i*.74+u*3);o.updateMatrix();this.petals.setMatrixAt(i,o.matrix);
  }
  this.petals.instanceMatrix.needsUpdate=true;
 }
 render(game,dt){const {renderer,camera,track:t}=this,p=game.player,canvas=renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
  if(dt>.036)this.slow+=Math.min(dt,.075);else this.slow=Math.max(0,this.slow-dt*.55);
  if(this.slow>=.42&&this.factor>.65){this.factor=Math.max(.65,this.factor-.15);renderer.setPixelRatio(Math.min(devicePixelRatio,Config.mobileQuality.pixelRatio)*this.factor);this.slow=0;this.w=0;}
  if(this.w!==w||this.h!==h){this.w=w;this.h=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ahead=t.at(p.d+4+p.speed*.30),f=this.first?1:1-Math.exp(-dt*Config.cameraFollowSmoothing);
  const goal=new THREE.Vector3(mix(p.x,ahead.x,.52),mix(p.h,ahead.h,.42),mix(p.z,ahead.z,.52));const reveal=game.phase==='count'&&!ui.save.gentle&&!strReducedMotion()?clamp(game.count/3,0,1)**2:0;
  const sector=t.at(p.d).label;
  const site=t.gates.find(g=>g.name===sector)||t.frontages.find(s=>sector===s.name+' 앞길');
  const dist=site?Math.hypot(p.x-site.x,p.z-site.z):Infinity;
  const edge=clamp((17-dist)/8,0,1);const weight=.66*edge*edge*(3-2*edge);
  // Frame the facade and car together without changing the camera heading.
  const framingTarget=site&&weight>0?weight:0;
  this.frontagePull=mix(this.frontagePull||0,framingTarget,1-Math.exp(-dt*3));
  if(site){const x=site.cx===undefined?site.x:mix(site.x,site.cx,.52),z=site.cz===undefined?site.z:mix(site.z,site.cz,.52);
   goal.x=mix(goal.x,x,weight);goal.z=mix(goal.z,z,weight);goal.y=mix(goal.y,landHeight(x,z)+2,weight);}
  const crest=clamp((p.h-7)/11,0,1),ease=1-Math.exp(-dt*2.5);
  const above=crest*(cameraMode==='auto'?clamp(p.speed/topSpeed(p.model,p.up),0,1):zoomIndex/3);
  const overlook=this.overlook=mix(this.overlook??0,above,ease);goal.z+=(crest*3+overlook*11)*(1-this.frontagePull);goal.lerp(this.campusFocus,reveal);this.focus.lerp(goal,f);this.first=false;
  this.pull=mix(this.pull||0,p.boost&&!ui.save.gentle?Config.nitroPullback:0,f);const targetZoom=cameraMode==='auto'?1+.80*clamp(p.speed/(topSpeed(p.model,p.up)),0,1):Config.zoomDistances[zoomIndex];
  this.zoom=mix(this.zoom??targetZoom,targetZoom,cameraMode==='auto'?1-Math.exp(-dt*2.9):f);camera.position.copy(this.focus).addScaledVector(QuarterWorld.offset,(this.zoom*(1+this.pull)+.67*this.frontagePull+1.50*overlook+3.65*reveal)*Math.max(1,1.5/camera.aspect));
  camera.lookAt(this.focus);this.flutterPetals(game,ui.save.gentle||strReducedMotion());
  game.racers.forEach((r,i)=>{const c=this.cars[i];c.root.position.set(r.x,r.h+.032,r.z);c.body.rotation.z=ui.save.gentle?0:r.bump||0;c.root.rotation.y=r.yaw;c.root.rotation.x=0;c.root.rotation.order='YXZ';c.root.rotation.x=-Math.atan(r.grade);c.steerWheels(-(r.steer||0)*.43);c.flame.visible=r.boost;if(c.night)this.updateNight(c.night,r,t);if(i===0||Math.hypot(r.x-p.x,r.z-p.z)<25){this.water(c,r,t,game.elapsed);this.hood(c,r,game.elapsed,ui.save.gentle);}else if(c.damage)c.damage.visible=false;if(c.damage)c.damage.visible=i===0||Math.hypot(r.x-p.x,r.z-p.z)<25;});
  this.lamp.position.copy(this.cars[0].root.position);this.lamp.position.y+=.6;this.lamp.intensity=p.boost?3:0;
  if((p.slide>0||t.weather==="눈")&&p.speed>2&&game.elapsed>this.nextMark){this.nextMark=game.elapsed+(t.weather==="눈"?.12:.07);for(const side of [-1,1]){const x=p.x-Math.sin(p.yaw)*.8+side*.58*Math.cos(p.yaw),z=p.z-Math.cos(p.yaw)*.8-side*.58*Math.sin(p.yaw);
   this.effect(this.traces,Config.mobileQuality.skids,this.boxGeo,t.weather==="눈"?0x99aab4:0x424441,x,landHeight(x,z)+.045,z,.12,.024,.65,p.yaw,game.elapsed+4);
  }}
  if(p.speed>1&&game.elapsed>=this.nextDust){
   const rough=Math.abs(p.lane)>t.width-.12||t.at(p.d).surface==='dirt'||p.slide>0, wet=t.weather==='비';
   this.nextDust=game.elapsed+(rough?.085:.17);const radius=rough?.19:.10;
   for(const side of [-1,1]){const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw),x=p.x-dx+side*.68*dz,z=p.z-dz-side*.68*dx;
    const fx=this.effect(this.clouds,Config.mobileQuality.dust,this.ball,wet?0xc0e0ec:t.weather==='눈'?0xe4eff2:rough?0xb89a74:0xcbbaa4,x,p.h+.14,z,radius,wet?.14:radius*.7,radius,0,game.elapsed+(rough?.58:.38));
    Object.assign(fx,{x,y:p.h+.14,z,radius,height:wet?.14:radius*.7,born:game.elapsed});fx.dx=-dx*.6+side*dz*.49;fx.dz=-dz*.6-side*dx*.49;fx.rise=wet?.96:.53;fx.wet=wet;}
  }
  for(const [list,dust] of [[this.traces,false],[this.clouds,true]])for(const fx of list){fx.mesh.visible=fx.until>game.elapsed;if(dust&&fx.mesh.visible){const age=game.elapsed-fx.born,growth=1+age*.9;fx.mesh.position.set(fx.x+age*fx.dx,fx.y+age*fx.rise,fx.z+age*fx.dz);fx.mesh.scale.set(fx.radius*growth,fx.height*growth,fx.radius*growth);}}
  for(const f of this.impacts||[]){const age=game.elapsed-f.time;f.mesh.visible=age>=0&&game.elapsed<f.until;if(!f.mesh.visible)continue;
   const speed=f.smoke?1.2:5.6,scale=f.smoke?.12+age*.65:.070;
   f.mesh.position.set(f.x+Math.cos(f.angle)*speed*age,f.y+.12+age*(f.smoke?2.8:5.6)-age*age*2,f.z+Math.sin(f.angle)*speed*age);
   f.mesh.rotation.z=f.angle+.7;f.mesh.scale.set(scale,f.smoke?scale:scale*4,scale);
  }
  for(const f of this.sprays||[]){const u=game.elapsed-f.born;f.mesh.visible=u>=0&&game.elapsed<f.until;if(f.mesh.visible)f.mesh.position.set(f.x+f.dx*u,f.y+f.up*u-5*u*u,f.z+f.dz*u);}
  camera.updateMatrixWorld();
  const screen=this.labelScreen||(this.labelScreen=new THREE.Vector3());
  for(const arm of this.waveArms)arm.rotation.z=ui.save.gentle?-.4:-.48+.27*Math.sin(game.elapsed*4+arm.position.z);
  for(const m of this.labels){screen.copy(m.position).project(camera);m.visible=m.position.distanceTo(this.focus)<20+42*reveal&&Math.abs(screen.x)<.82&&screen.y>-.56&&screen.y<.88;}
  if(this.rain){
   this.rain.position.set(p.x,p.h,p.z);const snow=t.weather==='눈',a=this.rain.geometry.attributes.position,time=game.elapsed;
   if(snow){
    for(let i=0;i<a.count;i++){const fall=(time*(2.6+i%5*.2)+i*1.371)%9;
     const x=((i*13.27+time*(3.5+i%3)+Math.sin(time+i)*.6)%22)-11;
     a.setXYZ(i,x,9-fall,(i*7.31%22)-11);}
   }else{
    for(let i=0;i<a.count/2;i++){
     const fall=(time*(10.5+i%6*.52)+i*1.371)%17;
     const x=((i*13.27+time*2.4)%35)-17.5,z=(i*7.31%35)-17.5,y=16.5-fall,L=.38+(i%5)*.065;
     a.setXYZ(2*i,x,y,z);a.setXYZ(2*i+1,x-.22,y+L,z-.14);
    }
   }
   a.needsUpdate=true;
  }
  renderer.render(this.scene,camera);
 }
 effect(list,max,geo,col,x,y,z,w,h,d,yaw,until){let e;if(list.length<max){const mesh=new THREE.Mesh(geo,this.material(col));this.scene.add(mesh);e={mesh};}else e=list.shift();e.mesh.material=this.material(col);e.mesh.position.set(x,y,z);e.mesh.rotation.y=yaw;e.mesh.scale.set(w,h,d);e.until=until;list.push(e);return e;}
 dispose(){
  this.scene.environment=null;this.scene.fog=null;
  this.skyTarget?.dispose();this.skyTarget=null;
  const materials=new Set(this.cache.values()),geos=new Set();this.scene.traverse(m=>{if(m.material)materials.add(m.material);if(m.geometry)geos.add(m.geometry);if(m.isInstancedMesh)m.dispose();});materials.forEach(m=>m.dispose());geos.forEach(g=>g.dispose());this.textures.forEach(t=>t.dispose());this.renderer.dispose();this.renderer.forceContextLoss?.();}
}
QuarterWorld.campusCenter=new THREE.Vector3(0,1.4,1);
QuarterWorld.offset=new THREE.Vector3(-6.6,13.0,10.6);
