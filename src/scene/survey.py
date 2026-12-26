"""World placement from measured image landmarks and estimated axial depths."""
from dataclasses import dataclass
from math import atan2, hypot

@dataclass(frozen=True)
class Survey:
    eye: float
    focal: float
    pitch: float=0. # tangent of elevation
    def x(self,u,d,v=540):
        return (u-960)*d*hypot(1,self.pitch)/(self.focal-self.pitch*(540-v))
    def z(self,v,d):
        a=(540-v)/self.focal
        return self.eye+d*(a+self.pitch)/(1-a*self.pitch)
    def point(self,u,v,d):
        return self.x(u,d,v),d,self.z(v,d)
    def lens(self,d=30):
        return self.eye,d,self.eye+d*self.pitch,self.focal*36/1920

def interpolate(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

def frame(a,b):
    x,y=b[0]-a[0],b[1]-a[1]
    return hypot(x,y),atan2(y,x)
