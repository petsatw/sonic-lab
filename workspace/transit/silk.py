"""Balance the tuned Swallowtail stems against the unchanged duet prints."""
from finish import np, sp, root, read, wav, sr, spread, json

def duet(mode):
    data=sp.check_output(['ffmpeg','-v','error','-i',str(root/f'Long-Transit-{mode}.wav'),'-f','f32le','-'])
    return np.frombuffer(data,'<f4').reshape(-1,2)

def mix(mode):
    x=read('Silk-'+mode)
    t=np.arange(len(x))/sr
    # A broad, stereo-linked gain curve keeps resonant plucks behind the bow.
    power=np.mean(x.reshape(-1,2400,2)**2,axis=(1,2))
    window=np.hanning(35)
    rms=np.sqrt(np.convolve(power,window/window.sum(),'same'))
    trim=np.interp(t,np.arange(len(rms))*.05+.025,(.054/np.maximum(.031,rms))**.74)
    # Back away on the ascent. Let the second cascade emerge before the turn.
    curve=np.interp(t,[0,4,6,7,12,14,16,18.7,20,23,25,28,31,32.6,34,36,38,41,43,44,45,49,51,54,60,64],
                       [.67,.66,.69,.76,.97,1,.87,.78,.99,1.15,.88,.42,.76,.72,.8,.92,1.12,1.06,.86,.72,.81,1.13,1.14,.78,.6,0])
    x*= (trim*curve)[:,None]
    n=2**22
    f=np.fft.rfftfreq(n,1/sr)
    # Remove low pressure from the drone register, soften the pluck noise.
    filt=(1-np.exp(-(f/111)**4))/np.sqrt(1+(f/2180)**4)
    for ch in range(2):
        x[:,ch]=np.fft.irfft(np.fft.rfft(x[:,ch],n)*filt,n)[:len(x)]
    y=x+.69*spread(x)
    y*=.0129/np.sqrt(np.mean(y*y))
    y*=np.clip((64-t)/3,0,1)[:,None]
    return {'Silk-'+mode:wav('Silk-'+mode,y),'Swallowtail-'+mode:wav('Swallowtail-'+mode,duet(mode)+1.22*y)}

if __name__=='__main__':
    (root/'swallowtail.json').write_text(json.dumps({m:mix(m) for m in ['Resolve','Trace']},indent=2))
