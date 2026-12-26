"""Poseable street figures. Y points away from the observer, lengths in metres."""
from structures import *
from survey import interpolate

def pedestrian(cam,u,foot,hue,yaw=0.,role='walk',scale=1.,z=Z0,outer=None):
    # Mark the foot, then intersect the visual ray with the street plane.
    d=(cam.eye-z)/(cam.eye-cam.z(3*foot,1))
    x=cam.x(3*u,d,3*foot)
    local(x,d,yaw)
    outer=outer or hue
    hauling=role in ('bale','bundle')
    seated=role in ('rest','crouch','mender')
    def w(p):
        x,y,h=p
        if hauling:y-=.132*max(0.,h-.81)
        if role=='mender':
            if h<=.83:
                x,y,h=x*1.12,y-.412,h*.61
            else:
                h-=.363
                y-=.038+.164*(h-.49)
        elif role=='crouch':
            if h<=.83:
                y-=.064+.245*h
                h*=.557
            else:
                h-=.583
                y-=.013+.381*(h-.223)
        elif seated:
            if h<=.83:
                x,y,h=x*1.13,y-.329,h*.574
            else:
                h-=.354
                y-=.068+.32*(h-.476)
        return x*scale,y*scale,z+h*scale
    def ball(p,rx,ry,rz,c,n=9):
        oval(*w(p),rx*scale,ry*scale,rz*scale,I,rgb(c),n,6)
    def line(a,b,r,c,r2=None,n=7):
        beam(w(a),w(b),r*scale,I,rgb(c),n,(r if r2 is None else r2)*scale)
    plain='d1b895'
    hair='2e2630'
    ink='514049'
    neck='ac876d'
    wrap='834851' if role in ('lady','carry','child','basket','tray') else '52443c'
    # The skirt and torso use separate elliptical sections, with hand-sewn folds.
    def robe(sections,col):
        last=None
        for h,rx,ry,cy in sections:
            ring=[]
            for i in range(22):
                a=i*pi/11
                k=1+.059*cos(a*9+1.77*h)+.028*sin(4*a+2.7*h)
                ring.append(w((rx*cos(a)*k,cy+ry*sin(a)*k,h)))
            if last:loft(last,ring,I,rgb(col))
            last=ring
    short=hauling or role in ('staff','porter','worker','pails','pull','guide','straps')
    hem=.605 if role=='guide' else .152 if role=='tray' else .85 if seated else .428 if short else .113
    step=.198 if role=='guide' else .157 if role in ('lady','worker','pull','porter','staff','pails','walk','guide','tray') else .048
    if hauling:step=.336 if role=='bundle' else .204
    for side in (-1,1):
        ankle=(side*(.032 if role=='guide' else .082),side*step,.084)
        line((side*.088,0,.726),ankle,.092,'75665c' if short else hue,.061)
        if role=='guide':
            line((side*.092,.027,.611),ankle,.122,'644529',.069)
            for i in range(5):
                a=interpolate(ankle,(side*.092,.027,.611),.086+i*.086)
                line(a,(a[0],a[1],a[2]+.021),.074+.005*i,'443029')
        ball((ankle[0],ankle[1]-.057,.057),.065,.144,.047,'644529' if role=='guide' else plain)
        ball((ankle[0],ankle[1]-.057,.026),.073,.151,.024,'513b33')
        line((ankle[0]-.061,ankle[1]-.059,.066),(ankle[0]+.061,ankle[1]-.059,.096),.014,ink)
    if role=='mender':
        for s in [-1,1]:
            line((s*.109,.031,.884),(s*.109,-.016,.811),.159,hue,.118)
        robe([(.841,.229,.271,-.182),(.958,.237,.234,-.173),(1.012,.177,.169,-.045)],hue)
    elif seated:
        for s in (-1,1):
            line((s*.12,.046 if role=='crouch' else .211,.85),(s*.121,-.021,.81),.129,hue,.097)
        robe([(.837,.197,.222,-.116),(.942,.174,.166,.014)],hue)
    else:robe([(hem,.193,.143,-.019),(hem+.031,.198,.146,-.021),(.727,.185,.151,0),(.991,.145,.132,0)],hue)
    if role in ('vendor','bolts'):
        robe([(.496,.231,.165,-.011),(.56,.215,.166,-.016),(.985,.169,.131,.001)],outer)
    robe([(.889,.164,.144,0),(1.18,.166,.131,0),(1.344,.201,.127,0),(1.424,.112,.099,0)],outer)
    robe([(.883,.192,.161,0),(.981,.186,.158,0),(1.052,.178,.157,0)],wrap)
    for s in (-1,1):
        line((s*.093,-.064,1.423),(-s*.064,-.152,1.137),.025,'dbc7a9')
        line((s*.088,-.084,1.39),(-s*.097,-.147,1.066),.019,ink)
    line((-.181,-.046,.972),(.173,-.046,.972),.019,'bd8b6b')
    line((0,0,1.387),(0,0,1.54),.079,neck)
    # The head is fully modelled so the chignon, fringe and jaw read from behind.
    ball((0,-.022,1.566),.111,.115,.149,plain,12)
    ball((0,.024,1.622),.122,.121,.143,hair,13)
    ball((0,.113,1.721),.071,.081,.063,hair)
    for s in (-1,1):
        ball((.104*s,-.019,1.579),.022,.017,.035,neck)
        line((.013*s,-.14,1.606),(.071*s,-.117,1.613),.007,ink,.003)
        ball((.046*s,-.13,1.581),.016,.006,.008,hair)
        line((0,-.091,1.697),(.103*s,-.069,1.632),.036,hair,.019)
        if role in ('lady','child','basket','carry','tray'):
            ball((.092*s,.012,1.632),.056,.114,.119,hair)
    ball((0,-.14,1.554),.013,.016,.024,'bc9678')
    line((-.024,-.13,1.512),(.023,-.13,1.512),.006,'995e56')
    if role in ('bolts','vendor','straps','sweep'):
        for s in [-1,1]:
            line((s*.051,-.126,1.701),(s*.117,-.061,1.585),.031,hair,.026)
            line((s*.117,-.061,1.589),(s*.092,-.026,1.461),.024,hair,.005)
        ball((0,.118,1.685),.084,.107,.09,hair)
    if role=='crouch' and outer!=hue:
        # High ponytail follows the back of the kneeling figure.
        line((0,.097,1.749),(0,.192,1.618),.044,hair,.062)
        line((0,.192,1.619),(.047,.208,1.257),.069,hair,.023)
        ball((.025,.194,.968),.136,.111,.078,'dcb670')
    for side in (-1,1):
        elbow=(side*.244,-.091,1.092)
        hand=(side*.271,-.159,.875-side*step*.35)
        if role in ('lady','child','basket','carry'):
            hand=(side*.061,-.283,1.041)
        if role in ('staff','pails') and side<0:hand=(-.238,-.326,1.336)
        if seated:hand=(side*.133,-.183,.95)
        if role=='mender':
            elbow=(side*.266,-.024,1.124)
            hand=(side*.174,-.373,1.142)
        if role=='pull':hand=(side*.327,-.32,.746)
        if role=='guide' and side>0:
            elbow=(.271,-.053,1.114)
            hand=(.317,-.151,1.313)
        if role=='tray' and side<0:
            elbow=(-.257,-.033,1.563)
            hand=(-.17,-.086,1.881)
        if role=='headload':
            elbow=(side*.291,-.057,1.559)
            hand=(side*.207,-.082,1.858)
        if hauling:
            elbow=(side*.278,-.091,1.152)
            hand=(side*.289,.079 if role=='bale' else -.215,1.435)
        if role=='straps':
            hand=(side*.197,-.17,1.294)
            elbow=(side*.276,-.126,1.052)
        if role=='bolts':
            elbow=(side*.241,-.114,1.017)
            hand=(side*.212,-.286,1.123+.092*side)
        if role=='vendor':
            hand=(side*.148,-.29,1.132+.129*side)
        if role=='sweep':
            hand=(side*.047,-.25,1.01-side*.186)
        if role=='porter':hand=(side*.196,-.252,1.096)
        wrist=interpolate(elbow,hand,.798)
        line((side*.165,0,1.321),elbow,.093,outer,.111,13)
        line(elbow,wrist,.103,outer,.112,13)
        line(wrist,hand,.049,plain,.039)
        ball(hand,.043,.064,.057,plain)
        if not short and not seated and role!='headload' and not (role=='tray' and side<0):
            bottom=interpolate(wrist,elbow,.55)
            line(elbow,(bottom[0],bottom[1],.796),.104,outer,.078,11)
    if role=='mender':
        # Narrow sash and a knot at the back.
        robe([(.967,.198,.167,.011),(1.014,.199,.174,.013)],'e4d6b6')
        ball((0,.188,1.001),.142,.097,.079,'dec9ad')
        linen='f2efdc'
        # Kerchief over the crown, tied back above the nape.
        ball((0,.033,1.689),.149,.166,.144,linen,15)
        for side in [-1,1]:
            line((0,-.091,1.739),(side*.115,-.041,1.637),.038,linen)
            line((side*.115,-.041,1.637),(side*.088,.109,1.514),.041,linen,.054)
            line((side*.079,.107,1.506),(side*.143,.187,1.482),.027,linen,.048)
        ball((0,.136,1.511),.072,.056,.053,'eee7d4')
        # Woven tray attached to the lap with a raised, bound rim.
        x0,y0,z0=w((0,-.369,1.028))
        beam((x0,y0,z0),(x0,y0,z0+.112*scale),.178*scale,C,1.271,20,.241*scale)
        for k in range(4):
            u=z0+scale*(.022+k*.028)
            beam((x0,y0,u),(x0,y0,u+.012*scale),(.203+k*.017)*scale,C,.697,20)
        for k in range(20):
            u=pi*k/10
            beam((x0+.181*scale*cos(u),y0+.181*scale*sin(u),z0),
                 (x0+.246*scale*cos(u),y0+.246*scale*sin(u),z0+.122*scale),.008,C,.711,4)
        for k in range(9):
            u=k*2.4;r=.176*(k/9)**.5*scale
            oval(x0+r*cos(u),y0+r*sin(u),z0+.114*scale,.066,.051,.021,I,rgb('d9c896'),8,4)
    if hauling:
        # Split bamboo binding around a reed mat. The bundle and arms
        # share the carrier's local space, including the forward lean.
        cy=.191 if role=='bale' else -.243
        cz=1.401 if role=='bale' else 1.494
        a,b=(-.324,cy,cz),(.324,cy,cz)
        line(a,b,.154,'689689' if role=='bale' else 'a7a253',n=19)
        for j in range(25):
            t=j*pi*.08
            y,h=cy+.153*cos(t),cz+.153*sin(t)
            line((-.331,y,h),(.331,y,h),.009,'789580' if role=='bale' else 'b9a05e')
        for x in [-.246,.246]:
            line((x-.017,cy,cz),(x+.017,cy,cz),.167,'837141',n=16)
        for s in [-1,1]:
            for i in range(21):
                t=i*.3
                x=.335*s
                line((x,cy+.087*cos(t),cz+.087*sin(t)),(x,cy+.087*cos(t+.31),cz+.087*sin(t+.31)),.012,'796549')
        ball((0,.017,1.675),.133,.158,.105,'c5c1a1')
    if role=='straps':
        # Willow pack with a pair of narrow straps gripped at shoulder height.
        for i in range(9):
            h=.999+i*.076
            box(0,.268*scale,z+scale*h,.558*scale,.273*scale,.071*scale,I,rgb('875742' if i%2 else 'a67554'))
        for s in [-1,1]:
            line((s*.222,.382,.793),(s*.222,.382,1.624),.028,'584236')
            line((s*.205,.387,1.544),(s*.16,-.033,1.433),.021,'553729')
            line((s*.16,-.033,1.433),(s*.197,-.172,1.291),.019,'472f23')
            line((s*.197,-.172,1.291),(s*.152,-.126,.958),.018,'4b3026')
    if role=='vendor':
        ball((0,-.306,1.127),.191,.158,.162,'aa9586')
        for i in range(13):
            u=i*2*pi/13
            line((.166*cos(u),-.306+.14*sin(u),1.155),(.049*cos(u),-.31+.05*sin(u),1.302),.012,'d7bba2')
        line((-.104,-.291,1.343),(.108,-.307,1.322),.034,'a5aa91',.048)
    if role=='bolts':
        for i in range(3):
            a=(-.216,-.269,1.001+i*.059);b=(.23,-.252,1.197+i*.059)
            line(a,b,.085,'875683' if i==1 else 'ae7c9f',.081,16)
            line((a[0]-.006,*a[1:]),(.021,-.262,1.093+i*.059),.063,'84537b')
            for j in [-1,1]:
                u=interpolate(a,b,.5+j*.354)
                line(u,interpolate(a,b,.53+j*.354),.089,'754d74',n=12)
    if role=='sweep':
        line((-.222,-.236,1.616),(.247,-.256,.302),.024,'774d2c')
        for i in range(22):
            t=i*pi/11
            line((.247+.039*cos(t),-.256+.046*sin(t),.387),(.381+.133*cos(t),-.252+.064*sin(t),.024),.015,'886646' if i%2 else 'b18d55',.009)
        line((.238,-.254,.358),(.265,-.254,.301),.069,'4f422e',.073)
    if role=='guide':
        # The spear rests in the raised right hand, with a tied pennant below the blade.
        line((.281,-.139,.37),(.347,-.149,2.478),.014,'503729')
        line((.347,-.149,2.473),(.382,-.149,2.755),.038,'cac5b8',.002)
        line((.351,-.158,2.473),(.382,-.16,2.751),.011,'817976',.003)
        for i in range(5):
            h=2.313+i*.029
            line((.344,-.149,h),(.344,-.149,h+.016),.025,'976944')
        for s in (-1,1):
            line((.344,-.154,2.31),(.344+s*.043,-.148,2.127),.018,'9b503a',.029)
            line((.344+s*.043,-.148,2.127),(.347+s*.029,-.141,1.853),.029,'ab6754',.012)
        ball((0,.058,1.705),.101,.149,.089,'6f4d33')
        line((0,.029,1.621),(0,.029,1.782),.119,'6f4d33',.066,17)
        line((0,.029,1.625),(0,.029,1.646),.169,'886a42',.162,19)
        line((0,.029,1.643),(0,.029,1.667),.171,'ba9a66',.094,19)
        line((0,.029,1.766),(0,.029,1.808),.047,'b09a74',.027)
    if role=='tray':
        # Cushion and shallow reed basket with nested rims.
        line((0,.018,1.737),(0,.018,1.796),.137,'63432e',.151,17)
        line((0,.018,1.791),(0,.018,1.946),.14,'c59956',.211,21)
        for i in range(6):
            h=1.787+i*.031
            line((0,.018,h),(0,.018,h+.011),.151+i*.013,'714825',n=23)
        for i in range(27):
            a=i*2*pi/27
            line((.14*cos(a),.018+.14*sin(a),1.787),(.216*cos(a),.018+.216*sin(a),1.948),.005,'ebbf72')
        for i in range(11):
            a=i*2.4;r=.138*(i/11)**.5
            ball((r*cos(a),.018+r*sin(a),1.948),.064,.048,.033,'d7b072')
    if role=='staff':
        line((-.346,-.383,.034),(-.191,-.289,2.548),.024,'5e4133')
        line((-.327,-.366,.124),(-.174,-.271,2.548),.006,'ac8562')
    if role=='basket':
        ball((0,-.324,1.067),.243,.173,.198,'7e8155')
        for j in range(9):
            line((-.192+j*.048,-.434,1.019),(-.132+j*.033,-.365,1.292),.014,'566744')
    if role in ('porter','pails'):
        if role=='porter':
            box(0,.275,z+.773,.47,.272,.669,C,1.214)
            for v in [.843,1.31]:rim(0,.275,z+v,.481,.294,.019,C,.49)
        else:
            line((-.611,-.404,1.495),(.56,.311,1.508),.031,'6f4a31')
            for s in [-1,1]:
                a,b=.522*s,.313*s
                line((a,b,.714),(a,b,1.091),.17,'754c34',.184,14)
                for t in [.743,1.046]:line((a,b,t),(a,b,t+.031),.186,'3c3234',n=14)
                for k in (-1,1):line((a+k*.165,b,1.077),(a,b,1.501),.011,'5a4437')
    if role=='hat':line((0,0,1.68),(0,0,1.818),.283,'a58963',.052,17)
    world()
    return x,d
