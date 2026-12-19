"""Slow, staggered divisi. Tuning is derived from the 22 Hz pedal."""
import numpy as np
from pathlib import Path
import json,sys
out=Path('../runs/soundings')
# Pitch names refer to the transposed pedal as I. The first two voices
# change functions underneath a sustained ninth in the high register.
notes=dict(r=88,b=99,c=110,m=105.6,d=352/3,e=132,f=440/3,g=158.4,h=165,
           R=176,B=198,C=220,M=211.2,D=704/3,E=264,F=880/3,G=316.8,H=330,
           i=352,j=396,k=440,l=422.4,n=1408/3,o=528,p=187.73,a=124.45)
palette={
 'open':'reRCEij','sky':'reBCFik','six':'rfRCEij','four':'dRDEFik','snow':'eRBDEio',
 'minor':'reRMEij','low':'mRgMEil','dark':'dRgMDij','wait':'reBDEio',
 'lean':'gaRDEji','frost':'reBpDGi','blue':'feRCEik','high':'rRBEHjk',
 'clear':'reRCEik','deep':'reRBEi','bare':'reREi','hush':'eRCi','curl':'cRBCEjo',
 'silver':'reBCEjo','still':'rRCEij'}
paths=[
 [(0,'bare'),(28,'open'),(66,'sky'),(101,'four'),(139,'six'),(175,'silver'),(212,'wait'),(245,'dark'),(270,'snow'),(286,'clear'),(319,'hush'),(347,'four'),(384,'sky'),(404,'minor'),(434,'frost'),(455,'wait'),(476,'open'),(506,'six'),(534,'sky'),(556,'clear'),(576,'bare')],
 [(0,'deep'),(43,'minor'),(83,'low'),(116,'dark'),(145,'snow'),(179,'open'),(212,'minor'),(239,'frost'),(263,'wait'),(286,'sky'),(320,'six'),(363,'blue'),(404,'dark'),(423,'lean'),(448,'snow'),(476,'clear'),(520,'open'),(555,'still'),(578,'hush')],
 [(0,'hush'),(34,'silver'),(72,'high'),(96,'open'),(121,'sky'),(154,'blue'),(189,'curl'),(212,'wait'),(240,'lean'),(269,'four'),(286,'sky'),(327,'high'),(351,'open'),(385,'clear'),(404,'four'),(431,'dark'),(454,'wait'),(476,'sky'),(504,'silver'),(529,'high'),(553,'open'),(578,'bare')]]
sr=12000
def render(v):
 rng=np.random.default_rng(553+v)
 plan=paths[v]
 voices={}
 for i,(at,name) in enumerate(plan):
    for key in palette[name]:
        spans=voices.setdefault(key,[])
        end=plan[i+1][0] if i+1<len(plan) else 600
        if spans and spans[-1][1]==at:spans[-1][1]=end
        else:spans.append([at,end])
 mix=np.zeros((600*sr,2),np.float32)
 for key,spans in voices.items():
    hz=notes[key]
    for begin,end in spans:
        start=max(0,begin-rng.uniform(4,10))
        stop=min(600,end+rng.uniform(5,12))
        i,j=round(start*sr),round(stop*sr)
        t=np.arange(j-i)/sr
        attack=rng.uniform(11,18)
        if begin==0:attack=rng.uniform(12,32)
        env=np.sin(np.minimum(1,t/attack)*np.pi/2)**2*np.sin(np.minimum(1,(t[-1]-t)/rng.uniform(13,19))*np.pi/2)**2
        phase=rng.uniform(-np.pi,np.pi)
        env*=.024*(176/hz)**.43*(.85+.13*np.cos(t*.147+phase)+.095*np.sin(t*.291+phase))
        if hz>=330:env*=.71
        if v==2 and hz>300:env*=1.25
        for side in [-1,0,1]:
            phi=rng.uniform(0,6.28)
            p=t*(2*np.pi*hz*(1+side*rng.uniform(.00056,.00176)))+phi+.64*np.sin(.58*t+phase)+.45*np.cos(.84*t+phi)
            breath=.5+.5*np.sin(t*.23+phi)
            w=np.sin(p)+(.19+breath*.12)*np.sin(2*p+phase)+(.085+breath*.09)*np.sin(3*p+.4)+.053*np.sin(4*p+phi)+.026*np.sin(5*p)
            w*=env*(.74 if side==0 else .37)
            pan=(.53*side+.27*np.sin(t*.079+phase))
            mix[i:j,0]+=w*np.sqrt(1-pan)
            mix[i:j,1]+=w*np.sqrt(1+pan)
 for t,g in [(1.17,.105),(2.61,.087),(4.37,.044),(6.11,.033)]:
    n=int(sr*t)
    mix[n:]+=mix[:-n,::-1]*g
 mix[-12*sr:]*=np.linspace(1,0,12*sr)[:,None]**2
 mix.tofile(out/f'{v}veil.low')
 print(v,abs(mix).max(),np.mean(mix**2)**.5)
if __name__=='__main__':
 v=int(sys.argv[1])
 render(v)
 (out/f'{v}notes.json').write_text(json.dumps([[t,name,[round(notes[k],3) for k in palette[name]]] for t,name in paths[v]]))
