/* 네모를 모아 구역마다 한 덩어리로 만든다 */
(function(root){
'use strict';
const T=root.THREE,cache=new Map();
const rgb=c=>{if(Array.isArray(c))return c;let v=cache.get(c);if(!v){const k=new T.Color(c);v=[k.r,k.g,k.b];cache.set(c,v);}return v;};
const tint=(c,k)=>rgb(c).map(v=>v*k);
class Mesher{
 constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.v=0;}
 // 네 점은 겉에서 볼 때 시계 반대 방향
 quad(a,b,c,d,n,uv,color){const q=rgb(color),P=this.p,N=this.n,U=this.u,C=this.c,v=this.v;
  P.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2]);for(let k=0;k<4;k++){N.push(n[0],n[1],n[2]);C.push(q[0],q[1],q[2]);}U.push(...uv);this.i.push(v,v+1,v+2,v,v+2,v+3);this.v+=4;return this;}
 // 바닥의 두 점을 잇는 선 위에 벽을 세운다. 진행 방향의 오른쪽이 겉
 wall(x0,z0,x1,z1,y0,y1,uv,color){const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1;return this.quad([x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0],[-dz/l,0,dx/l],uv||[0,0,1,0,1,1,0,1],color);}
 flat(pts,y,color,k=0){const ys=Array.isArray(y)?y:[y,y,y,y];return this.quad(...pts.map((p,i)=>[p[0],ys[i],p[1]]),[0,1,0],k?pts.flatMap(p=>[p[0]/k,-p[1]/k]):[0,0,1,0,1,1,0,1],color);}
 // ry만큼 돌린 상자. y는 바닥
 box(color,x,y,z,w,h,d,ry=0,{top=true,bottom=false,uv=null,shade=1}={}){const s=Math.sin(ry),c=Math.cos(ry),P=(a,b)=>[x+a*c+b*s,z-a*s+b*c],q=[P(-w/2,d/2),P(w/2,d/2),P(w/2,-d/2),P(-w/2,-d/2)];
  for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];this.wall(a[0],a[1],b[0],b[1],y,y+h,uv,color);}if(top)this.flat(q,y+h,color);if(bottom)this.flat([q[3],q[2],q[1],q[0]],y,color).n.splice(-12,12,...Array(4).fill([0,-1,0]).flat());return this;}
 add(geo,color,m){const g=geo.index?geo:geo,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,q=rgb(color),a=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m||new T.Matrix4());for(let i=0;i<P.count;i++){a.fromBufferAttribute(P,i);if(m)a.applyMatrix4(m);this.p.push(a.x,a.y,a.z);a.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();this.n.push(a.x,a.y,a.z);this.u.push(U?U.getX(i):0,U?U.getY(i):0);this.c.push(q[0],q[1],q[2]);}
  if(g.index)for(const k of g.index.array)this.i.push(this.v+k);else for(let i=0;i<P.count;i++)this.i.push(this.v+i);this.v+=P.count;return this;}
 cyl(color,x,y,z,r,h,seg=8,r2=r){return this.add(new T.CylinderGeometry(r2,r,h,seg),color,new T.Matrix4().makeTranslation(x,y+h/2,z));}
 beam(color,a,b,w,h=w){const A=new T.Vector3(...a),B=new T.Vector3(...b),l=A.distanceTo(B),m=new T.Matrix4().lookAt(new T.Vector3(),B.clone().sub(A),new T.Vector3(0,1,0));m.setPosition(A.add(B).multiplyScalar(.5));m.multiply(new T.Matrix4().makeScale(w,h,l));return this.add(CUBE,color,m);}
 geometry(){const g=new T.BufferGeometry(),f=(k,a,s)=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(a),s));f('position',this.p,3);f('normal',this.n,3);f('uv',this.u,2);f('color',this.c,3);g.setIndex(new T.BufferAttribute(this.v>65535?new Uint32Array(this.i):new Uint16Array(this.i),1));g.computeBoundingSphere();this.p=this.n=this.u=this.c=this.i=null;return g;}
}
const CUBE=new T.BoxGeometry(1,1,1);
root.NamsanMesher={Mesher,rgb,tint};
})(globalThis);
