"""Check both the score and audible microtonal gestures in Long Transit."""
import json
import subprocess
import numpy as np
from finish import root

line = json.loads((root/'line.json').read_text())
points = np.concatenate([p['points'] for p in line])
shift = 1200*np.log2(points[:,2]/points[:,1])
assert np.ptp(shift) < .02, 'The transcription changed an interval'
hold = points[(points[:,0]>=40.9) & (points[:,0]<45.9),2]
assert abs(np.median(hold)-44*2**(-727/1200)*7.5) < .01

def measure(stem):
    rate = 12000
    data = subprocess.check_output(['ffmpeg','-v','error','-i',str(root/(stem+'.wav')),
                                    '-ac','1','-ar',str(rate),'-f','f32le','-'])
    audio = np.frombuffer(data,'<f4')
    assert len(audio)==64*rate
    window = np.hanning(1560)

    anchors = np.concatenate([p['timing'] for p in line])
    assert (np.diff(anchors,axis=0)>0).all()
    def center(a,b):
        if stem!='Guide':
            a,b=np.interp(np.array([a,b])-6,anchors[:,0],anchors[:,1])
        values = []
        for t in np.arange(a,b,.02):
            i = round(t*rate)
            spectrum = np.abs(np.fft.rfft(window*audio[i-780:i+780],n=48000))
            # Quarter-hertz bins, restricted to the fundamental of these holds.
            values.append((700+np.argmax(spectrum[700:965]))/4)
        return np.median(values)

    return np.array([1200*np.log2(center(*high)/center(*low)) for high,low in [
        ((12.9,13.81),(14.2,15.2)),
        ((35.52,36.42),(37.46,40.6)),
        ((44.91,45.66),(46.9,51.9))]])

voice = measure('Guide')
print('Sung falls in cents',voice.round(1))
for name in ['Resolve','Trace']:
    falls = measure(name)
    print(name,falls.round(1))
    # Allow for the string response and finite analysis windows.
    assert np.max(abs(falls-voice))<10, 'A suspension changed in the rendered bow'
