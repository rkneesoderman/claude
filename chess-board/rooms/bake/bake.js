// Bakes the light for a room:  node bake.js poolrooms|backrooms [size] [quality]
// Needs g++, python3 with Pillow and numpy, and three@0.149.0 (npm install three@0.149.0, or THREE=/path/to/three.cjs).
global.TAU = Math.PI * 2;
const { execFileSync: run } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const T = require(process.env.THREE || 'three'), { buildRoom } = require('../build.js');
const name = process.argv[2], size = process.argv[3] || '2048', q = process.argv[4] || '1', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-'));
const { parts, info, density, charts } = buildRoom(T, name), names = Object.keys(parts), rows = [];
const chartOf = new Map(names.map(n => [parts[n], []])); charts.forEach((c, i) => { for (let k = 0; k < c.st.length / 3; k++) chartOf.get(c.p)[c.from / 3 + k] = i; });
names.forEach((n, m) => { const p = parts[n]; for (let i = 0; i < p.pos.length / 9; i++) rows.push(...p.pos.slice(i * 9, i * 9 + 9), ...p.nor.slice(i * 9, i * 9 + 9), ...p.uv2.slice(i * 6, i * 6 + 6), m, chartOf.get(p)[i]); });
const mats = names.flatMap(n => [...(info.albedo[n] || [0, 0, 0]), ...(info.emit[n] || [0, 0, 0])]), s = info.sun || { dir: [0, 1, 0], power: [0, 0, 0] };
fs.writeFileSync(tmp + '/room.bin', Buffer.concat([Buffer.from(new Int32Array([rows.length / 26, names.length, info.water.length ? 1 : 0, info.sun ? 1 : 0]).buffer), Buffer.from(new Float32Array([...s.dir, ...s.power, 0, ...mats, ...rows]).buffer)]));
console.log(name, charts.length, 'surfaces,', density.toFixed(1), 'texels per metre');
run('g++', ['-O3', '-march=native', '-ffast-math', '-pthread', path.join(__dirname, 'trace.cpp'), '-o', tmp + '/trace']);
run(tmp + '/trace', [tmp + '/room.bin', tmp + '/out.raw', size, q], { stdio: 'inherit' });
// exposure and a soft shoulder are baked in too, so the page only multiplies two textures
run('python3', ['-c', `
import numpy as np, sys, base64, io
from PIL import Image
S=int(sys.argv[2]); a=np.fromfile(sys.argv[1],np.float32).reshape(S,S,3); print('median light',np.median(a[a.sum(2)>0],0))
a=1-np.exp(-np.maximum(a,0)*float(sys.argv[3]))
a=np.where(a<=.0031308,a*12.92,1.055*np.power(a,1/2.4)-.055)*255+np.random.default_rng(1).random((S,S,1))-.5
b=io.BytesIO(); Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)[::-1]).save(b,'WEBP',quality=90,method=5); b=b.getvalue(); print(len(b)//1024,'KB')
open(sys.argv[5],'w').write('(self.ROOM_LIGHT ||= {}).%s = "data:image/webp;base64,%s";\\n'%(sys.argv[4],base64.b64encode(b).decode()))`, tmp + '/out.raw', size, String(info.exposure), name, path.join(__dirname, '..', name + '-light.js')], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true });
