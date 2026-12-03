from dataclasses import dataclass, fields, asdict
from fractions import Fraction as F
import json,hashlib,math
from . import MODEL,VERSION
POLICIES=('none','fixed_event','fixed_sign','random_event','random_sign','pool_event','adaptive','pool_voi','pool_adaptive_voi')
MAX_SESSION_TURNS=1000
def frac(x):
    if isinstance(x,bool) or not isinstance(x,(str,int,float,F)):raise ValueError('Expected decimal probability or monetary parameter')
    try:r=F(str(x))
    except (ValueError,ZeroDivisionError,OverflowError):raise ValueError('Invalid rational number')
    if r.denominator>10**8 or abs(r)>10**6:raise ValueError('Numeric precision/range limit: denominator <= 1e8, magnitude <= 1e6')
    return r

def integer(v,lo,hi,name):
    if type(v)!=int or not lo<=v<=hi:raise ValueError(f'{name}: integer {lo}..{hi}')
    return v
@dataclass(frozen=True)
class Config:
    T:int=40
    event:F=F(1,10)
    high:F=F(1,2)
    mu:F=F(1,5)
    qs:tuple=(F(3,5),)
    regime:tuple=(F(1),)
    mix:tuple=((F(1),),)
    rho:F=F(0)
    common_q:F=F(3,5)
    cap:int|None=None
    benefit:F=F(41)
    sensor_q:F=F(4,5)
    cost:F=F(1,100)
    lam:F=F(10)
    budget:int=1
    tick:int=1
    policy:str='none'
    activation:F=F(1)
    pool_threshold:F=F(0)
    def __post_init__(self):
        integer(self.T,1,MAX_SESSION_TURNS,'T');integer(self.budget,0,min(12,self.T),'budget');integer(self.tick,1,self.T,'tick')
        if self.cap is not None:integer(self.cap,1,120,'cap')
        if self.policy not in POLICIES:raise ValueError('Unknown policy')
        for name in ('event','high','mu','rho','common_q','benefit','sensor_q','cost','lam','activation','pool_threshold'):
            object.__setattr__(self,name,frac(getattr(self,name)))
        for name in ('qs','regime'):
            a=getattr(self,name)
            if not isinstance(a,(tuple,list)) or not 1<=len(a)<=3:raise ValueError(name+' length 1..3')
            object.__setattr__(self,name,tuple(map(frac,a)))
        if not isinstance(self.mix,(tuple,list)):raise ValueError('mix matrix')
        object.__setattr__(self,'mix',tuple(tuple(map(frac,r)) for r in self.mix))
        if not all(0<=p<=1 for p in (self.event,self.high,self.mu,self.rho,self.activation,self.pool_threshold,*self.qs,*self.regime,*(p for r in self.mix for p in r),self.sensor_q,self.common_q)):raise ValueError('Probability outside [0,1]')
        if self.mu>=1 or min(*self.qs,self.common_q,self.sensor_q)<F(1,2):raise ValueError('mu < 1, qualities and sensors >= .5')
        if len(self.mix)!=len(self.regime) or sum(self.regime)!=1 or any(len(r)!=len(self.qs) or sum(r)!=1 for r in self.mix):raise ValueError('regime and mix simplex')
        if not 40<self.benefit<=1000 or not 0<=self.cost<=1000 or not 0<=self.lam<=1000:raise ValueError('benefit in (40,1000], cost and lam in [0,1000]')
    @classmethod
    def parse(cls,d):
        if not isinstance(d,dict):raise ValueError('config object required')
        unknown=set(d)-{x.name for x in fields(cls)}
        if unknown:raise ValueError('Unknown fields: '+', '.join(sorted(unknown)))
        try:return cls(**d)
        except (TypeError,AttributeError) as e:raise ValueError('Invalid config structure') from e
    def data(self):
        def conv(x):return str(x) if isinstance(x,F) else [conv(y) for y in x] if isinstance(x,tuple) else x
        return {k:conv(v) for k,v in asdict(self).items()}
    def id(self):return hashlib.sha256(json.dumps(self.data(),sort_keys=True).encode()).hexdigest()[:24]

def code_hash():
    from pathlib import Path
    h=hashlib.sha256()
    for p in sorted(Path(__file__).parent / name for name in ('__init__.py','config.py','model.py','engine.py','experiment.py','design.py','research_metrics.py','analytics.py')):
        h.update(p.name.encode()+b'\0'+p.read_bytes())
    return h.hexdigest()
