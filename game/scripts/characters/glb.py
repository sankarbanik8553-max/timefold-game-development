"""Minimal GLB reader for bake.py."""
import json,struct,glob,sys
import numpy as np
T={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}; C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.b=bytearray(b[28+n:])
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; c=C[a['type']]; t=T[a['componentType']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0) or c*np.dtype(t).itemsize
        r=np.ndarray((a['count'],c),t,bytes(s.b),o,(st,np.dtype(t).itemsize)).copy()
        return r/np.iinfo(t).max if a.get('normalized') else r
