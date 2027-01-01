# 「남산까지 달려」 지도 만들기. 길·건물·숲: Overture Maps(© OpenStreetMap contributors, ODbL), 땅 높이: Terrain Tiles
import sys,os; sys.path.insert(0,'/home/user/w/py'); sys.path.insert(0,'/home/user/w')
import json, math, io, urllib.request, collections, numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from PIL import Image
K=111320; KX=K*math.cos(math.radians(37.53)); S=.55; B=.76; V=.72
P=lambda lo,la:((lo-126.97)*KX*S,(37.53-la)*K*S); INV=lambda x,z:(x/S/KX+126.97,37.53-z/S/K)
# ---- 길
path=json.load(open('path.json')); raw=[(p[0]*S,p[1]*S,p[2],p[4],p[5]) for p in path]
xy=[raw[0]]; [xy.append(p) for p in raw[1:] if math.dist(p[:2],xy[-1][:2])>.5]
line=shapely.LineString([p[:2] for p in xy]); L=line.length; cum=[0]
for a,b in zip(xy,xy[1:]): cum.append(cum[-1]+math.dist(a[:2],b[:2]))
STEP=4; n=int(L//STEP)+1; P0=np.array([line.interpolate(i*STEP).coords[0] for i in range(n)])
def smooth(A,k,fix=True):
    A=A.copy()
    for _ in range(k):
        C=A.copy(); C[1:-1]=(A[:-2]+2*A[1:-1]+A[2:])/4; A=C
    return A
Q=smooth(P0,60)
# 지그재그(양방향 길을 오간 자국)를 편 뒤 다시 고르게 나눔
l2=shapely.LineString(Q).simplify(1.2); Q=np.array([l2.interpolate(i*STEP).coords[0] for i in range(int(l2.length//STEP)+1)]); Q=smooth(Q,26); N=len(Q)
idx=[int(np.searchsorted(cum,min(cum[-1]-1e-6,line.project(shapely.Point(q))))) for q in Q]
tag=[xy[min(i,len(xy)-1)][2:] for i in idx]
TILE={};Z=14
def el(x,z):
    lo,la=INV(x,z); M=2**Z; fx=(lo+180)/360*M; fy=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*M; t=(int(fx),int(fy))
    if t not in TILE:
        f=f'/tmp/tt_{t[0]}_{t[1]}.png'
        if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png',timeout=20).read())
        TILE[t]=np.array(Image.open(f).convert('RGB'),float)
    p=TILE[t][int(fy%1*256),int(fx%1*256)]; return p[0]*256+p[1]+p[2]/256-32768
# ---- 땅: 40m 격자
CELL=40; x0=math.floor((Q[:,0].min()-900)/CELL)*CELL; x1=Q[:,0].max()+900; z0=math.floor((Q[:,1].min()-900)/CELL)*CELL; z1=Q[:,1].max()+700
W=int((x1-x0)//CELL)+1; H=int((z1-z0)//CELL)+1
g=np.array([[max(0,el(x0+i*CELL,z0+j*CELL)) for i in range(W)] for j in range(H)])
def blur(a,k):
    for _ in range(k):
        b=np.pad(a,1,mode='edge'); a=(b[:-2,1:-1]+b[2:,1:-1]+b[1:-1,:-2]+b[1:-1,2:]+4*a)/8
    return a
g=blur(g,3)*V
geo=lambda b:shapely.from_wkb(b)
def proj(q): return shapely.transform(q,lambda a:np.stack([(a[:,0]-126.97)*KX*S,(37.53-a[:,1])*K*S],1))
water=[proj(geo(t['geometry'])) for t in pq.read_table('water.parquet').to_pylist() if t['class']=='river' and geo(t['geometry']).geom_type=='Polygon']
water=shapely.union_all([w.intersection(shapely.box(x0-200,z0-200,x1+200,z1+200)) for w in water])
nod=[proj(geo(t['geometry'])) for t in pq.read_table('land.parquet').to_pylist() if t['class']=='islet' and (t['names'] or {}).get('primary')=='노들섬'][0]; water=water.difference(nod)
woods=[proj(geo(t['geometry'])) for t in pq.read_table('land.parquet').to_pylist() if t['subtype']=='forest' and geo(t['geometry']).geom_type in('Polygon','MultiPolygon')]
LU=pq.read_table('landuse.parquet').to_pylist(); parks=[proj(geo(t['geometry'])) for t in LU if t['subtype'] in('park',) and 'Polygon' in geo(t['geometry']).geom_type]
mil=shapely.union_all([proj(geo(t['geometry'])) for t in LU if t['subtype']=='military' and 'Polygon' in geo(t['geometry']).geom_type]+[shapely.Point(0,0).buffer(.1)])
wood=shapely.union_all([w.buffer(0) for w in woods]); park=shapely.union_all([w.buffer(0) for w in parks])
for q in (water,wood,park): shapely.prepare(q)
kind=[[2 if water.contains(p:=shapely.Point(x0+i*CELL,z0+j*CELL)) else 1 if wood.contains(p) else 3 if park.contains(p) else 0 for i in range(W)] for j in range(H)]
# ---- 길 높이
h=np.array([el(*q) for q in Q])*V; h0=h.copy(); wat=np.array([water.buffer(20).contains(shapely.Point(q)) for q in Q]); tun=np.array([t[1] for t in tag])
bridge=np.zeros(N,bool); ids=np.where(wat)[0]; a,b=ids.min()-14,ids.max()+14; bridge[a:b]=True
def flat(m,lift=0):
    i=0
    while i<N:
        if m[i]:
            j=i
            while j<N and m[j]: j+=1
            h[max(0,i-1):j]=np.linspace(h[max(0,i-3)],h[min(N-1,j+2)],j-max(0,i-1)); i=j
        else: i+=1
# 이어지는 짧은 틈은 한 굴로 본다
ti=np.where(tun)[0]; runs=[]
for i in ti:
    if runs and i-runs[-1][1]<8: runs[-1][1]=i
    else: runs.append([i,i])
print('tunnel runs',[(r[0]*STEP,r[1]*STEP) for r in runs])

# 첫째와 셋째만 굴로 그린다(둘째는 낮은 지붕길이라 열린 길로 편다)
runs=[runs[0],runs[2]]; runs=[(int(r[0])+4,int(r[1])) for r in runs]
h=smooth(h,420)
for i,j in runs: h[i-6:j+7]=np.linspace(h[i-7],h[j+7],j-i+13)
lo=max(h[a-6],h[b+6]); deck=15.5; h[a-4:b+5]=deck
# 다리 양쪽은 완만하게 잇는다
for i in range(70):
    w=1-i/70; w=w*w*(3-2*w); h[a-5-i]=h[a-5-i]*(1-w)+deck*w; h[b+5+i]=h[b+5+i]*(1-w)+deck*w
h=smooth(h,60)
# 오르막은 12%까지만: 양쪽에서 번갈아 눌러 펴고 다시 다듬는다. 다리와 굴은 그대로 둔다
fix_=np.zeros(N,bool); fix_[a-4:b+5]=True
for _ in range(60):
    up=h.copy(); dn=h.copy(); m_=.115*STEP
    for i in range(1,N): up[i]=min(up[i],up[i-1]+m_); 
    for i in range(N-2,-1,-1): up[i]=min(up[i],up[i+1]+m_)
    for i in range(1,N): dn[i]=max(dn[i],dn[i-1]-m_)
    for i in range(N-2,-1,-1): dn[i]=max(dn[i],dn[i+1]-m_)
    n_=(up+dn)/2; n_=smooth(n_,6); n_[fix_]=h[fix_]; h=n_
def dat(lo,la): p=P(lo,la); return int(((Q-p)**2).sum(1).argmin())*STEP
marks={k:dat(*v) for k,v in {'용산역':(126.9648,37.5299),'삼각지역':(126.9733,37.5347),'숙대입구역':(126.9720,37.5445),'서울역':(126.9717,37.5556),'숭례문':(126.9753,37.5600),'백범광장':(126.9788,37.5560),'남산도서관':(126.9812,37.5527),'타워':(126.9882,37.5512),'노들섬':(126.9587,37.5175),'상도역':(126.9479,37.5028),'숭실대입구역':(126.9536,37.4963)}.items()}
Z=[(0,'은천로',7.5),(340,'양녕로',8),(runs[0][0]*STEP,'양녕로 터널',8),(runs[0][1]*STEP,'상도동',8),(runs[1][0]*STEP,'상도터널',8.4),(runs[1][1]*STEP,'한강대교',9.5),(2796,'용산',10.5),(marks['삼각지역']-120,'삼각지',10.5),(marks['숙대입구역']-150,'남영동',10.5),(marks['서울역']-230,'서울역',10.5),(marks['숭례문']-90,'숭례문',9),(5470,'소월로',7.4),(6044,'남산 오르막',6.6)]
def zone(d): return [q for q in Z if q[0]<=d][-1]
half=smooth(np.array([[zone(i*STEP)[2]] for i in range(N)]),60)[:,0]
ql=shapely.LineString(Q); TX=np.gradient(Q[:,0]); TZ=np.gradient(Q[:,1]); m=np.hypot(TX,TZ); TX/=m; TZ/=m
def loc(x,z):
    i=int(((Q-(x,z))**2).sum(1).argmin()); return i,-(x-Q[i,0])*TZ[i]+(z-Q[i,1])*TX[i],math.dist(Q[i],(x,z))

# ---- 만나는 길: 자리, 쪽, 각도, 반폭
WID={'trunk':9,'primary':9,'secondary':7.5,'tertiary':6,'residential':3.6,'unclassified':3.6}
cross=[]; side=[]
for t in pq.read_table('roads2.parquet').to_pylist():
    if t['subtype']!='road' or t['class'] not in WID or t['class'].endswith('link'): continue
    fl=[v for x in (t['road_flags'] or []) for v in x['values']]
    if 'is_tunnel' in fl or 'is_bridge' in fl or 'is_link' in fl: continue
    q=proj(geo(t['geometry']))
    if q.distance(ql)>260: continue
    side.append((q,WID[t['class']]))
    for e,f in ((0,1),(-1,-2)):
        c=np.array(q.coords)
        if len(c)<2: continue
        if ql.distance(shapely.Point(c[e]))>9: continue
        o=q.interpolate(34 if e==0 else max(0,q.length-34)).coords[0]; i,off,dd=loc(*o)
        if dd<22: continue
        j,_,_=loc(*c[e]); v=np.array(o)-Q[j]; cross.append((j*STEP,1 if off>0 else -1,math.atan2(v[0],v[1]),WID[t['class']]))
cross.sort(); keep=[]
for c in cross:
    if c[0]<30 or c[0]>N*STEP-60 or any(runs[k][0]*STEP-30<c[0]<runs[k][1]*STEP+30 for k in (0,1)) or a*STEP-20<c[0]<b*STEP+20: continue
    near=[k for k in keep if k[1]==c[1] and abs(k[0]-c[0])<26]
    if near:
        if c[3]>near[-1][3]: keep.remove(near[-1]); keep.append(c)
        continue
    keep.append(c)
cross=sorted(keep); stubs=[]
for d,sd,an,w in cross:
    i=d//STEP; p=Q[i]; stubs.append(shapely.LineString([p,(p[0]+math.sin(an)*95,p[1]+math.cos(an)*95)]).buffer(w+1.6,cap_style='flat'))
stub=shapely.union_all(stubs)
# ---- 길 옆 땅: 길과 보도
cor=shapely.union_all([shapely.LineString(Q[max(0,i-1):i+13]).buffer(float(half[i:i+12].max())+4.6) for i in range(0,N-1,12)]); shapely.prepare(cor)
LAND=[('숭례문',(126.97530,37.56000),24),('서울역 옛 역사',(126.97175,37.55600),30),('남산타워',(126.98820,37.55124),16)]
lm=[]
for nme,c,r in LAND:
    p=P(*c); i,off,dd=loc(*p)
    # 길에 걸리는 명소는 같은 쪽으로 비켜 세운다
    need=half[i]+6+r
    for _ in range(40):
        if dd>=need-.5: break
        sg=1 if off>0 else -1; p=(p[0]-TZ[i]*sg*3,p[1]+TX[i]*sg*3); i,off,dd=loc(*p)
    lm.append((nme,p[0],p[1],r,i*STEP,off))
clear=shapely.union_all([shapely.Point(x,z).buffer(r+4) for _,x,z,r,_,_ in lm])
# ---- 건물
BT=pq.read_table('bld.parquet').to_pylist(); rows=[]; rnd=np.random.default_rng(7); known=[]
for t in BT:
    q=proj(geo(t['geometry'])); q=max(q.geoms,key=lambda e:e.area) if q.geom_type=='MultiPolygon' else q
    dist=q.distance(ql)
    if dist>330: continue
    c=q.centroid
    if mil.contains(c): continue
    i,off,dd=loc(c.x,c.y)
    r=q.minimum_rotated_rectangle
    if r.geom_type!='Polygon': continue
    A=q.area; k=math.sqrt(max(.35,A/r.area)); e=np.array(r.exterior.coords)[:4]; u=e[1]-e[0]; v=e[2]-e[1]; w_,d_=np.hypot(*u),np.hypot(*v)
    f=B/S*k; real=A/S/S; n_=(t['names'] or {}).get('primary') or ''; fl=t['num_floors'] or (t['height'] and round(t['height']/3.4)); ap=t['class']=='apartments' or '아파트' in n_ or '자이' in n_ or '푸르지오' in n_ or '래미안' in n_ or '힐스테이트' in n_
    rows.append([c.x,c.y,w_*f,d_*f,math.atan2(u[0],u[1]),fl,real,ap,dist,i,off,t['class']])

    if fl: known.append((c.x,c.y,fl,real))
kn=np.array(known,float); out=[]
def guess(x,z,real,i,dist):
    # 높이 자료가 없으면 가까운 아는 건물과 터 크기로 어림한다
    w=np.exp(-((kn[:,0]-x)**2+(kn[:,1]-z)**2)/120**2)*np.exp(-np.abs(np.log(kn[:,3]/real))*1.4); s_=w.sum()
    bs=2 if real<90 else 3 if real<180 else 4 if real<350 else 6 if real<800 else 9 if real<1800 else 12
    g_=(w*kn[:,2]).sum()/s_ if s_>.02 else bs; t_=min(.6,s_*.5); return max(1,round(bs*(1-t_)+g_*t_+rnd.integers(-1,2)*.6))
for r in rows:
    x,z,w_,d_,an,fl,real,ap,dist,i,off,cl=r
    if fl is None: fl=(14+int(rnd.integers(-2,4)) if ap and real>250 else guess(x,z,real,i,dist))
    pr=(fl>=8)*40+(r[5] is not None)*20-dist*.5+min(30,real/60); out.append((pr,x,z,w_,d_,an,int(fl),real,ap,dist,i,off))
out.sort(key=lambda q:-q[0]); placed=[]; tree=None; cell=collections.defaultdict(list); res=[]
def rect(x,z,w_,d_,an): 
    s_,c_=math.sin(an),math.cos(an); u=np.array([s_,c_])*w_/2; v=np.array([c_,-s_])*d_/2; o=np.array([x,z]); return shapely.Polygon([o+u+v,o+u-v,o-u-v,o-u+v])
for _,x,z,w_,d_,an,fl,real,ap,dist,i,off in out:
    if w_<4 or d_<4 or w_*d_>9000: continue
    if fl<=4 and dist>120 and not(5400<i*STEP): continue # 앞집에 가려 보이지 않는 낮은 집
    # 길가 건물은 길 방향에 맞추고 보도 뒤로 물린다
    R_=rect(x,z,w_,d_,an)
    if dist<16:
        for k in range(14):
            if not cor.intersects(R_): break
            sg=1 if off>0 else -1; x-=TZ[i]*sg*1.5; z+=TX[i]*sg*1.5; R_=rect(x,z,w_,d_,an)
    if cor.intersects(R_) or stub.intersects(R_) or clear.intersects(R_) or water.intersects(R_): continue
    ks={(int(px//60),int(pz//60)) for px in (R_.bounds[0],(R_.bounds[0]+R_.bounds[2])/2,R_.bounds[2]) for pz in (R_.bounds[1],(R_.bounds[1]+R_.bounds[3])/2,R_.bounds[3])}
    if any(q.intersects(R_) and q.intersection(R_).area>.06*min(q.area,R_.area) for c in ks for q in cell[c]): continue
    for c in ks: cell[c].append(R_)
    # 모양: 0 벽돌 빌라 1 상가 2 사무실 3 유리 4 아파트 5 낡은 콘크리트
    st=4 if ap and fl>=6 else 3 if fl>=16 and rnd.random()<.6 else 2 if fl>=8 else (1 if rnd.random()<.62 else 5) if dist<22 or fl>=5 else 0 if rnd.random()<.72 else 5
    res.append([round(x-x0),round(z-z0),round(w_),round(d_),round(math.degrees(an))%180,fl,st,1 if dist<26 else 0])
if __name__=='__main__':
    print('len',N*STEP,'marks',marks,'cross',len(cross),'bld',len(rows),'->',len(res),'front',sum(r[7] for r in res),'lm',[(q[0],q[4],round(q[5])) for q in lm])
    print('ground diff',[round(float(h[i]-h0[i])) for i in range(0,N,25)]); print([round(float(v)) for v in h[::25]], 'slope max',round(float(np.abs(np.diff(h)).max()/STEP),3)); print(collections.Counter(r[6] for r in res),collections.Counter(min(r[5],30)//5*5 for r in res))
    rt=[[round(float(Q[i,0]),1),round(float(Q[i,1]),1),round(float(half[i]),2),round(float(h[i]),2)] for i in range(0,N,2)]
    D={'cell':CELL,'x0':x0,'z0':z0,'w':W,'h':H,'ground':[round(float(v)) for v in g.ravel()],'kind':''.join(str(k) for r in kind for k in r),'route':rt,'zones':[[int(q[0]),q[1]] for q in Z],'bridge':[int(a*STEP),int(b*STEP)],'tunnels':[[r[0]*STEP,r[1]*STEP] for r in runs],'cross':[[c[0],c[1],round(c[2],2),c[3]] for c in cross],'bld':res,'marks':marks,'lm':[[q[0],round(q[1],1),round(q[2],1),q[4],round(q[5],1)] for q in lm]}
    js='/* 지도 자료. 길·건물·숲: © OpenStreetMap contributors, Overture Maps Foundation (ODbL). 땅 높이: Terrain Tiles (Mapzen, USGS SRTM). tools/namsan-map.py가 만든다 */\n(function(r){r.NamsanMap='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object")module.exports=r.NamsanMap;})(globalThis);\n'
    open('map.js','w').write(js); import gzip; print('bytes',len(js),'gz',len(gzip.compress(js.encode())))
