# 「공항까지 달려」 지도 만들기. 길·건물·땅: Overture Maps(© OpenStreetMap contributors, ODbL), 땅 높이: Terrain Tiles
# 실제 길 68km에서 이름난 열 조각을 골라 줄이고, 방향을 그대로 둔 채 이어 붙인다. 조각마다 줄인 배율이 다르다
import sys,os; sys.path.insert(0,'/home/user/w/py'); os.chdir('/home/user/air')
import json,math,urllib.request,collections,gzip,numpy as np,pyarrow.parquet as pq,shapely
from shapely import STRtree
from PIL import Image
K=111320; KX=K*math.cos(math.radians(37.53)); B=.76; V=.72; STEP=4
PR=lambda lo,la:((lo-126.97)*KX,(37.53-la)*K); INV=lambda x,z:(x/KX+126.97,37.53-z/K)
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/seoul-tourism-student-apps/namsan-run/js/airmap.js'
RT=json.load(open('route.json')); xy=[PR(e[2],e[3]) for e in RT]; cum=[0]
for a,b in zip(xy,xy[1:]): cum.append(cum[-1]+math.dist(a,b))
xy=np.array(xy); cum=np.array(cum); real=lambda s:np.stack([np.interp(s,cum,xy[:,0]),np.interp(s,cum,xy[:,1])],-1)
# ---- 조각: 실제 길의 처음과 끝(m), 배율
EX=[(0,2700,.50),(3900,5430,.45),(6690,7950,.65),(7950,10330,.50),(10330,13010,.60),(13900,21100,.50),(21100,22350,.50),(26120,27050,.50),(28100,30350,.45),(40300,43900,.55),(44900,49400,.533),(65100,68217,.515)]
# ---- 구간: 조각 번호, 그 조각 안의 실제 길 자리, 이름, 반폭, 모습
ZN=[(0,0,'은천로',7.5,'town'),(0,895,'봉천로',9,'town'),(0,1600,'보라매로',8,'park'),(1,3900,'여의대방로',9.5,'town'),(1,5180,'여의교',10.5,'bridge'),(2,6690,'여의대로',14,'boulevard'),(3,7990,'여의서로',7.6,'garden'),(4,10330,'노들길',8.6,'river'),(5,13900,'올림픽대로',12,'express'),(6,21100,'방화대로',10,'ramp'),(7,26120,'김포공항',9.5,'airport'),(8,28100,'공항고속도로',12,'highway'),(10,44900,'영종대교',12,'sea'),(11,65100,'인천공항',10.5,'terminal')]
# 굴과 다리는 실제 길의 자리로 적는다
TUN=[(1,4650,4960,'여의대방 지하차도'),(6,21800,22230,'개화 지하차도'),(7,26600,27040,'개화동로 지하차도'),(9,40935,41669,'공항고속도로 터널')]
BRG=[(1,5215,5420),(4,10420,10620),(5,14780,15300),(10,45050,49350)]
ARC={7:118} # 이 조각 앞에는 반지름 몇 m의 오른쪽 굽이를 넣어 돌아 나온다(김포공항 앞)
def smooth(A,k):
    A=A.copy()
    for _ in range(k): C=A.copy(); C[1:-1]=(A[:-2]+2*A[1:-1]+A[2:])/4; A=C
    return A
