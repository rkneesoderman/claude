#!/usr/bin/env python3
"""Cuts the hot spring's sounds out of field recordings: python3 bake/sounds.py <recordings folder> [output folder]
Needs numpy and ffmpeg. Fetches any recording that is missing. Writes baked/sounds.mp3 (one strip) and baked/sounds.json (where each piece lies).
The strip starts with a click at .1 s, so the page can find how much silence a browser's MP3 decoder put in front."""
import json, os, subprocess, sys, urllib.request
import numpy as np
SR = 44100
A = 'https://archive.org/download/'
SRC = {  # CC0 or marked public domain, but for the macaques; credits in REFERENCES.md
 'pour': A+'Red_Library_Water_2/R27-10-Water%20Pours%20into%20Tub.wav',
 'tub': A+'Red_Library_Water_2/R27-11-Water%20Splash%20Into%20and%20Out%20of%20Tub..wav',
 'heavy': A+'Red_Library_Water_2/R27-12-Heavy%20Splashing%20in%20Water.wav',
 'rhythm': A+'Red_Library_Water_2/R29-23-Rhythmic%20Movement%20of%20Water.wav',
 'laps': A+'SSE_Library_WATER/FLOW/WATRFlow_Slow%20river%3B%20small%20water%20movement_CS_USC.wav',
 'hollow': A+'Red_Library_Footsteps_2/R10-43-Footsteps%20on%20Hard%20Hollow%20Floor.wav',
 'snow': A+'Red_Library_Footsteps_2/R10-35-Footsteps%20in%20Deep%20Snow.wav',
 'wind': A+'aporee_37592_43037/170806JindrichoviceAldertreeswind02.mp3',
 'cooa': 'https://pmc-oa-opendata.s3.amazonaws.com/PMC4994087.1/srep32042-s2.wav',
 'coob': 'https://pmc-oa-opendata.s3.amazonaws.com/PMC4994087.1/srep32042-s3.wav',  # CC BY 4.0
 'fire': A+'aporee_60408_69386/945ABWOJCIECHOWICEfireplacecloserecordingat2127221201004.wav'}
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'baked'; got = {}

def load(k):
    if k not in got:
        p = os.path.join(src, k + os.path.splitext(SRC[k])[1])
        if not os.path.exists(p): urllib.request.urlretrieve(SRC[k], p)
        r = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
        got[k] = np.frombuffer(r.stdout, np.float32).astype(float)
    return got[k]

def band(x, lo, hi):  # gentle slopes, no ringing
    f = np.fft.rfftfreq(len(x), 1/SR); g = 1/np.sqrt(1+(lo/np.maximum(f, 1e-3))**4)/np.sqrt(1+(f/hi)**4)
    return np.fft.irfft(np.fft.rfft(x)*g, len(x))
def rms(x): return np.sqrt((x**2).mean())
def cut(k, a, n, lo=60, hi=15000):
    d = load(k); pad = SR//5; i = int(a*SR); s = max(0, i-pad); x = band(d[s:i+int(n*SR)+pad], lo, hi); return x[i-s:i-s+int(n*SR)]
def loop(k, a, n, level, lo=60, hi=15000, even=0):
    """n seconds that join end to end; even>0 flattens slow swells so the repeat cannot be heard as a pulse."""
    c = int(.8*SR); x = cut(k, a, n+.8, lo, hi)
    if even:
        w = int(even*SR); e = np.sqrt(np.convolve(np.pad(x**2, w, mode='reflect'), np.ones(w)/w, 'same')[w:-w]); x = x/e
    t = np.linspace(0, 1, c); y = x[:-c].copy(); y[:c] = y[:c]*np.sqrt(t)+x[-c:]*np.sqrt(1-t)
    y *= level/rms(y); c = 4.5*level; return np.tanh(y/c)*c  # rounds off lone clicks
def trickle(x, k):
    """Lets each drop and gurgle stand out and sinks the steady hiss between them, so a thin stream does not sound like a waterfall."""
    w = int(.012*SR); e = np.sqrt(np.convolve(np.pad(x**2, w, mode='wrap'), np.hanning(w)/np.hanning(w).sum(), 'same')[w:-w]); return x*(e/rms(x))**k
