"""Exact rational production kernel. No float tolerance in decisions or support.
Only information logarithms and JSON display use binary floating point."""
from fractions import Fraction as F
from collections import defaultdict
from functools import lru_cache
from math import log2
from .config import Config
A=(-1,0,1)

def normalize(xs):
    z=sum(xs)
    if z<=0:raise ValueError('Impossible observation')
    return tuple(x/z for x in xs)
def logfrac(x):return log2(x.numerator)-log2(x.denominator)
def entropy(p):return -sum(float(x)*logfrac(x) for x in p if x)
def nonneg(v):
    if v < -1e-10:raise ArithmeticError('Negative information quantity')
    return max(0.,v)
def mi(j):
    z=sum(j.values()); x=defaultdict(F); y=defaultdict(F)
    if not z:return None
    for (a,b),p in j.items():x[a]+=p;y[b]+=p
    return nonneg(sum(float(p/z)*logfrac(p*z/(x[a]*y[b])) for (a,b),p in j.items() if p))
def marginal(w,v):return tuple(sum(p for p,x in zip(w,v) if x==a) for a in (80,100,120))
class Market:
    def __init__(self,c:Config):
        self.c=c;self.types=(('L',-1),('L',1))+tuple((j,s) for j in range(len(c.qs)) for s in (-1,1))
        states=[(100,-1,0)]; prior=[1-c.event]
        for v in (80,120):
            y=(v-100)//20
            for r,pr in enumerate(c.regime):
                for z in (-1,1) if c.rho else (0,):
                    states.append((v,r,z));prior.append(c.event*(c.high if y==1 else 1-c.high)*pr*((c.common_q if z==y else 1-c.common_q) if c.rho else 1))
        self.states=tuple(states);self.prior=tuple(prior);self.v=tuple(x[0] for x in states)
        self.k=tuple(self.kernel(x) for x in states)
        assert sum(self.prior)==1 and all(sum(row)==1 for row in self.k)
        self.node=lru_cache(maxsize=4096)(self._node)
        self.info=lru_cache(maxsize=4096)(self._info)
        self.gain=lru_cache(maxsize=4096)(self._gain)
        self.initial=self.node(self.prior,0)['a']
    def kernel(self,x):
        v,r,z=x;c=self.c
        if v==100:return (F(1,2),F(1,2))+(F(0),)*(len(self.types)-2)
        y=(v-100)//20
        return ((1-c.mu)/2,)*2+tuple(c.mu*c.mix[r][j]*(c.rho*(s==z)+(1-c.rho)*(c.qs[j] if s==y else 1-c.qs[j])) for j,s in self.types[2:])
    def mean(self,w):return sum(p*v for p,v in zip(w,self.v))
    def risk(self,w):
        m=self.mean(w);return sum(p*(v-m)**2 for p,v in zip(w,self.v))/400
    def _node(self,w,I):
        if len(w)!=len(self.v) or sum(w)!=1 or min(w)<0:raise ValueError('Invalid belief')
        c=self.c
        if c.cap is not None and abs(I)>c.cap:raise ValueError('Inventory outside cap')
        # Joint masses, solve each side as weighted mean of anchor + sorted strictly profitable traders.
        cols=tuple(tuple(p*row[j] for p,row in zip(w,self.k)) for j in range(len(self.types)))
        masses=tuple(sum(col) for col in cols)
        means=tuple(sum(p*v for p,v in zip(col,self.v))/m if m else None for col,m in zip(cols,masses))
        def price(d):
            idx=1 if d==1 else 0;total=masses[idx];num=total*means[idx]
            if total<=0:raise ArithmeticError('Missing liquidity anchor')
            for j in sorted((j for j in range(2,len(masses)) if masses[j]),key=lambda j:d*means[j],reverse=True):
                if d*(means[j]*total-num)<=0:break
                total+=masses[j];num+=masses[j]*means[j]
            return num/total
        b=price(-1) if c.cap is None or I<c.cap else None
        u=price(1) if c.cap is None or I>-c.cap else None
        if b is not None and u is not None and b>u:raise ArithmeticError('Crossed quotes')
        g=(-1 if b is not None else 0,1 if u is not None else 0)+tuple(0 if m is None else 1 if u is not None and m>u else -1 if b is not None and m<b else 0 for m in means[2:])
        lk=tuple(tuple(sum(p for p,x in zip(row,g) if x==a) for a in A) for row in self.k)
        joint=tuple(tuple(p*row[i] for p,row in zip(w,lk)) for i in range(3));pa=tuple(map(sum,joint))
        post=tuple(normalize(j) if p else None for p,j in zip(pa,joint))
        if sum(pa)!=1 or any(q is not None and (post[i] is None or self.mean(post[i])!=q) for i,q in ((0,b),(2,u))):raise ArithmeticError('Quote residual')
        pool=[False,False];hold=[False,False]
        for j in range(2,len(g),2):
            same=bool(masses[j] and masses[j+1] and g[j]==g[j+1]);pool.extend([same and g[j]!=0]*2);hold.extend([same and g[j]==0]*2)
        return dict(m=masses,ev=means,a=g,bid=b,ask=u,likelihood=lk,pa=pa,post=post,mid=self.mean(w),pool=tuple(pool),hold=tuple(hold))
    def sensor_likelihood(self,kind,z):
        if kind not in ('event','sign') or z not in (-1,1):raise ValueError('Invalid sensor')
        q=self.c.sensor_q
        return tuple(F(1,2) if kind=='sign' and v==100 else q if z==((1 if v!=100 else -1) if kind=='event' else (v-100)//20) else 1-q for v in self.v)
    def news(self,w,kind):
        out=[]
        for z in (-1,1):
            joint=tuple(p*l for p,l in zip(w,self.sensor_likelihood(kind,z)));p=sum(joint)
            if p:out.append((z,p,normalize(joint)))
        return out
    def loss(self,w,I):
        n=self.node(w,I);return self.c.lam*sum(p*self.risk(pst) for p,pst in zip(n['pa'],n['post']) if p)+self.c.benefit*sum(n['m'][j] for j in (0,1) if n['a'][j]==0)
    def _gain(self,w,I,kind):return self.loss(w,I)-sum(p*self.loss(z,I) for _,p,z in self.news(w,kind))
    def _info(self,w,I):
        n=self.node(w,I);v_a=defaultdict(F);e_a=defaultdict(F);d_a=defaultdict(F);vs=defaultdict(lambda:defaultdict(F));va=defaultdict(lambda:defaultdict(F));sa=defaultdict(lambda:defaultdict(F))
        for p,v,row in zip(w,self.v,self.k):
            for j,(k,a) in enumerate(zip(row,n['a'])):
                mass=p*k
                if not mass:continue
                v_a[v,a]+=mass;e_a[v!=100,a]+=mass
                if v!=100:d_a[v,a]+=mass
                if j>=2:
                    q,s=self.types[j];vs[q][v,s]+=mass;va[q][v,a]+=mass;sa[q][s,a]+=mass
        def conditional(tab):
            z=sum(n['m'][2:]);return sum(float(sum(g.values())/z)*mi(g) for g in tab.values()) if z else None
        a,b,s=conditional(vs),conditional(va),conditional(sa);iv=mi(v_a);ie=mi(e_a);ide=mi(d_a)
        weighted=float(sum(p for p,v in zip(w,self.v) if v!=100))*(ide or 0)
        if abs(iv-ie-weighted)>1e-10:raise ArithmeticError('MI chain residual')
        return {'I_V_A':iv,'I_E_A':ie,'I_V_A_given_E1':ide,'I_direction_weighted':weighted,'I_S_A_given_I_Q':s,'I_V_S_given_I_Q':a,'I_V_A_given_I_Q':b,'private_value_info_loss':nonneg(a-b) if a is not None else None}
    def pooling_share(self,node):
        mass=sum(m for m,flag in zip(node['m'],node['pool']) if flag)
        den=sum(node['m'][2:])
        return mass/den if den else None
    def choose(self,w,I,t,left,random_tick):
        """Only public belief and inventory. Ex-ante random schedule is public-independent."""
        c=self.c;p=c.policy
        if not left or p=='none':return None
        if p.startswith('fixed_'):return p[6:] if t==c.tick else None
        if p.startswith('random_'):return p[7:] if t==random_tick else None
        if p in ('pool_event','pool_voi','pool_adaptive_voi'):
            share=self.pooling_share(self.node(w,I))
            if not share or share<c.pool_threshold:return None
            if p=='pool_event':return 'event'
            if p=='pool_voi':return 'event' if self.gain(w,I,'event')>c.cost else None
        gain,kind=max((self.gain(w,I,k)-c.cost,k) for k in ('event','sign'))
        return kind if gain>0 else None
