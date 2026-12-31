"""Read tightly packed local actor GLBs. Rig conversion remains model-specific."""
import json
import struct
import numpy as np


def actor_buffers(raw):
    size = struct.unpack_from('<I', raw, 12)[0]
    g, binary = json.loads(raw[20:20+size]), memoryview(raw)[28+size:]

    return mesh_accessors(g, binary)


def mesh_accessors(g, binary):
    def view(i):
        v = g['bufferViews'][i]
        start = v.get('byteOffset', 0)
        return binary[start:start+v['byteLength']]

    def array(i):
        a = g['accessors'][i]
        kind = {5126:'<f4', 5125:'<u4', 5123:'<u2', 5121:'u1'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']), kind, count=a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']], offset=a.get('byteOffset', 0)).reshape(a['count'], -1)
    return g, view, array
