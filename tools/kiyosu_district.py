"""Local-only import of the immutable Astra Kiyosu bridge-market study."""
import hashlib
from pathlib import Path

SHA256 = '9a4e87b0e4ecd314e7303e40b8cd572488c86398f9816e6fe583536ef743394c'


def district_module(library):
    study = Path(library)/'architecture/jp-sengoku/studies/kiyosu-speed/清洲桥市.html'
    raw = study.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError('Kiyosu study changed. Review geometry, shaders and export boundaries.')
    # This revision exports one inline bundle. Copy only native scene dependencies and
    # passes. No document, camera loop, walkthrough, controls or input handlers.
    lines = raw.decode('utf8').split('\n')

    def part(first, last):
        return '\n'.join(lines[first-1:last])+'\n'

    core = part(67, 4974).replace('void main(){\n float z=distanceAt(uv);',
        'void main(){\n gl_FragDepth=texelFetch(depth,ivec2(gl_FragCoord.xy),0).r;\n float z=distanceAt(uv);')
    if 'gl_FragDepth=texelFetch' not in core:
        raise ValueError('Missing Kiyosu depth output')
    return ''.join([
        'export async function createDistrict(canvas){\nconst library={};\n',
        core,
        """const keys=['cloud','sun','rain','snow']
        const s={mode:1,minutes:654,water:6.4,snow:0,ice:0,temp:12,rain:0,flakes:0}
        return {s,stamp:0,tick(){},
        """,
        part(5079,5887), part(5889,5901),
        """const params=new URLSearchParams('noaa'),baseline=false
        const progress=()=>{},pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
        const stats={performance:{},frames:0,failures:[]}
        """,
        part(5910,6141), part(6144,6176), part(6178,6180),
        'const w=canvas.width,h=canvas.height\n',
        part(6183,6213), part(6216,6219), part(6223,6225), part(6227,6291),
        part(6293,6318), part(6320,6324),
        """bind(0,tex2,actors.texture)
          gl.uniform1i(u.personDepth,0)
          gl.uniformMatrix4fv(u.personVP,false,actors.matrix)
        """,part(6327,6328), part(6368,6381),
        part(6512,6573), part(6576,6576),
        """let width=0,height=0,actors
        function render(t,origin,heading,incline,lensMM,matrix,castMap){
          actors=castMap
          gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST)
          gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
          if(canvas.width!==width||canvas.height!==height){
            width=canvas.width;height=canvas.height;resize()
          }
          bind(14,tex2,leaves);bind(15,tex2,printMap)
          eye=origin;yaw=heading;pitch=incline;focal=lensMM
          const dt=last?t-last:0;last=t
        """,
        part(6580,6588), part(6595,6597), 'const camera={matrix}\n', part(6599,6599),
        part(6609,6636), part(6638,6641), part(6643,6645), part(6647,6683),
        # Composite scene colour AND depth on the same WebGL2 surface as the cast.
        """gl.bindFramebuffer(gl.FRAMEBUFFER,null)
        gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.ALWAYS);gl.disable(gl.CULL_FACE)
        """,
        part(6685,6687), 'gl.uniform1f(end.loc.history,0)\n', part(6689,6690),
        """gl.depthFunc(gl.LEQUAL);stats.frames++
        }
        return {render,free,ground,light:sunDirection(...presets[solar])}
        }
        """
    ]).replace('globalThis.__','library.').replace('new URLSearchParams(location.search)','new URLSearchParams()')
