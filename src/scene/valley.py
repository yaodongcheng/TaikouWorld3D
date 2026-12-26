"""Rice valley, staggered thatched farmsteads and a ridge-top enceinte."""
from structures import *
from survey import Survey
from coastroad import rock

cam=Survey(3.972,1494.,-.046)

def ridge(y,peaks,col):
    # Triangulated saddle folds fall away on both sides of the ridge line.
    chain=[]
    for (u,v),(s,t) in zip(peaks,peaks[1:]):
        count=round((s-u)/57)
        for i in range(count):
            k=i/count
            chain.append(cam.point(u+(s-u)*k,v+(t-v)*k+R(-6,6),y+R(-3.6,3.6)))
    for sign in [-1,1]:
        row=chain
        for level in range(1,6):
            adj=[(x+R(-2.21,2.21),a+sign*level*3.78,z*(1-level*.215)+R(-.79,.69)) for x,a,z in chain]
            for i in range(len(adj)-1):
                poly([row[i],row[i+1],adj[i+1],adj[i]],'leaves',tuple(t*R(.82,1.19) for t in col))
            row=adj

def farm(x,y,z,w,h):
    local(x,y)
    box(0,0,z,w,5.58,h,L,.916)
    box(0,-2.83,z,w,.108,.53,C,.93)
    for j in range(8):
        xx=w*(j/7-.5)
        box(xx,-2.87,z,.104,.164,h,C,.57)
        if j in (1,4,6):
            box(xx-w/14,-2.88,z+.14,w/7-.081,.105,h-.38,C,.63)
            for k in range(5):box(xx-(k+.64)*w/35,-2.961,z+.14,.025,.032,h-.38,C,1.19)
    for t in [z+.58,z+h-.357,z+h-.111]:
        rim(0,0,t,w+.17,5.83,.09,C,.541)
    roof(0,0,z+h,w+1.47,7.13,2.047,False,0,True,'earth',.831)
    beam((-w*.37,0,z+h+2.07),(w*.37,0,z+h+2.07),.16,C,.81,8)
    for j in range(45):
        u=(j/44-.5)*(w+1.24)
        beam((u,-3.57,z+h+.02),(u*.61,-.102,z+h+1.959),.051,'earth',R(.47,.94),4)
    world()

def build():
    world()
    slab(0,23,108,96,1.323,'grass',1.196)
    ridge(108.,[(-2450,423),(-311,327),(319,142),(721,243),(1281,96),(1360,71),(1494,115),(1600,105),(2231,234),(3360,432)],(.72,.96,1.31))
    ridge(85.,[(-1671,366),(-340,284),(333,277),(688,198),(1108,293),(1956,436),(3256,432)],(.517,.862,.987))
    # Gradual slope to the rampart with an open path between the orchards.
    for j in range(26):
        x=-26+j*2
        def node(x,y):
            return x,y,1.33+max(0.,min(1.,(x+5)*.065,(14-x)*.127))*max(0.,y-27)*.177
        poly([node(x,22),node(x+2,22),node(x+2,48),node(x,48)],'grass',1.48)
    rampart(20.93,55.22,32.18,13.34,1.274,8.239,1.85)
    wall((4.801,48.71),(36.99,48.71),8.26,1.69,False)
    home(19.53,54.69,8.291,6.26,5.49,.012,1)
    for j in range(5):
        box(5.51+j*6.38,48.331,8.252,.161,.18,1.76,C,.72)
    for j in range(88):
        x=R(-25,25);y=R(33.4,45.389)
        z=1.33+max(0.,min(1.,(x+5)*.065,(14-x)*.127))*max(0.,y-27)*.177
        tree(x,y,z,R(1.98,3.462))
    for j in range(26):
        x=R(-14,-4.271)
        tree(x,R(25,34),1.331,R(1.41,3.395))
    for x,y,z,w,h in [(-14.7,26.04,1.32,5.46,1.856),(-17.557,36.59,1.32,5.33,2.112),(-11.372,37.461,1.32,5.58,2.163),
                      (14.32,28.64,1.322,7.26,2.23),(9.344,31.94,1.326,4.37,1.96)]:
        farm(x,y,z,w,h)
    for i in range(49):
        x=2.741+i*.329
        box(x,25.12,1.311,.082,.112,.681,C,.648)
    for z in [1.52,1.788]:
        beam((2.74,25.12,z),(18.48,25.12,z),.053,C,1.173)
    tree(-5.23,27.17,1.316,4.682)
    for k in range(97):
        x=R(-16.01,14.4)
        if -.619<x<3.162:continue
        oval(x,R(20.6,23.5),1.485,.562,.521,R(.247,.763),'leaves',R(.79,1.61),8,5,.34)
    # Two paths separated by a stone edged field. Shoots are rendered as curved blades.
    def bank(x):return 8.672-.408*x+.206*sin(x*.78)
    def path(x):return 17.74+.357*x
    for i in range(56):
        x=i*.5-14.
        poly([(x,-8,1.369),(x+.5,-8,1.369),(x+.5,bank(x+.5),1.369),(x,bank(x),1.369)],'earth',1.12)
        poly([(x,path(x),1.36),(x+.5,path(x+.5),1.36),(x+.5,path(x+.5)+1.74,1.36),(x,path(x)+1.74,1.36)],'earth',1.354)
        rock(x,bank(x),1.362,R(.243,.463),R(.26,.365),.936)
        for j in range(9):
            y=bank(x)+R(-.701,.581)
            oval(x+R(-.249,.251),y,1.349,.171,.175,R(.117,.416),'rice',R(.92,1.93),7,2)
    for j in range(3111):
        x=R(-9.621,12.842)
        y=R(bank(x)+.18,min(path(x),21.596))
        if y<bank(x)+.14:continue
        h=R(.342,.879)*(.861+.19*sin(x*1.57+y*.71))*min(1.,.044+max(0.,(path(x)-y)*.282))
        oval(x,y,1.316,.421,.389,h,'rice',R(.83,1.679),8,3)
    return cam.lens(36)
