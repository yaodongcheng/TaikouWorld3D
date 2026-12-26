"""TOWN 01–16. Depths, camera height, bridge bearings and ward plans are estimates."""
from structures import *

def fort(n):
    coast=n in (1,2,3,4,5,6,7,13,16)
    surround(n,coast)
    if coast:
        if n not in (6,7,13):
            quay(0,-21,139,48)
            district(0,-18,7,9,Z0,pi,0)
        if n not in (6,7):
            quay(17 if n==4 else -31 if n==5 else 0,91 if n==5 else 82,68 if n==4 else 78 if n==5 else 148,44 if n==5 else 62,2.1)
            district(17 if n==4 else -26 if n==5 else -1,94,7 if n in (4,5) else 9,10,2.1)
            for j in ([] if n==4 else [-1] if n==5 else [-1,1]):
                for y in range(57,102,9):tree(58*j+R(-3,3),y,2.1,R(6,11))
    else:
        slab(0,22,129,126)
        distant_blocks()
        district(0,73,9)
    if n==1:
        from whitegate import build
        return build()
    if n==2:
        from moat import build
        return build()
    if n==3:
        from outpost import build
        return build()
    if n==4:
        from seawall import build
        return build()
    if n==5:
        from harbourgates import build
        return build()
    if n in (6,7):
        from coastroad import build
        return build(n)
    if n in (8,9):
        from courtyards import avenue, moat_bridge
        return avenue() if n==8 else moat_bridge()
    if n in (10,11):
        from frontier import passroad, stockade
        return passroad() if n==10 else stockade()
    if n==12:
        from residence import build
        return build()
    if n==13:
        from canal import build
        return build()
    if n==14:
        from hillside import build
        return build()
    if n==15:
        from audience import build
        return build()
    if n==16:
        from eastgate import build
        return build()