def shot(k, a, n, level, lo=60, hi=15000, rise=.006, fall=.35):
    x = cut(k, a, n, lo, hi); t = np.arange(len(x))/SR; x = x*np.minimum(1, t/rise)*np.clip((n-t)/(n*fall), 0, 1)**1.5; return x*level/abs(x).max()

P = {}
P['pour'] = trickle(loop('pour', 11, 9, .16, 200, 4800, even=1.5), 2); P['pour'] *= .10/rms(P['pour']); P['pour'] = np.tanh(P['pour']/.4)*.4
P['laps'] = trickle(loop('laps', 3, 15, .13, 160, 2200, even=3), 1.5); P['laps'] *= .10/rms(P['laps']); P['laps'] = np.tanh(P['laps']/.7)*.7
P['wind'] = loop('wind', 19, 26, .13, 50, 2000, even=6)
P['fire'] = loop('fire', 50, 15, .06, 110, even=5)
P['swish'] = loop('heavy', 19.3, 5, .15, 120, even=.8)
for i, (a, n) in enumerate([(8.62, .55), (11.22, .6), (17.34, .85), (18.62, .75), (24.68, .9), (29.36, .5), (40.0, .8), (50.9, .8)]): P[f'dip{i}'] = shot('rhythm', a, n, .7, 120)
for i, (a, n) in enumerate([(4.12, 1.3), (31.84, 1.5)]): P[f'big{i}'] = shot('tub', a, n, .85, 70)
for i, (a, n) in enumerate([(3.96, .6), (4.78, .7), (7.74, .6), (14.32, .7), (28.5, .5), (33.3, .45), (38.8, .7), (52.04, .45)]): P[f'snow{i}'] = shot('snow', a, n, .6, 70, 9000)
for i, a in enumerate([2.56, 5.72, 8.62, 9.34, 9.98, 14.68]): P[f'wood{i}'] = shot('hollow', a, .34, .6, 60, 1500, .004, .6)  # soft: bare feet, not shoes
# contact calls of two Japanese macaques, seven each, split at the silences between them
for v in 'ab':
    d = load('coo'+v); on = np.abs(d) > 1e-3; e = np.flatnonzero(on); cuts = np.split(e, np.flatnonzero(np.diff(e) > SR//10)+1)
    for i, c in enumerate(c for c in cuts if len(c) > SR//4):
        y = d[c[0]:c[-1]+1].copy(); t = np.arange(len(y))/SR; T = len(y)/SR; y *= np.minimum(1, t/.03)*np.clip((T-t)/.12, 0, 1); y = np.concatenate([y, np.zeros(SR//50)]); P[f'coo{v}{i}'] = y*.6/abs(y).max()
# a wet coat shaken: the same splashing, chopped by the body's own beat (see 'shake' in monkey.js)
x = cut('heavy', 20, 2.7, 300); t = np.arange(len(x))/SR
def r(a, b): u = np.clip((t-a)/(b-a), 0, 1); return u*u*(3-2*u)
x *= (r(.15, .35)*(1-r(1.25, 1.5))+.8*r(1.65, 1.8)*(1-r(2.15, 2.45)))*(.10+.90*abs(np.sin(t*36))**1.4); P['shake'] = x*.8/abs(x).max()

gap = SR*3//20; strip = [np.zeros(gap*2)]; strip[0][SR//10] = 1; at = len(strip[0]); idx = {}
for k, y in P.items():
    m = SR//10
    if k in ('pour', 'laps', 'wind', 'fire', 'swish'): body = np.concatenate([y[-m:], y, y[:m]]); idx[k] = [round((at+m)/SR, 5), round(len(y)/SR, 5)]
    else: body = np.concatenate([np.zeros(m), y]); idx[k] = [round((at+m)/SR, 5), round(len(y)/SR, 5)]
    strip += [body, np.zeros(gap)]; at += len(body)+gap
s = np.concatenate(strip); assert np.isfinite(s).all()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(out, 'sounds.mp3')], input=np.clip(s, -1, 1).astype(np.float32).tobytes(), check=True)
json.dump(idx, open(os.path.join(out, 'sounds.json'), 'w'), separators=(',', ':'))
for k, y in P.items(): print(f'{k:7} {len(y)/SR:5.2f}s peak {abs(y).max():.2f} rms {rms(y):.3f}')
print('strip', round(len(s)/SR), 's', os.path.getsize(os.path.join(out, 'sounds.mp3'))>>10, 'KB')
