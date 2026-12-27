// reduce: in.raw -> out.raw, keeping silhouettes, creases and colour borders
import {MeshoptSimplifier as M,MeshoptEncoder as En} from 'meshoptimizer';import fs from 'fs';await M.ready;
const [,,src,dst,err,ratio,nw]=process.argv,b=fs.readFileSync(src);const nv=b.readUInt32LE(0),nt=b.readUInt32LE(4);let o=8;const f=(n)=>{const a=new Float32Array(b.buffer.slice(b.byteOffset+o,b.byteOffset+o+n*4));o+=n*4;return a};
const P=f(nv*3),A=f(nv*9),I=new Uint32Array(b.buffer.slice(b.byteOffset+o,b.byteOffset+o+nt*12));
const w=+(nw||.4);const sl=process.argv[7]==='sloppy';const [R,e]=sl?M.simplifySloppy(I,P,3,null,Math.max(3,Math.floor(I.length/3*(+ratio)))*3,+err):M.simplifyWithAttributes(I,P,3,A,9,[w,w,w,1,1,1,4,.6,.6],null,Math.max(3,Math.floor(I.length/3*(+ratio)))*3,+err,['ErrorAbsolute',...(process.argv[7]==='prune'?['Prune']:[])]);
fs.writeFileSync(dst,Buffer.from(R.buffer,R.byteOffset,R.byteLength));console.log(src.split('/').pop(),nt,'->',R.length/3,'err',e.toFixed(4));
