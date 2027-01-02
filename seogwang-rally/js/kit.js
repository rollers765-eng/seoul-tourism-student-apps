/* 도형 합치기, 코드로 그린 질감, 반복 배치 */
(function(root){
'use strict';
const T=root.THREE,TAU=Math.PI*2;
const seeded=s=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
const hash=(x,y,s)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,982451653);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
// 가장자리가 이어지는 잡음 (p칸마다 반복)
function noise(x,y,p,s=0){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=n=>((n%p)+p)%p;
 const a=hash(w(xi),w(yi),s),b=hash(w(xi+1),w(yi),s),c=hash(w(xi),w(yi+1),s),d=hash(w(xi+1),w(yi+1),s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(u,v,p,oct=4,s=0){let t=0,a=.5,n=0;for(let i=0;i<oct;i++){t+=a*noise(u*p,v*p,p,s+i);n+=a;a*=.5;p*=2;}return t/n;}
// 돌·자갈 무늬: 가장 가까운 점까지 거리
function cells(u,v,p,s=0){const x=u*p,y=v*p,xi=Math.floor(x),yi=Math.floor(y);let a=9,b=9,id=0;const w=n=>((n%p)+p)%p;
 for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const cx=xi+i,cy=yi+j,h=hash(w(cx),w(cy),s),d=Math.hypot(cx+h-x,cy+hash(w(cx),w(cy),s+7)-y);if(d<a){b=a;a=d;id=h;}else if(d<b)b=d;}return [a,b,id];}
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);return c;}
let aniso=4;
function texture(c,{srgb=true,repeat=true}={}){const t=new T.CanvasTexture(c);if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso;return t;}
// f(u,v) -> [r,g,b(0~1), 높이] 로 색과 요철을 함께 만든다
function surface(size,f,bump=1){
 const H=new Float32Array(size*size),col=canvas(size,size,(g)=>{const im=g.createImageData(size,size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const c=f(x/size,y/size),i=y*size+x;H[i]=c[3];for(let k=0;k<3;k++)im.data[i*4+k]=Math.max(0,Math.min(255,c[k]*255));im.data[i*4+3]=255;}g.putImageData(im,0,0);});
 const nor=canvas(size,size,(g)=>{const im=g.createImageData(size,size),k=bump*size/32;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const at=(a,b)=>H[((b+size)%size)*size+(a+size)%size];const dx=(at(x-1,y)-at(x+1,y))*k,dy=(at(x,y+1)-at(x,y-1))*-k,l=Math.hypot(dx,dy,1),i=(y*size+x)*4;im.data[i]=(dx/l*.5+.5)*255;im.data[i+1]=(-dy/l*.5+.5)*255;im.data[i+2]=(1/l*.5+.5)*255;im.data[i+3]=255;}g.putImageData(im,0,0);});
 return {map:texture(col),normalMap:texture(nor,{srgb:false})};
}
const M=(x=0,y=0,z=0,ry=0,sx=1,sy=sx,sz=sx,rx=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(sx,sy,sz));
// 색이 다른 조각을 한 덩어리로 합친다
class Bag{
 constructor(){this.p=[];this.n=[];this.u=[];this.c=[];}
 add(geo,color='#fff',mat){const g=geo.index?geo.toNonIndexed():geo.clone();if(mat){g.applyMatrix4(mat);if(mat.determinant()<0){const a=g.attributes;for(const k of ['position','normal','uv']){const t=a[k];if(!t)continue;const s=t.itemSize;for(let i=0;i<t.count;i+=3)for(let j=0;j<s;j++){const q=t.array[(i+1)*s+j];t.array[(i+1)*s+j]=t.array[(i+2)*s+j];t.array[(i+2)*s+j]=q;}}}}
  const c=new T.Color(color),P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;
  for(let i=0;i<P.count;i++){this.p.push(P.getX(i),P.getY(i),P.getZ(i));this.n.push(N.getX(i),N.getY(i),N.getZ(i));this.u.push(U?U.getX(i):0,U?U.getY(i):0);this.c.push(c.r,c.g,c.b);}g.dispose();return this;}
 box(color,x,y,z,w,h,d,ry=0,rx=0,rz=0){return this.add(BOX,color,M(x,y,z,ry,w,h,d,rx,rz));}
 cyl(color,x,y,z,r,h,seg=10,r2=r,rx=0,rz=0,ry=0){return this.add(new T.CylinderGeometry(r2,r,h,seg),color,M(x,y,z,ry,1,1,1,rx,rz));}
 geometry(){const g=new T.BufferGeometry();for(const [k,a,s] of [['position',this.p,3],['normal',this.n,3],['uv',this.u,2],['color',this.c,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));return g;}
 mesh(mat,{cast=true,receive=true}={}){const m=new T.Mesh(this.geometry(),mat);m.castShadow=cast;m.receiveShadow=receive;return m;}
}
const BOX=new T.BoxGeometry(1,1,1);
/* 같은 모양을 여러 무리가 나눠 쓰면, 그릴 때마다 점의 자리를 그래픽 장치에 다시 알려 준다(한 장에 천 번 넘게). 점은 함께 쓰되 겉봉만 무리마다 따로 두면 처음 한 번으로 끝난다 */
function share(geo){const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(geo.index);g.groups=geo.groups;g.drawRange=geo.drawRange;if(!geo.boundingSphere)geo.computeBoundingSphere();g.boundingSphere=geo.boundingSphere;g.boundingBox=geo.boundingBox;return g;}
// 같은 모양을 구역별로 나누어 배치해서, 안 보이는 구역은 그리지 않게 한다
function scatter(scene,geo,mat,list,{cell=170,cast=true,receive=true}={}){
 const groups=new Map();for(const it of list){const k=Math.floor(it.x/cell)+','+Math.floor(it.z/cell);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(it);}
 const out=[],c=new T.Color();for(const g of groups.values()){const m=new T.InstancedMesh(geo.userData.used?share(geo):geo,mat,g.length);geo.userData.used=1;g.forEach((it,i)=>{m.setMatrixAt(i,M(it.x,it.y,it.z,it.ry||0,it.sx||it.s||1,it.sy||it.s||1,it.sz||it.s||1));if(it.color)m.setColorAt(i,c.set(it.color));});m.castShadow=cast;m.receiveShadow=receive;m.computeBoundingSphere();scene.add(m);out.push(m);}return out;
}
const std=o=>new T.MeshStandardMaterial({roughness:.85,metalness:0,...o});
const paint=(o={})=>std({vertexColors:true,...o});
const font=(px,w=900)=>`${w} ${px}px "Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
// 간판. 글자가 폭을 넘지 않게 줄인다
function sign(text,{w=512,h=128,bg='#17335f',fg='#fff',size=78,stripe}={}){return texture(canvas(w,h,g=>{g.fillStyle=bg;g.fillRect(0,0,w,h);if(stripe){g.fillStyle=stripe;g.fillRect(0,h-h*.1,w,h*.1);}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=font(size);const m=g.measureText(text).width;if(m>w*.9)g.font=font(size*w*.9/m);g.fillText(text,w/2,h*.52);}),{repeat:false});}
root.RallyKit={TAU,seeded,noise,fbm,cells,canvas,texture,surface,M,Bag,BOX,share,scatter,std,paint,sign,font,setAniso:v=>{aniso=v;}};
})(globalThis);
