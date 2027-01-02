import sys; sys.path.insert(0,'/home/user/w/py')
import json,math,numpy as np
K=111320; KX=K*math.cos(math.radians(37.53)); PR=lambda lo,la:((lo-126.97)*KX,(37.53-la)*K)
T=json.load(open('legs2.json'));pts=[]
for t in T:
    for p in t[2]:
        if not pts or tuple(p)!=tuple(pts[-1]):pts.append(tuple(p))
xy=np.array([PR(*p) for p in pts]);cum=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(xy,axis=0).T))])
at=lambda s:np.array([np.interp(s,cum,xy[:,0]),np.interp(s,cum,xy[:,1])])
def head(s,d): a=at(s);b=at(s+d); v=(b-a)*np.sign(d); return round(math.degrees(math.atan2(v[0],-v[1])))
if __name__=='__main__':
    c=0
    for t in T: print(t[0],t[1],round(c),round(t[3]),end=' | '); c+=t[3]
    print()
    for s in range(0,int(cum[-1]),200): print(f'{s/1000:.1f}:{head(s,150)}',end=' ')
