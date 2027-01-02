# 갈림길 둘레의 낮은 집을 채운다: 지도 자료가 있는 폴더에서 python3 tools/ways.py
# build_map.py는 큰길에서 120m 넘게 떨어진 낮은 집을 뺀다. 갈림길에서는 그 집들이 길가의 집이다
import json,math,subprocess,os,sys,collections,random
import numpy as np,shapely
T=os.path.dirname(os.path.abspath(__file__));sys.argv=['x']
src=open(T+'/build_map.py').read();i=src.find('BT=pq.read_table');ns={}
exec(compile(src[:i],'x','exec'),ns);exec(compile(src[i:src.index("kn=np.array")].replace('dist>330','dist>520'),'x','exec'),ns)
J=json.loads(subprocess.check_output(['node','-e',"const C=require('%s/../js/course.js').makeCourse();console.log(JSON.stringify(C.forks.map(W=>({id:W.id,lim:W.half+C.margin+W.walk,path:W.path.map(p=>[p.x,p.z])}))))"%T]))
p=T+'/../js/map.js';s=open(p).read();i=s.index('"bld":')+6;B,e=json.JSONDecoder().raw_decode(s[i:]);x0,z0=-2360,-2760
def rect(x,z,w,d,an):
    a,c=math.sin(an),math.cos(an);u=np.array([a,c])*w/2;v=np.array([c,-a])*d/2;o=np.array([x,z]);return shapely.Polygon([o+u+v,o+u-v,o-u-v,o-u+v])
have=[rect(b[0]+x0,b[1]+z0,b[2],b[3],math.radians(b[4])) for b in B if b[0]+x0>-1500];tree=shapely.STRtree(have);r=random.Random(23);add=[];new=[]
for W in J:
    if W['id']=='forest': continue
    L=shapely.LineString(W['path']);cor=L.buffer(W['lim']+.5);P=np.array(W['path']);reach=95 if W['id']=='huam' else 60
    for x,z,w,d,an,fl,real,ap,dist,_,_,cl in sorted(ns['rows'],key=lambda q:L.distance(shapely.Point(q[0],q[1]))):
        q=L.distance(shapely.Point(x,z))
        if q>reach or w<4 or d<4 or w*d>5000: continue
        R=rect(x,z,w,d,an)
        for k in range(8): # 길에 걸리면 길에서 먼 쪽으로 물린다
            if not cor.intersects(R): break
            n=P[np.argmin(np.hypot(P[:,0]-x,P[:,1]-z))];l=math.hypot(x-n[0],z-n[1]) or 1;x+=(x-n[0])/l*1.2;z+=(z-n[1])/l*1.2;R=rect(x,z,w,d,an)
        if cor.intersects(R) or ns['cor'].intersects(R) or ns['clear'].intersects(R): continue
        if any(have[j].intersection(R).area>.05*min(R.area,have[j].area) for j in tree.query(R)) or any(a.intersects(R) and a.intersection(R).area>.05*min(R.area,a.area) for a in new): continue
        f=int(fl) if fl else max(1,(2 if real<90 else 3 if real<180 else 4 if real<350 else 5 if real<800 else 7)+(1 if r.random()<.22 else -1 if r.random()<.2 else 0))
        k=r.random();new.append(R);add.append([round(x-x0),round(z-z0),round(w),round(d),round(math.degrees(an))%180,f,4 if ap and f>=6 else 2 if f>=8 else 0 if k<.62 else 5 if k<.8 else 1,0])
open(p,'w').write(s[:i]+json.dumps(B+add,separators=(',',':'))+s[i+e:]);print('더한 집',len(add),'모두',len(B)+len(add))
