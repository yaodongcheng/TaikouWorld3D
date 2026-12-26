"""Timber coastal vessels, built around a keel with overlapping strakes and gunwales."""
from structures import *

def vessel(x,y,length=8,width=2.,height=.981,angle=0.,rig=0,cabin=False,canvas=False,sail_width=1.):
    local(x,y,angle)
    def h(t):return height*(1.+.514*t*t+.108*t)
    def pos(t,s,f=1.,inset=0):
        return (length*.5*t,width*.5*s*(1.-.813*abs(t)**2.6)*(.739+.261*f)-s*inset,h(t)*f-.03)
    def rope(a,b,r=.017,col='645645'):
        beam(a,b,r,I,rgb(col),5)
    for k in range(22):
        a=k/11-1;b=(k+1)/11-1
        for s in [-1,1]:
            for j in range(6):
                u=j*.216-.314
                ring=[pos(a,s,u),pos(b,s,u),pos(b,s,u+.23),pos(a,s,u+.23)]
                poly(ring,C,[.418,.497,.72,.863,1.049,.77][j])
                if j in (1,4,5):beam(ring[2],ring[3],.023,C,.474,5)
            beam(pos(a,s),pos(b,s),.051,C,1.371,6)
            beam(pos(a,s,.937,.034),pos(b,s,.937,.034),.048,C,.489,5)
            if k%3==1:beam(pos(a,s,.22,.046),pos(a,s,1,.046),.051,C,.734)
        z=.621 if cabin else .325
        q=[pos(a,-1,z),pos(b,-1,z),pos(b,1,z),pos(a,1,z)]
        poly(q,C,R(.82,1.109))
        rope(q[0],q[3],.011)
        if not cabin and k%4==1:
            beam(pos(a,1,.731),pos(a,-1,.731),.102,C,1.096)
    for t in [-1,1]:
        poly([pos(t,-1),pos(t,1),pos(t,1,-.33),pos(t,-1,-.33)],C,.893)
        beam(pos(t,1),pos(t,-1),.059,C,1.14)
        rope(pos(t,0,.54),pos(t*1.027,0,1.246 if rig else 1.057),.061)
    if cabin:
        cx=-length*.269
        floor=h(-.54)*.61
        box(cx,0,floor,length*.237,width*.745,1.152,C,.783)
        for v in [-1,1]:
            box(cx,width*v*.372,floor+.542,length*.206,.056,.445,I,rgb('322c2e'))
            for q in range(9):
                box(cx+length*(q-4)*.024,width*v*.396,floor+.531,.063,.051,.489,C,1.021)
        roof(cx,0,floor+1.151,length*.289,width*.958,.458,False,0,False,S,.76)
        for s in [-1,1]:
            for i in range(13):
                t=i/8-.656
                a,b=pos(t,s),pos(t+.125,s)
                beam(a,(a[0],a[1],a[2]+.408),.033,C,.84)
                for k in [.23,.408]:beam((a[0],a[1],a[2]+k),(b[0],b[1],b[2]+k),.026,C,.891)
    if rig:
        box(0,0,height*.291,.138,.138,rig-height*.291,C,.673)
        beam((-length*.319,0,rig*(.467 if canvas else .659)),(length*.319,0,rig*(.467 if canvas else .659)),.058,C,.783,6)
        for s in [-1,1]:
            rope((0,0,rig),pos(s*.966,0),.017)
            rope((0,0,rig*.863),pos(s*.61,-1),.011)
        if canvas:
            for i in range(12):
                def sail(u,t):
                    return u*length*sail_width*(.288+.04*sin(t*pi)),.33*sin(t*pi)+.057*cos(u*26),rig*(.176+.291*t)
                poly([sail(-1,i/12),sail(1,i/12),sail(1,(i+1)/12),sail(-1,(i+1)/12)],I,rgb('b7af9f',1.031+.049*sin(i*.374)))
                for k in range(-3,4):rope(sail(k/3,i/12),sail(k/3,(i+1)/12),.012,'b8a784')
    world()
