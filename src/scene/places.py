"""TOWN 17–38. Local street axes, shoreline shapes and independent props."""
from structures import *
from forts import fort

titles=['天守与大手桥','白壁渡门','水堀望楼','木栅砦口','海上城郭','楼船甲板','海崖西道','岩岸登城','武家大路','内郭庭门','山砦险道','栅关守备','黑瓦天守','城下水渠','石阶登城','御殿前庭','濠上长桥',
        '东市长街','柳岸商街','酒旗街角','山间宿场','海港东市','帆影内湾','港町集市','渔村石岸','城门花街','商船货栈','西市牌楼','山港船坞','土墙小径','田园溪谷','杉林村口','岩洞船坞','山城悬桥','外港栈台','山寺参道','石拱水街','南港朱门','椰林村落']

def market(n):
    surround(n)
    slab(0,25,126,125,Z0,'grass' if n==31 else 'earth',1.06 if n==31 else 1.37)
    distant_blocks()
    district(0,63,8,9)
    if n in (17,18,19,20):
        from streets import overlook,willow_lane,street_corner,mountain_village
        return {17:overlook,18:willow_lane,19:street_corner,20:mountain_village}[n]()
    if n in (25,27):
        from avenues import shops,archway
        return shops() if n==25 else archway()
    if n in (29,31):
        from woodlands import alley,grove
        return alley() if n==29 else grove()
    if n==30:
        from valley import build
        return build()
    if n in (35,37):
        from processions import temple_road,south
        return temple_road() if n==35 else south()
    if n==38:
        from palisade import island
        return island()

def harbor(n):
    surround(n,True)
    if n in (21,22,23,24):
        from ports import east_port,inlet,port_market,fishing_village
        return {21:east_port,22:inlet,23:port_market,24:fishing_village}[n]()
    if n in (26,28):
        from landings import freight,mountain_port
        if n==28:district(0,-15,8,9,Z0,pi,0)
        return freight() if n==26 else mountain_port()
    if n==36:
        from stonebridge import build
        return build()
    if n in (32,34):
        from wharves import cove,marina
        return cove() if n==32 else marina()
    if n==33:
        from strait import headland
        return headland()
    raise ValueError(n)

def generate(n):
    random.seed(4001+n*73)
    z,d,h,lens=(fort(n) if n<17 else harbor(n) if n in [21,22,23,24,26,28,32,33,34,36] else market(n))
    landmark=8 if n<17 or n==33 else 3
    return [['全景',[52,-80,73],[0,28,3],34],
            ['原机位',[0,0,z],[0,d,h],lens],
            ['左侧',[-5.43,-4.216,10.71] if n==31 else [-2.619,2.671,6.286] if n==32 else [-22,-8,16],[0,d,landmark],30],
            ['近览',[3,6,z+3.9],[0,d,landmark],31],
            ['背面',[11,94,34],[0,23,4],31],
            ['俯瞰',[0,23,87],[0,27,0],23]]
