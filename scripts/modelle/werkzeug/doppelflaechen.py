"""Sucht Flächen verschiedener Teile, die genau aufeinanderliegen und im Bild flimmern: python doppelflaechen.py <schiff> [...]

Treffer im Inneren des Rumpfs (Unterseiten, Böden) sind harmlos; sichtbare ein Stück versetzen. Dauert 10 bis 40 s je Schiff.
"""
import importlib
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import bau, szene  # noqa: E402,E401

for n in sys.argv[1:]:
    szene.leer()
    for m in (bau.TEILE,bau.SCHNEIDER,bau.LAEUFE,bau.PLAETZE,bau.LAGE,bau.FORM): m.clear()
    importlib.import_module(n).modell(); bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); P=[];F=[];O=[];k=0
    for i,o in enumerate(bau.TEILE):
        me=o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); W=np.array(o.matrix_world)
        v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)@W[:3,:3].T+W[:3,3]
        t=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
        P.append(v);F.append(t+k);O+= [i]*len(t);k+=len(v)
    P=np.concatenate(P);F=np.concatenate(F);O=np.array(O)
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; nn=np.cross(b-a,c-a); fl=np.linalg.norm(nn,axis=1)/2; nn/=np.maximum(fl[:,None]*2,1e-12)
    bvh=BVHTree.FromPolygons(P.tolist(),F.tolist())
    rng=np.random.default_rng(1); erg={}
    for i in np.nonzero(fl>0.002)[0]:
        m=(a[i]+b[i]+c[i])/3
        for q,nr,j,d in bvh.find_nearest_range(m,0.0004):
            if j!=i and O[j]!=O[i] and nn[j]@nn[i]>0.999:
                s=tuple(sorted((bau.TEILE[O[i]].name,bau.TEILE[O[j]].name))); erg.setdefault(s,[0,m]); erg[s][0]+=fl[i]
    print(n,len(F),'Dreiecke; deckungsgleiche Flächen:',len(erg))
    for s,(f,m) in sorted(erg.items(),key=lambda q:-q[1][0])[:14]: print('  ',s,round(f*1e4),'Bildpunkte²  bei',round(m[0]*100+512),round(512-m[1]*100),round(m[2]*100))