pts=[];own=[];rs=[];org=[];p=np.array([0.,0.])
for k,(a,b,s) in enumerate(EX):
    S_=np.arange(a,b,2/s); q=real(S_); q0=q[0].copy()
    if k in ARC:
        e=pts[-1]; v=e[-1]-e[-8]; h0=math.atan2(v[0],-v[1]); v=q[8]-q[0]; h1=math.atan2(v[0],-v[1]); da=(h1-h0)%(2*math.pi); r_=ARC[k]; n=int(r_*da/2); A_=[]
        for i in range(n): hh=h0+da*(i+.5)/n; p=p+np.array([math.sin(hh),-math.cos(hh)])*(r_*da/n); A_.append(p)
        pts.append(np.array(A_)); own+=[k-1]*(n//2)+[k]*(n-n//2); rs+=[EX[k-1][1]]*(n//2)+[a]*(n-n//2)
    org.append((p.copy(),q0,s)); pts.append(p+(q-q0)*s); own+= [k]*len(S_); rs+=list(S_); p=pts[-1][-1]+(q[-1]-q[-2])*s
P0=np.concatenate(pts); own=np.array(own); rs=np.array(rs)
# 이은 자리가 꺾이지 않게 다듬고 4m로 다시 나눈다
def even(Q,step): 
    l=shapely.LineString(Q); return np.array([l.interpolate(i*step).coords[0] for i in range(int(l.length//step)+1)])
Q=even(P0[::2],STEP); Q=smooth(Q,70); Q=even(np.array(shapely.LineString(Q).simplify(1.0).coords),STEP); Q=smooth(Q,60); Q=even(Q,STEP); N=len(Q)
T0=STRtree([shapely.Point(a) for a in P0]); ix=[]
last=0
for q in Q: # 길을 따라 앞으로만 나아가며 짝을 찾는다
    j0=max(0,last-10); w=P0[j0:last+160]; j=j0+int(((w-q)**2).sum(1).argmin()); last=max(last,j); ix.append(j)
ix=np.array(ix); ow=own[ix]; rl=rs[ix]
d_of=lambda k,s:int(np.abs(np.where(ow==k,rl,1e9)-s).argmin())*STEP
inv=lambda x,z,k:INV(*(org[k][1]+(np.array([x,z])-org[k][0])/org[k][2]))
TILE={};Z=14
def el(lo,la):
    M=2**Z; fx=(lo+180)/360*M; fy=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*M; t=(int(fx),int(fy))
    if t not in TILE:
        f=f'/tmp/tt_{t[0]}_{t[1]}.png'
        if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png',timeout=20).read())
        TILE[t]=np.array(Image.open(f).convert('RGB'),float)
    p=TILE[t][int(fy%1*256),int(fx%1*256)]; return p[0]*256+p[1]+p[2]/256-32768
geo=shapely.from_wkb
def proj(q): return shapely.transform(q,lambda a:np.stack([(a[:,0]-126.97)*KX,(37.53-a[:,1])*K],1))
def load(f,ok): 
    o=[]
    for t in pq.read_table(f).to_pylist():
        if not ok(t): continue
        g=geo(t['geometry'])
        if 'Polygon' in g.geom_type: o.append(shapely.make_valid(proj(g)))
    return o
water=load('water.parquet',lambda t:t['class'] in('river','ocean','strait','water','lake','reservoir','canal','tidal_channel','basin'))
water=[w for w in water if w.area>2500]; land=load('land.parquet',lambda t:t['class'] in('island','islet','land'))
wood=load('land.parquet',lambda t:t['subtype']=='forest'); LU=pq.read_table('lu.parquet').to_pylist()
park=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if (t['subtype'] in('park','recreation','pedestrian','golf') or t['class'] in('park','garden','grass','cemetery')) and 'Polygon' in geo(t['geometry']).geom_type]
farm=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if t['subtype']=='agriculture' and 'Polygon' in geo(t['geometry']).geom_type]
aero=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if (t['subtype']=='transportation' or t['class'] in('aerodrome','runway','apron')) and 'Polygon' in geo(t['geometry']).geom_type]
TR={k:(STRtree(v),v) for k,v in dict(water=water,wood=wood,park=park,farm=farm,aero=aero,land=land).items()}
def hit(k,x,z):
    t,v=TR[k]; p=shapely.Point(x,z); return any(v[i].contains(p) for i in t.query(p))
def kind_real(x,z):
    if hit('water',x,z): return 2
    return 1 if hit('wood',x,z) else 3 if hit('park',x,z) else 5 if hit('aero',x,z) else 4 if hit('farm',x,z) else 0
# ---- 땅: 40m 격자, 길에서 950m 안만
CELL=40; x0=math.floor((Q[:,0].min()-1000)/CELL)*CELL; x1=Q[:,0].max()+1000; z0=math.floor((Q[:,1].min()-1000)/CELL)*CELL; z1=Q[:,1].max()+1000
W=int((x1-x0)//CELL)+1; H=int((z1-z0)//CELL)+1; g=np.zeros((H,W)); kind=np.full((H,W),9,int); near=np.zeros((H,W),int)
QT=STRtree([shapely.Point(a) for a in Q[::3]])
for j in range(H):
    for i in range(W):
        x,z=x0+i*CELL,z0+j*CELL; n=int(QT.nearest(shapely.Point(x,z)))*3; n=min(n,N-1)
        if math.dist(Q[n],(x,z))>950: near[j,i]=-1; continue
        k=ow[n]; near[j,i]=k; lo,la=inv(x,z,k); g[j,i]=max(0,el(lo,la)); kind[j,i]=kind_real(*PR(lo,la))
ok=near>=0
def blur(a,k):
    for _ in range(k): b=np.pad(a,1,mode='edge'); a=(b[:-2,1:-1]+b[2:,1:-1]+b[1:-1,:-2]+b[1:-1,2:]+4*a)/8
    return a
g=blur(g,3)*V
# ---- 길 높이: 땅을 따라가되 아주 완만하게, 다리와 굴은 따로
h=np.array([el(*inv(q[0],q[1],ow[i])) for i,q in enumerate(Q)])*V; h=np.maximum(h,3.2); h=smooth(h,500)
tun=[(d_of(k,a),d_of(k,b),n) for k,a,b,n in TUN]; tun[0]=(1532,)+tun[0][1:]; # 내려가는 옹벽이 너무 길지 않게 굴을 앞으로 늘인다
 brg=[(d_of(k,a),d_of(k,b)) for k,a,b in BRG]
ease=lambda t:t*t*(3-2*t)
def press(a,b,f,ramp): # a~b를 f로 누르고 양쪽 ramp(m)에 걸쳐 잇는다
    for i in range(N):
        d=i*STEP; t=1 if a<=d<=b else max(0,1-(a-d)/ramp) if d<a else max(0,1-(d-b)/ramp); h[i]=h[i]*(1-ease(t))+f*ease(t)
for a,b,n in tun:
    base=h[a//STEP:b//STEP+1].mean(); press(a+6,b-6,base-6.4,110)
for a,b in brg[:3]: press(a,b,max(8.5,h[a//STEP],h[b//STEP]),90)
# 영종대교: 가운데가 높은 바다 위 다리
a,b=brg[3]
for i in range(N):
    d=i*STEP
    if a-420<d<b+420: t=min(1,(d-(a-420))/760,((b+420)-d)/760); h[i]=max(h[i],4+30*ease(max(0,t)))
h=smooth(h,40)
m_=.085*STEP
for _ in range(40):
    up=h.copy(); dn=h.copy()
    for i in range(1,N): up[i]=min(up[i],up[i-1]+m_); dn[i]=max(dn[i],dn[i-1]-m_)
    for i in range(N-2,-1,-1): up[i]=min(up[i],up[i+1]+m_); dn[i]=max(dn[i],dn[i+1]-m_)
    h=smooth((up+dn)/2,4)
zn=sorted((d_of(k,s) if s>EX[k][0] else max(0,int(np.where(ow==k)[0][0])-(30 if k==7 else 0))*STEP,n,w,t) for k,s,n,w,t in ZN)
zone=lambda d:[q for q in zn if q[0]<=d][-1]
half=smooth(np.array([zone(i*STEP)[2] for i in range(N)],float),80)
TX=np.gradient(Q[:,0]); TZ=np.gradient(Q[:,1]); m=np.hypot(TX,TZ); TX/=m; TZ/=m; ql=shapely.LineString(Q)
QF=STRtree([shapely.Point(a) for a in Q])
def loc(x,z): i=int(QF.nearest(shapely.Point(x,z))); return i,-(x-Q[i,0])*TZ[i]+(z-Q[i,1])*TX[i],math.dist(Q[i],(x,z))
an=np.unwrap(np.arctan2(TX,TZ)); R_=STEP*6/np.maximum(1e-6,np.abs(an[6:]-an[:-6]))
# ---- 만나는 길
WID={'trunk':9,'primary':9,'secondary':7.5,'tertiary':6,'residential':3.6,'unclassified':3.6}; TOWN={'town','park','boulevard','garden'}
rd=[t for t in pq.read_table('roads.parquet').to_pylist() if t['subtype']=='road' and t['class'] in WID and t['subclass']!='link' and 'LineString'==geo(t['geometry']).geom_type and not any(v in('is_tunnel','is_bridge','is_link') for x in(t['road_flags'] or []) for v in x['values'])]
rg=[proj(geo(t['geometry'])) for t in rd]; RTREE=STRtree(rg); cross=[]
for k,(a,b,s) in enumerate(EX):
    o,q0,_=org[k]; rline=shapely.LineString(real(np.arange(a,b,8)))
    for i in RTREE.query(rline.buffer(40)):
        c=np.array(rg[i].coords); wd=WID[rd[i]['class']]
        for e in (0,-1):
            if rline.distance(shapely.Point(c[e]))>14: continue
            f=rg[i].interpolate(min(70,rg[i].length) if e==0 else max(0,rg[i].length-70)).coords[0]
            if rline.distance(shapely.Point(f))<36: continue
            P1=o+(np.array(c[e])-q0)*s; n,_,_=loc(*P1)
            if ow[n]!=k or zone(n*STEP)[3] not in TOWN: continue
            v=np.array(f)-np.array(c[e]); sd=1 if -v[0]*TZ[n]+v[1]*TX[n]>0 else -1; cross.append((n*STEP,sd,math.atan2(v[0],v[1]),wd))
cross.sort(); keep=[]
L=(N-1)*STEP
for c in cross:
    if c[0]<60 or c[0]>L-80 or any(a-40<c[0]<b+40 for a,b,_ in tun) or any(a-20<c[0]<b+20 for a,b in brg): continue
    # 길과 너무 나란하면 뺀다
    i=c[0]//STEP; al=abs(math.sin(c[2])*TX[i]+math.cos(c[2])*TZ[i])
    if al>.8: continue
    nr=[k for k in keep if k[1]==c[1] and abs(k[0]-c[0])<30]
    if nr:
        if c[3]>nr[-1][3]: keep.remove(nr[-1]); keep.append(c)
        continue
    keep.append(c)
cross=sorted(keep)
stub=shapely.union_all([shapely.LineString([Q[c[0]//STEP],(Q[c[0]//STEP][0]+math.sin(c[2])*95,Q[c[0]//STEP][1]+math.cos(c[2])*95)]).buffer(c[3]+1.6,cap_style='flat') for c in cross])
WK={'town':5,'park':5,'boulevard':7,'garden':5,'airport':4,'bridge':3}
cor=shapely.union_all([shapely.LineString(Q[max(0,i-1):i+13]).buffer(float(half[i:i+12].max())+(WK.get(zone(i*STEP)[3],0) or 9)+0) for i in range(0,N-1,12)])
APART={'river','express','ramp','highway','sea','terminal'}
cor=shapely.union_all([cor]+[shapely.LineString(np.stack([Q[i:i+13,0]+TZ[i:i+13]*(2*half[i]+4),Q[i:i+13,1]-TX[i:i+13]*(2*half[i]+4)],1)).buffer(float(half[i])+4) for i in range(0,N-13,12) if zone(i*STEP)[3] in APART])
# ---- 길 위를 가로지르는 이름난 다리
over=[]; nm=lambda t:(t['names'] or {}).get('primary') or ''
for t in pq.read_table('roads.parquet').to_pylist():
    n_=nm(t)
    if not n_.endswith('대교') and n_ not in('양화대교','성산대교','월드컵대교','가양대교','방화대교'): continue
    q=proj(geo(t['geometry']))
    for k in(4,5):
        a_,b_,s=EX[k]; l=shapely.LineString(real(np.arange(a_,b_,10))); x_=l.intersection(q)
        if x_.is_empty: continue
        c=np.array(x_.representative_point().coords[0]); P1=org[k][0]+(c-org[k][1])*s; i,_,dd=loc(*P1); e=np.array(q.coords); v=e[-1]-e[0]; over.append((i*STEP,n_,math.atan2(v[0],v[1])%math.pi))
over=sorted({n:o for o in sorted(over) for n in [o[1]]}.values())
# ---- 명소: 실제 자리(경도, 위도), 반지름. 길에 걸리면 같은 쪽으로 비켜 세운다
LAND=[('국회의사당',3,(126.91400,37.53190),46),('여의도공원',2,(126.92240,37.52630),30),('김포공항',7,None,64),('인천공항',11,None,110)]
lm=[]
for nme,k,c,r in LAND:
    if c is None: # 길에 맞추어 세우는 곳: 김포는 굽이 바깥, 인천은 도착선 옆
        i=(int(np.where(ow==k)[0][0])+2 if k==7 else N-62); o_=-(half[i]+84) if k==7 else half[i]+86; lm.append((nme,float(Q[i,0]-TZ[i]*o_),float(Q[i,1]+TX[i]*o_),r,i*STEP,o_)); continue
    o,q0,s=org[k]; p=o+(np.array(PR(*c))-q0)*s; i,off,dd=loc(*p); need=half[i]+9+r*.62
    sg=1 if off>0 else -1
    if dd<need: p=np.array([p[0]-TZ[i]*sg*(need-dd),p[1]+TX[i]*sg*(need-dd)]); i,off,dd=loc(*p)
    lm.append((nme,float(p[0]),float(p[1]),r,i*STEP,off))
clear=shapely.union_all([shapely.Point(x,z).buffer(r) for _,x,z,r,_,_ in lm])
# ---- 건물
rnd=np.random.default_rng(7); rows=[]; known=[]; seen=set()
GW=[w for w in water]
for f in('b1','b2','b3','b4'):
    for t in pq.read_table(f+'.parquet').to_pylist():
        if t['id'] in seen: continue
        seen.add(t['id']); q=geo(t['geometry']); q=max(q.geoms,key=lambda e:e.area) if q.geom_type=='MultiPolygon' else q
        if q.geom_type!='Polygon': continue
        c0=np.array(PR(q.centroid.x,q.centroid.y)); q=None if False else proj(q)
        for k,(o,q0,s) in enumerate(org):
            p=o+(c0-q0)*s
            if not(Q[:,0].min()-340<p[0]<Q[:,0].max()+340): continue
            i,off,dd=loc(*p)
            if ow[i]!=k or dd>330: continue
            # 조각의 끝 너머에 있는 것은 이웃 조각의 자리다
            v=p-Q[i]; 
            if abs(v[0]*TX[i]+v[1]*TZ[i])>30: continue
            r=q.minimum_rotated_rectangle
            if r.geom_type!='Polygon': break
            A=q.area; kk=math.sqrt(max(.35,A/r.area)); e=np.array(r.exterior.coords)[:4]; u=e[1]-e[0]; w=e[2]-e[1]; f_=B*kk; n_=(t['names'] or {}).get('primary') or ''; fl=t['num_floors'] or (t['height'] and round(t['height']/3.4)); ap=t['class']=='apartments' or any(a in n_ for a in('아파트','자이','푸르지오','래미안','힐스테이트'))
            rows.append([p[0],p[1],np.hypot(*u)*f_,np.hypot(*w)*f_,math.atan2(u[0],u[1]),fl,A,ap,max(0,dd-math.sqrt(A)*.38),i,off,k])
            if fl: known.append((c0[0],c0[1],fl,A))
            rows[-1]+=[c0[0],c0[1]]; break
kn=np.array(known,float); KT=STRtree([shapely.Point(a[0],a[1]) for a in known])
def guess(x,z,A):
    bs=2 if A<90 else 3 if A<180 else 4 if A<350 else 5 if A<800 else 7 if A<1800 else 9
    c=KT.query(shapely.Point(x,z).buffer(420))
    if not len(c): return max(1,round(bs+rnd.integers(-1,2)*.6))
    n=kn[c]; w=np.exp(-((n[:,0]-x)**2+(n[:,1]-z)**2)/200**2)*np.exp(-np.abs(np.log(n[:,3]/A))*1.9); s_=w.sum(); g_=(w*n[:,2]).sum()/max(s_,1e-6); t_=min(.5,s_*.4); return max(1,round(bs*(1-t_)+g_*t_+rnd.integers(-1,2)*.6))
out=[]
for r in rows:
    x,z,w,d,a_,fl,A,ap,dist,i,off,k,rx,rz=r
    if fl is None: fl=14+int(rnd.integers(-2,4)) if ap and A>250 else guess(rx,rz,A)
    out.append(((fl>=8)*40+(r[5] is not None)*20-dist*.5+min(30,A/60),x,z,w,d,a_,int(min(fl,64)),A,ap,dist,i,off))
out.sort(key=lambda q:-q[0]); cell=collections.defaultdict(list); res=[]
def rect(x,z,w_,d_,an): 
    s_,c_=math.sin(an),math.cos(an); u=np.array([s_,c_])*w_/2; v=np.array([c_,-s_])*d_/2; o=np.array([x,z]); return shapely.Polygon([o+u+v,o+u-v,o-u-v,o-u+v])
wetg=lambda x,z:kind[min(H-1,max(0,round((z-z0)/CELL))),min(W-1,max(0,round((x-x0)/CELL)))]==2
for _,x,z,w,d,a_,fl,A,ap,dist,i,off in out:
    if w<4 or d<4 or w*d>9000: continue
    zt=zone(i*STEP)[3]
    if fl<=4 and dist>120 and zt in TOWN: continue
    R=rect(x,z,w,d,a_)
    if dist<16:
        for _k in range(16):
            if not cor.intersects(R): break
            sg=1 if off>0 else -1; x-=TZ[i]*sg*1.5; z+=TX[i]*sg*1.5; R=rect(x,z,w,d,a_)
    if cor.intersects(R) or stub.intersects(R) or clear.intersects(R) or wetg(x,z): continue
    ks={(int(px//60),int(pz//60)) for px in(R.bounds[0],(R.bounds[0]+R.bounds[2])/2,R.bounds[2]) for pz in(R.bounds[1],(R.bounds[1]+R.bounds[3])/2,R.bounds[3])}
    if any(q.intersects(R) and q.intersection(R).area>.06*min(q.area,R.area) for c in ks for q in cell[c]): continue
    for c in ks: cell[c].append(R)
    st=4 if ap and fl>=6 else 3 if fl>=(13 if zt in('boulevard','garden') else 16) and rnd.random()<(.75 if zt in('boulevard','garden') else .6) else 2 if fl>=8 else(1 if rnd.random()<.62 else 5) if dist<22 or fl>=5 else 0 if rnd.random()<.72 else 5
    res.append([round(x-x0),round(z-z0),round(w),round(d),round(math.degrees(a_))%180,fl,st,1 if dist<30 and zt in TOWN else 0,i*STEP])
res.sort(key=lambda r:r[8])
AB=''.join(chr(c) for c in range(35,127) if chr(c)!='\\'); enc=lambda a:''.join(AB[int(min(len(AB)-1,max(0,round(float(v)))))] for v in a.ravel())
def rle(s):
    o='';i=0
    while i<len(s):
        j=i
        while j<len(s) and s[j]==s[i]: j+=1
        
        n=j-i
        while n>0: m=min(n,8000); o+=s[i]+(chr(0x3131+m-1) if m>2 else s[i]*(m-1)); n-=m
        i=j
    return o
if __name__=='__main__':
    print('길이',L,'가장 좁은 굽이',round(float(R_.min())),'자리',int(R_.argmin())*STEP); print('구간',[(q[0],q[1],q[3]) for q in zn]); print('위로 지나는 다리',over); print('굴',tun,'다리',brg,'명소',[(q[0],q[4],round(q[5])) for q in lm]); print('건물',len(rows),len(res),'갈래',collections.Counter(r[6] for r in res),'옆길',len(cross),'격자',W,H,int(ok.sum()))
    print('오르막',round(float(np.abs(np.diff(h)).max()/STEP),3),'높이',[round(float(v)) for v in h[::100]])
    print('건물 많은 곳',sorted(collections.Counter(r[8]//500*500 for r in res).items()))
    rt=[[round(float(Q[i,0]),1),round(float(Q[i,1]),1),round(float(half[i]),2),round(float(h[i]),2)] for i in range(0,N,2)]
    D={'cell':CELL,'x0':x0,'z0':z0,'w':W,'h':H,'ground':rle(enc(g)),'kind':rle(''.join(str(k) for k in kind.ravel())),'route':rt,'zones':[[q[0],q[1],q[3]] for q in zn],'bridges':[list(q) for q in brg],'tunnels':[list(q) for q in tun],'cross':[[c[0],c[1],round(c[2],2),c[3]] for c in cross],'bld':res,'over':[[o[0],o[1],round(o[2],2)] for o in over],'lm':[[q[0],round(q[1],1),round(q[2],1),q[4],round(q[5],1)] for q in lm]}
    js='/* 공항까지 달려 지도 자료. 길·건물·땅: © OpenStreetMap contributors, Overture Maps Foundation (ODbL). 땅 높이: Terrain Tiles (Mapzen, USGS SRTM). tools/build_airport.py가 만든다 */\n(function(r){r.NamsanAirMap='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object")module.exports=r.NamsanAirMap;})(globalThis);\n'
    open(OUT,'w').write(js); print('bytes',len(js),'gz',len(gzip.compress(js.encode())))
    # 확인 그림
    from PIL import ImageDraw
    sc=.16; im=Image.new('RGB',(int((x1-x0)*sc),int((z1-z0)*sc)),'#fff'); dr=ImageDraw.Draw(im); CO={0:'#e6e0d4',1:'#a9c48f',2:'#a7cde4',3:'#c9deb0',4:'#e4e3b4',5:'#c9c9cf',9:'#ffffff'}
    for j in range(H):
        for i in range(W): dr.rectangle([i*CELL*sc-3,j*CELL*sc-3,i*CELL*sc+3,j*CELL*sc+3],fill=CO[int(kind[j,i])])
    for r in res: dr.rectangle([r[0]*sc-1.5,r[1]*sc-1.5,r[0]*sc+1.5,r[1]*sc+1.5],fill='#8a6f5c' if r[5]<12 else '#3c5f8f')
    q=(Q-[x0,z0])*sc; dr.line([tuple(a) for a in q],fill='#d22',width=4)
    for a in zn: dr.text(tuple(q[a[0]//STEP]+8),str(a[0]),fill='#000')
    im.save('/home/user/out/airmap.png'); print(im.size)
