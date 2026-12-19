"""Use one identical Kamancha stroke, same room, same backing, six intervals."""
from bed import sr,np,sp,out,read,write,Path
fiddle=Path(__file__).resolve().parent/'01'/'fiddle.mjs'
bed=read(out/'01-bed.wav')[54*sr:65*sr].astype(float)
fade=np.sin(np.linspace(0,np.pi/2,sr))**2
for cents in range(60,111,10):
    x=np.frombuffer(sp.check_output(['node',fiddle,str(cents)]),'<f4').reshape(-1,2)
    x=x[54*sr:65*sr].astype(float)
    x*=.033/np.sqrt(np.mean(x*x))
    z=x+bed
    z[:sr]*=fade[:,None]
    z[-sr:]*=fade[::-1,None]
    write(out/f'lean-{cents}.wav',z)
    def pitch(a,b):
        y=x[int(a*sr):int(b*sr)].mean(axis=1)
        spectrum=abs(np.fft.rfft(np.hanning(len(y))*y,20*sr))
        return (3800+np.argmax(spectrum[3800:5000]))/20
    top,home=pitch(3,4.7),pitch(6.8,9)
    drop=1200*np.log2(top/home)
    print(cents,top,home,round(drop,2))
    assert abs(drop-cents)<2
