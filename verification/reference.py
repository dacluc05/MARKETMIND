"""Exact finite-state reference, not production engine. Python 3.10+, stdlib only."""
from dataclasses import dataclass
from fractions import Fraction as F
from math import log2
from collections import defaultdict
from functools import lru_cache

A=(-1,0,1)
V=(80,100,120)

def f(x): return F(str(x))
def norm(xs):
    z=sum(xs)
    if z<=0: raise ValueError('zero-probability observation')
    return tuple(x/z for x in xs)

@dataclass(frozen=True)
class Config:
    event:F=F(1,10)
    mu:F=F(1,5)
    qs:tuple=(F(3,5),)
    # regime probabilities, and P(quality index j | regime, informed)
    regime:tuple=(F(1),)
    mix:tuple=((F(1),),)
    rho:F=F(0)
    common_q:F=F(3,5)
    cap:int|None=None
    benefit:F=F(41)
    def __post_init__(self):
        probs=(self.event,self.mu,self.rho,self.common_q,*self.qs,*self.regime,*(p for row in self.mix for p in row))
        if any(not isinstance(x,F) for x in probs): raise TypeError('use Fraction probabilities')
        if any(not 0<=p<=1 for p in probs) or self.mu>=1 or min(self.qs,default=0)<F(1,2) or self.common_q<F(1,2): raise ValueError('probability domain')
        if len(self.regime)!=len(self.mix) or sum(self.regime)!=1 or any(len(row)!=len(self.qs) or sum(row)!=1 for row in self.mix): raise ValueError('mixture')
        if self.cap is not None and (type(self.cap)!=int or self.cap<1): raise ValueError('cap')
        if self.benefit<=40: raise ValueError('benefit must exceed 40')

