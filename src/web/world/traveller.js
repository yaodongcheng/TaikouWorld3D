// Articulated map miniature. Local +X is the direction of travel, +Z is up.
// A terrain-relative marker pass keeps the traveller readable under tree cover.
import {characterWardrobe as travelWardrobe} from '@shared/character-render'
function travellerModel(gl,cast){
  const program=createProgram(gl,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 cloth;
    uniform mat4 vp;
    uniform vec3 anchor;
    uniform vec2 facing;
    uniform float unit;
    out vec3 dye,body;
    void main(){
      vec2 xy=mat2(facing,vec2(-facing.y,facing.x))*position.xy;
      body=vec3(xy.x,-xy.y,position.z);
      dye=cloth;
      gl_Position=vp*vec4(anchor+unit*body,1.);
    }`,`
    uniform vec3 light;
    uniform float visibility;
    in vec3 dye,body;
    out vec4 color;
    void main(){
      vec3 n=normalize(cross(dFdx(body),dFdy(body)));
      vec3 k=vec3(.49,.51,.55)+.085*n.z+
        vec3(.68,.57,.39)*visibility*max(dot(n,light),0.);
      color=vec4(dye*k,1.);
    }`)
  const loc=k=>gl.getUniformLocation(program,k)
  const vao=gl.createVertexArray(),buffer=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)
  }
  const wood=0x552b20,coat=0xaa4824,mane=0x301e1b,hoof=0x211e20
  const robe=0x9b3525,red=0x821c18,trousers=0x253044,boot=0x221f28
  const gold=0xffbf48,linen=0xf8e5bb,straw=0xe4a648,skin=0xe6a06b
  const data=new Float32Array(60000)
  let cursor=0
  function tri(a,b,c,color){
    for(const p of [a,b,c]){
      data[cursor++]=p[0];data[cursor++]=p[1];data[cursor++]=p[2]
      data[cursor++]=(color>>16)/255;data[cursor++]=((color>>8)&255)/255;data[cursor++]=(color&255)/255
    }
  }
  function quad(a,b,c,d,color){tri(a,b,c,color);tri(c,d,a,color)}
  function circle(x,y,z,w,d,n=10){
    const out=[]
    for(let i=0;i<n;i++){
      const a=Math.PI*2*i/n
      out.push([x+w*Math.cos(a),y+d*Math.sin(a),z])
    }
    return out
  }
  function band(a,b,color){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      quad(a[i],a[j],b[j],b[i],color)
    }
  }
  function ball(x,y,z,w,d,h,c,n=8){
    const a=circle(x,y,z-h*.54,w*.85,d*.85,n),b=circle(x,y,z+h*.45,w,d,n)
    band(a,b,c)
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      tri([x,y,z-h],a[i],a[j],c);tri([x,y,z+h],b[i],b[j],c)
    }
  }
  function rod(a,b,r,s,color){
    const [dx,dy,dz]=b.map((v,i)=>v-a[i]),len=Math.hypot(dx,dy,dz)||1
    const d=Math.hypot(dx,dz)||1
    const side=d===1&&dx===0&&dz===0?[1,0,0]:[dz/d,0,-dx/d]
    const up=[dy*side[2]/len,(dz*side[0]-dx*side[2])/len,-dy*side[0]/len]
    function cap(p,t){
      return Array.from({length:6},(_,i)=>{
        const u=Math.cos(i*Math.PI/3)*t,v=Math.sin(i*Math.PI/3)*t
        return p.map((x,k)=>x+u*side[k]+v*up[k])
      })
    }
    const base=cap(a,r),end=cap(b,s)
    band(base,end,color)
    for(let i=1;i<5;i++){
      tri(base[0],base[i],base[i+1],color);tri(end[0],end[i],end[i+1],color)
    }
  }
  function horse(t,move){
    const z=1.19+move*.045*Math.sin(2*t)
    // Barrel, haunches, brisket, withers and an arching neck.
    ball(0,0,z,.75,.326,.345,coat,12)
    for(const s of [-1,1])ball(s*.484,0,z,.374,.342,.38,coat,10)
    const nod=.052*Math.cos(t*2)*move
    rod([.46,0,z+.02],[.83,0,z+.70+nod],.33,.18,coat)
    rod([.26,0,z+.26],[.72,0,z+.81+nod],.16,.105,mane)
    ball(.89,0,z+.72+nod,.22,.17,.23,coat)
    rod([.94,0,z+.71+nod],[1.23,0,z+.48+nod],.18,.115,coat)
    ball(1.23,0,z+.47+nod,.132,.128,.12,mane)
    rod([-.72,0,z+.15],[-.98,.12*Math.sin(t),z-.24],.105,.14,mane)
    rod([-.98,.12*Math.sin(t),z-.24],[-1.06,.19*Math.sin(t),z-.85],.14,.035,mane)
    ball(-.05,0,z+.24,.43,.39,.145,red)
    ball(-.05,0,z+.34,.32,.32,.105,wood)
    for(const s of [-1,1]){
      const eye=[1.008,s*.162,z+.79+nod]
      rod([.82,s*.095,z+.81+nod],[.81,s*.15,z+1.015+nod],.065,.012,mane)
      ball(...eye,.036,.021,.035,hoof,6)
      rod([.88,s*.17,z+.9+nod],[1.16,s*.128,z+.43+nod],.023,.02,red)
      rod([1.16,s*.128,z+.43+nod],[.33,s*.19,z+.53],.018,.015,wood)
      rod([-.4,s*.33,z+.25],[.25,s*.33,z+.25],.055,.055,gold)
      for(const f of [-1,1]){
        // Diagonal pairs and flexing knees for the two-beat trot.
        const phase=t+(s*f<0?Math.PI:0)
        const swing=move*Math.sin(phase),lift=move*Math.max(0,Math.cos(phase))
        const foot=[f*.54+.34*swing,s*.22,.094+.24*lift]
        const knee=[f*.51+.16*swing+f*(.09+.13*lift),s*.205,.54+.14*lift]
        rod([f*.51,s*.19,z-.03],knee,.164,.078,coat)
        rod(knee,foot,.074,.053,mane)
        ball(foot[0]+.025,foot[1],foot[2],.109,.079,.092,hoof,6)
      }
    }
    return z+.48
  }
  function warrior(t,mounted,move,hip){
    const stride=move*Math.sin(t),lean=mounted?.12:.02
    const head=hip+.78,shoulder=hip+.53
    for(const s of [-1,1]){
      const lift=move*Math.max(0,s*Math.cos(t))
      const knee=mounted?[.24,s*.37,hip-.32]:[.06+s*stride*.189+lift*.17,s*.114,.466+.098*lift]
      const foot=mounted?[.04,s*.39,hip-.68]:[s*stride*.31,s*.12,.079+.146*lift]
      rod([0,s*.115,hip],knee,.167,.112,trousers)
      rod(knee,foot,.102,.068,boot)
      ball(foot[0]+.05,foot[1],foot[2],.157,.084,.073,boot,6)
      rod([foot[0],foot[1],foot[2]+.06],[foot[0],foot[1],foot[2]+.115],.08,.082,linen)
      const elbow=mounted?[.19,s*.31,hip+.27]:[.018-stride*s*.26,s*.30,hip+.30]
      const wrist=mounted?[.34,s*.19,hip+.13]:[.124-stride*s*.28,s*.31,hip+.034+Math.abs(stride)*.07]
      rod([lean,s*.199,shoulder],elbow,.142,.116,robe)
      rod(elbow,wrist,.10,.06,trousers)
      ball(...wrist,.071,.069,.083,skin,6)
    }
    rod([0,0,hip-.17],[0,0,hip+.15],.32,.203,red)
    rod([0,0,hip+.06],[lean,0,shoulder],.199,.267,robe)
    rod([0,0,hip+.03],[.02,0,hip+.133],.237,.233,gold)
    rod([-.57,-.28,hip-.17],[.27,-.28,hip+.17],.029,.04,boot)
    rod([.20,-.28,hip+.145],[.37,-.28,hip+.22],.049,.036,gold)
    ball(lean,0,head-.07,.164,.167,.22,skin)
    ball(lean-.055,0,head-.04,.165,.177,.203,boot)
    rod([lean,0,shoulder-.037],[lean,0,shoulder+.105],.204,.143,linen)
    for(const side of [-1,1])
      rod([lean+.113,side*.102,head-.042],[lean+.144,side*.033,head-.042],.018,.018,boot)
    // Woven kasa, red tie and a narrow edge catching the light.
    const rim=circle(lean,0,head+.008,.418,.418,16)
    band(rim,circle(lean,0,head-.022,.416,.416,16),wood)
    band(rim,circle(lean,0,head+.187,.096,.096,16),straw)
    ball(lean,0,head+.19,.103,.103,.038,red)
    for(let i=0;i<16;i+=2)rod(rim[i],[lean,0,head+.19],.008,.007,gold)
    const flap=.035*move*Math.sin(2*t)
    quad([lean-.08,.09,shoulder+.1],[lean-.08,.09,shoulder],
         [-.58,.14+flap,shoulder-.1],[-.54,.12+flap,shoulder+.04],robe)
  }
  function boat(t,move){
    // Flared planking, rising bow, transom, thwarts and a stern sweep.
    const ribs=[[-1.43,.36,.52],[-.85,.53,.39],[.33,.54,.36],[1.03,.38,.46],[1.62,.025,.72]]
    function rail(i,s,f){
      const [x,b,h]=ribs[i]
      return [x*(.77+.23*f),s*b*(.57+.43*f),.025+h*f]
    }
    for(let i=1;i<ribs.length;i++){
      for(const s of [-1,1]){
        const colors=[wood,0x96512a,0xc07a3c,0x472221]
        for(let j=0;j<4;j++){
          const u=j/4,v=u+.25
          quad(rail(i-1,s,u),rail(i,s,u),rail(i,s,v),rail(i-1,s,v),colors[j])
        }
        rod(rail(i-1,s,1),rail(i,s,1),.032,.032,straw)
      }
      quad(rail(i-1,-1,.73),rail(i,-1,.73),rail(i,1,.73),rail(i-1,1,.73),0xb27342)
    }
    for(const i of [0,4])quad(rail(i,-1,0),rail(i,1,0),rail(i,1,1),rail(i,-1,1),wood)
    for(const x of [-.94,-.52,.52,.87])rod([x,-.42,.36],[x,.42,.36],.054,.054,wood)
    const swing=.19*move*Math.sin(t)
    rod([-.63,.08,.78],[-1.74,.74+swing,.04],.031,.046,wood)
    rod([-1.46,.58+swing,.23],[-1.74,.74+swing,.04],.064,.082,straw)
    ball(-.78,0,.64,.17,.19,.28,robe)
    ball(-.77,0,.93,.125,.118,.14,skin)
    band(circle(-.77,0,.98,.28,.28),circle(-.77,0,1.11,.055,.055),straw)
    for(const s of [-1,1])rod([-.76,s*.15,.8],[-.59,.08+s*.05,.74],.071,.038,red)
    // A square sail with curved cloth panels, battens and a red pennant.
    rod([.16,0,.29],[.16,0,2.53],.052,.029,wood)
    function canvasPoint(u,v){
      return [.22-.31*u+(.28+.032*move*Math.sin(t))*Math.sin(Math.PI*v)*(1-.22*u*u),
              u*(.89-.21*v),.76+1.44*v+.049*u*u]
    }
    for(let j=0;j<10;j++){
      const v=j/10
      for(let i=0;i<10;i++){
        const u=i/5-1
        const base=i%2?linen:0xf1d69e
        const a=canvasPoint(u,v),b=canvasPoint(u+.2,v),c=canvasPoint(u+.2,v+.1),d=canvasPoint(u,v+.1)
        // A diamond crest pieced along the actual sail's panel seams.
        const dist=Math.abs(i-4.5)+Math.abs(j-4.5)
        if(dist===2){
          const l=i<5,h=j>=5
          if(l===h){tri(a,b,c,l?robe:base);tri(c,d,a,l?base:robe)}
          else{tri(b,c,d,l?robe:base);tri(d,a,b,l?base:robe)}
        }else quad(a,b,c,d,dist<2?robe:base)
      }
    }
    for(const v of [0,1])rod(canvasPoint(-1.07,v),canvasPoint(1.07,v),.031,.031,wood)
    for(const s of [-1,1])rod([.16,0,2.42],[-1.18,s*.37,.48],.012,.012,wood)
    tri([.16,0,2.53],[.16,0,2.29],[-.56,.09*Math.sin(t),2.38],robe)
    if(move)for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const u=(i+t/3)%8
        const x=1-u*.4,y=s*(.44+u*.097)
        tri([x,y,.02],[x-.54,y+s*.13,.02],[x-.28,y+s*.11,.02],0xcbf4eb)
      }
    }
  }
  const dress=travelWardrobe({body:{traveller:[warrior]},mount:{horse:[horse]},melee:{yari:[spear]}},
    {rig:'map',sockets:{}})
  const walker=dress({body:'traveller'}),column=dress({body:'traveller',melee:'yari'})
  const rider=dress({body:'traveller',mount:'horse'})
  function spear(actor,t,go){
    // Spears are held upright in column and lowered at contact.
    const hand=[.06+.15*go*Math.sin(t),-.38,.96]
    const axis=actor.fighting?[.94,0,.31]:[.18,0,.99]
    const at=d=>hand.map((v,i)=>v+axis[i]*d)
    rod(at(-.89),at(1.61),.033,.028,0x542d17)
    rod(at(1.54),at(1.67),.054,.052,actor.side==='oda'?0xc7451c:0x2b62a3)
    rod(at(1.67),at(1.99),.067,.005,0xf8eedb)
  }
  return (actor,matrix,z,scale,sun,visibility)=>{
    cursor=0
    const go=actor.goal&&!actor.paused?1:0
    const t=actor.phase
    const r=actor.sailing?1.68:actor.mounted?1.36:.71
    const skinned=cast&&!actor.sailing
    const shadow=circle(.02,.02,.003,r*.64,r*.35,24)
    for(let i=0;i<shadow.length;i++)tri([0,0,.003],shadow[i],shadow[(i+1)%shadow.length],0x211812)
    const shadowCount=cursor/6
    const line=Math.max(.014,Math.min(.08,2.3/(Math.hypot(matrix[0],matrix[4])*innerWidth*scale)))
    if((!actor.company||actor.selected)&&!document.body.classList.contains('clean'))
      band(circle(0,0,.011,r,r,64),circle(0,0,.011,r-line,r-line,64),0xe2b762)
    const suit=(actor.mounted?rider:actor.company?column:walker).bySlot
    suit.melee?.[0](actor,t,go)
    if(actor.sailing)boat(t,go)
    else if(!skinned){
      const hip=suit.mount?suit.mount[0](t,go):.87+.037*go*Math.cos(t*2)
      suit.body[0](t,!!suit.mount,go,hip)
    }
    if(cursor>data.length)throw Error('行旅模型缓冲不足')
    gl.useProgram(program);gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,cursor),gl.DYNAMIC_DRAW)
    gl.uniformMatrix4fv(loc('vp'),false,matrix)
    gl.uniform3f(loc('anchor'),actor.x,280-actor.y,z)
    gl.uniform2f(loc('facing'),Math.cos(actor.heading),Math.sin(actor.heading))
    gl.uniform3fv(loc('light'),sun)
    gl.uniform1f(loc('visibility'),visibility)
    gl.uniform1f(loc('unit'),scale)
    if(!actor.company){gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)}
    gl.enable(gl.BLEND)
    gl.blendColor(0,0,0,.39)
    gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)
    gl.drawArrays(gl.TRIANGLES,0,shadowCount)
    gl.disable(gl.BLEND)
    gl.drawArrays(gl.TRIANGLES,shadowCount,cursor/6-shadowCount)
    if(skinned)cast(actor,matrix,z,scale,sun,visibility)
    if(!actor.company)gl.disable(gl.DEPTH_TEST)
  }
}
