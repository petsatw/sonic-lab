"""Render 'A Light Left On' over the designated 8–71 s window, without its shared bed."""
import subprocess
from pathlib import Path
import numpy as np

here = Path(__file__).resolve().parent
dest = here.parents[1] / 'runs' / 'ghosts'
dest.mkdir(parents=True, exist_ok=True)
sr = 48000
N = sr * 80
rng = np.random.default_rng(51209)
x = np.frombuffer(subprocess.check_output(['node', here/'fiddle.mjs']), '<f4').reshape(N, 2).astype(float)
t = np.arange(N)/sr

def curve(pairs):
    times, gains = np.array(pairs).T
    return np.interp(t, times, gains)

# Perspective changes slowly, allowing a head voice in the upper octave
# to approach the listener before the original register returns.
level = curve([(0,0),(8,0),(10,.43),(12,.85),(13,.92),(16,.88),(20,.78),(22,0),
               (24,0),(26,.76),(29,.9),(32,.81),(35,.91),(36.5,1.32),(39,1.74),
               (41.5,1.83),(43.3,1.61),(45,1.21),(47.4,0),(49.9,0),(51.4,.72),
               (54,.88),(55,.77),(57,1),(58.6,1.15),(61,1.02),(63,.69),(66.5,0)])
x *= level[:,None]
source = x.mean(axis=1)
# One continuous chamber. A few early wall reflections give the close bow
# a distinct location. The late reflections have a dark airborne tail.
def reflections(sound, reverse=False):
    # Zero padding allows a 7 s impulse without wraparound.
    fft_size = 2**22
    sig = np.fft.rfft(sound[::-1] if reverse else sound,fft_size)
    hz = np.fft.rfftfreq(fft_size,1/sr)
    sig *= (1-np.exp(-(hz/151)**4))/np.sqrt(1+(hz/(1590 if reverse else 2850))**4)
    times = np.arange(7*sr)/sr
    decay = np.maximum(0, times-(.22 if reverse else .053))
    envelope = (1-np.exp(-decay*(4 if reverse else 12)))*np.exp(-decay*(1.45 if reverse else 1.05))
    result = np.empty((N,2))
    common = rng.standard_normal(len(times))
    for i in range(2):
        ir = envelope*(.58*common + .82*rng.standard_normal(len(times)))
        ir /= np.linalg.norm(ir)
        if not reverse:
            for delay,gain in [(33,.22),(57,-.175),(129,.185),(245,.121)]:
                ir[int(sr*delay*.001*(1-.095*i))] += gain
        result[:,i] = np.fft.irfft(sig*np.fft.rfft(ir,fft_size),fft_size)[:N]
    return result[::-1] if reverse else result

# A shadow of each entrance reaches the walls ahead of the player.
mist = reflections(source, True)
mist *= curve([(0,0),(9,1.15),(10,.65),(12,.15),(18,.1),(20,0),(23,.97),(25,.6),
               (27,.12),(34,.11),(36,.33),(38,.14),(40,0),(47,0),(49,.99),(51,.45),
               (52,.14),(55,.13),(57,0),(70,0)])[:,None]
tail = reflections(source)
# Bring the two low suspensions close. The late field otherwise eats the
# 225 Hz stopped note, leaving only its distant second harmonic.
close = curve([(0,0),(17.9,0),(18.55,1),(20.3,1),(21.8,0),
               (54.9,0),(56.24,1),(59.56,1),(60.66,.25),(63.9,0)])
result = x*(1+.19*close[:,None]) + (.71-.40*close[:,None])*tail + .70*mist
result *= (np.sin(.5*np.pi*np.clip((t-8)/2.2,0,1))**2 *
           np.sin(.5*np.pi*np.clip((71-t)/4.45,0,1))**2)[:,None]
active = result[8*sr:71*sr]
result *= .0315 / np.sqrt(np.mean(active**2))
assert np.isfinite(result).all() and np.abs(result).max()<.30
assert not result[:8*sr].any() and not result[71*sr:].any()
result.astype('<f4').tofile(dest/'01.raw')
print('RMS %.4f peak %.4f' % (np.sqrt(np.mean(active**2)),np.abs(result).max()))