class Model:
    def __init__(self,c=Config()):
        self.c=c
        self.types=(('L',-1),('L',1))+tuple((j,s) for j in range(len(c.qs)) for s in (-1,1))
        self.states=[(100,-1,0)]; prior=[1-c.event]
        for v in (80,120):
            y=1 if v==120 else -1
            for r,pr in enumerate(c.regime):
                for z in (-1,1) if c.rho else (0,):
                    self.states.append((v,r,z)); prior.append(c.event/2*pr*(c.common_q if z==y else 1-c.common_q) if c.rho else c.event/2*pr)
        self.prior=tuple(prior)
        self.v=tuple(s[0] for s in self.states)
        self.k=tuple(self.kernel(x) for x in self.states)
        assert all(sum(row)==1 for row in self.k)
    def kernel(self,x):
        v,r,z=x;c=self.c
        if v==100:return (F(1,2),F(1,2))+tuple(F(0) for _ in self.types[2:])
        y=1 if v==120 else -1
        return ((1-c.mu)/2,)*2+tuple(c.mu*c.mix[r][j]*(c.rho*(s==z)+(1-c.rho)*(c.qs[j] if s==y else 1-c.qs[j])) for j,s in self.types[2:])
    def mean(self,w):return sum(p*v for p,v in zip(w,self.v))
    def variance(self,w):
        m=self.mean(w);return sum(p*(v-m)**2 for p,v in zip(w,self.v))
    def masses(self,w):
        m=tuple(sum(p*k[j] for p,k in zip(w,self.k)) for j in range(len(self.types)))
        e=tuple(sum(p*k[j]*v for p,k,v in zip(w,self.k,self.v))/mj if mj else None for j,mj in enumerate(m))
        return m,e
    @staticmethod
    def quote(m,e,d):
        # liquidity side index: buy 1, sell 0. Signed transform solves a buy problem.
        j=1 if d==1 else 0
        anchor=d*e[j]; mass=m[j]; num=mass*anchor
        for k in sorted((k for k in range(2,len(m)) if m[k]),key=lambda k:d*e[k],reverse=True):
            z=d*e[k]
            if z<=num/mass:break
            num+=m[k]*z;mass+=m[k]
        return d*num/mass
    @lru_cache(maxsize=50000)
    def node(self,w,inv=0):
        if sum(w)!=1 or min(w)<0:raise ValueError('belief')
        c=self.c
        if c.cap is not None and abs(inv)>c.cap:raise ValueError('inventory')
        m,e=self.masses(w)
        bid=self.quote(m,e,-1) if c.cap is None or inv<c.cap else None
        ask=self.quote(m,e,1) if c.cap is None or inv>-c.cap else None
        if bid is not None and ask is not None:assert bid<=ask
        # off-support types choose HOLD (not a claimed off-path equilibrium)
        a=( -1 if bid is not None else 0,1 if ask is not None else 0)+tuple(0 if x is None else 1 if ask is not None and x>ask else -1 if bid is not None and x<bid else 0 for x in e[2:])
        likelihood=tuple(tuple(sum(kj for kj,d in zip(k,a) if d==act) for act in A) for k in self.k)
        pa=tuple(sum(p*l[i] for p,l in zip(w,likelihood)) for i in range(3))
        post=tuple(norm(tuple(p*l[i] for p,l in zip(w,likelihood))) if p_a else None for i,p_a in enumerate(pa))
        for d,quote in ((-1,bid),(1,ask)):
            if quote is not None:assert quote==self.mean(post[A.index(d)])
        assert sum(pa)==1
        return {'m':m,'ev':e,'a':a,'bid':bid,'ask':ask,'likelihood':likelihood,'pa':pa,'post':post,'mid':self.mean(w)}
    def observe(self,w,inv,a):
        node=self.node(w,inv);p=node['post'][A.index(a)]
        if p is None:raise ValueError('impossible action')
        return p,inv-a
    def news(self,w,kind,q):
        if kind not in ('sign','event') or not F(1,2)<=q<=1:raise ValueError('news')
        for z in (-1,1):
            lk=tuple((F(1,2) if v==100 else q if z==(1 if v==120 else -1) else 1-q) if kind=='sign' else (q if z==(1 if v!=100 else -1) else 1-q) for v in self.v)
            u=tuple(p*l for p,l in zip(w,lk));p=sum(u)
            if p:yield z,p,norm(u)
    def one_loss(self,w,inv,lam=F(10)):
        n=self.node(w,inv)
        mse=sum(p*self.variance(post) for p,post in zip(n['pa'],n['post']) if p)/400
        unmet=sum(n['m'][j] for j in (0,1) if not n['a'][j])
        return lam*mse+self.c.benefit*unmet
    def gain(self,w,inv,kind,q,lam=F(10)):
        return self.one_loss(w,inv,lam)-sum(p*self.one_loss(wz,inv,lam) for _,p,wz in self.news(w,kind,q))
    def info(self,w,n):
        # Exact joint masses; bits computed by float logarithms only.
        jv=defaultdict(F);js=defaultdict(F);je=defaultdict(F);jd=defaultdict(F);jvs=defaultdict(F);jva=defaultdict(F)
        for p,k,v in zip(w,self.k,self.v):
            for j,(kj,a) in enumerate(zip(k,n['a'])):
                mass=p*kj;jv[v,a]+=mass;je[int(v!=100),a]+=mass
                if j>=2:
                    quality,s=self.types[j];js[quality,s,a]+=mass;jvs[quality,v,s]+=mass;jva[quality,v,a]+=mass
                if v!=100:jd[v,a]+=mass
        # conditional on I and known quality, weighted by P(quality | I)
        info_s=0.;mi=sum(js.values());by=defaultdict(dict)
        for (j,s,a),mass in js.items():by[j][s,a]=mass
        for tab in by.values():
            mass=sum(tab.values())
            if mass:info_s+=float(mass/mi)*mutual(tab)
        def cond(tab):
            if not mi:return None
            groups=defaultdict(dict)
            for (j,x,y),mass in tab.items():groups[j][x,y]=mass
            return sum(float(sum(g.values())/mi)*mutual(g) for g in groups.values() if sum(g.values()))
        vs,va=cond(jvs),cond(jva)
        return {'I_V_A':mutual(jv),'I_E_A':mutual(je),'I_V_A_given_E1':mutual(jd) if sum(jd.values()) else None,'I_S_A_given_I_Q':info_s if mi else None,'I_V_S_given_I_Q':vs,'I_V_A_given_I_Q':va,'private_value_info_loss':vs-va if mi else None}
    def pooling(self,n):
        out=[False,False]
        for j in range(2,len(n['a']),2):
            both=bool(n['m'][j] and n['m'][j+1] and n['a'][j]==n['a'][j+1] and n['a'][j])
            out.extend((both,both))
        return tuple(out)
    def labels(self,n,history):
        # Initial ex-ante action at reference prior, capacity open; public news not removed separately.
        init=self.node(self.prior,0)['a'];trend=(sum(history)>0)-(sum(history)<0)
        out=[]
        for j,a in enumerate(n['a']):
            if j<2 or n['m'][j]==0:out.append(False);continue
            out.append(bool(a and a==trend and init[j]==-a))
        return tuple(out)

def mutual(joint):
    z=sum(joint.values());x=defaultdict(F);y=defaultdict(F)
    if not z:return 0.
    for (i,j),p in joint.items():x[i]+=p;y[j]+=p
    return sum(float(p/z)*log2(float(p*z/(x[i]*y[j]))) for (i,j),p in joint.items() if p)

def brute_quote(model,w,inv=0):
    """Independent exhaustive enumeration for small type counts."""
    from itertools import product
    m,e=model.masses(w);c=model.c
    l=(-1 if c.cap is None or inv<c.cap else 0,1 if c.cap is None or inv>-c.cap else 0)
    out=[]
    for g in product(A,repeat=len(m)-2):
        acts=l+g;quotes=[];valid=True
        for d in (-1,1):
            mass=sum(x for x,a in zip(m,acts) if a==d)
            if l[A.index(d)//2]!=d:
                if mass:valid=False
                quotes.append(None)
            elif not mass:valid=False;quotes.append(None)
            else:quotes.append(sum(x*v for x,v,a in zip(m,e,acts) if x and a==d)/mass)
        if not valid:continue
        b,a=quotes
        if b is not None and a is not None and b>a:continue
        best=tuple(0 if v is None else 1 if a is not None and v>a else -1 if b is not None and v<b else 0 for v in e[2:])
        if best==g:out.append((acts,b,a))
    return out
