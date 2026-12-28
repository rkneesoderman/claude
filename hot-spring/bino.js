'use strict';
// A pair of binoculars, turned on a lathe: looks along -z, eyecups at +z, in metres. Each corner: place, normal, stuff (0 leather, 1 brass, 2 glass, 3 rubber).
function binoShape(){
  const o=[],quad=(a,b,c,d,na,nb,nc,nd,m)=>{for(const[p,n]of[[a,na],[b,nb],[c,nc],[a,na],[c,nc],[d,nd]])o.push(...p,...n,m)};
  const lathe=(l,x,y,z,sx=1,sy=1,n=20)=>{for(let i=1;i<l.length;i++){const[r0,z0]=l[i-1],[r1,z1,m]=l[i],q=Math.hypot(z1-z0,r1-r0)||1,nr=(z1-z0)/q,nz=-(r1-r0)/q;
    for(let k=0;k<n;k++){const a=k/n*6.28319,b=(k+1)/n*6.28319,P=(r,t,h)=>[x+Math.cos(t)*r*sx,y+Math.sin(t)*r*sy,z+h],N=t=>{const v=[Math.cos(t)*nr/sx,Math.sin(t)*nr/sy,nz],s=Math.hypot(...v)||1;return v.map(w=>w/s)};quad(P(r0,a,z0),P(r0,b,z0),P(r1,b,z1),P(r1,a,z1),N(a),N(b),N(b),N(a),m)}}};
  for(const s of[-1,1]){
    lathe([[0,-.0675],[.012,-.0668,2],[.0212,-.0640,2],[.0212,-.0720,3],[.0245,-.0720,1],[.0252,-.0700,1],[.0252,-.0610,1],[.0238,-.0600,1],[.0242,-.0300,0],[.0212,-.0080,0],[.0212,-.0060,1],[.0222,-.0050,1],[.0222,.0000,1],[.0212,.0010,1],[.0208,.0300,0],[.0165,.0390,1],[.0160,.0440,1],[.0185,.0450,3],[.0192,.0620,3],[.0170,.0640,3],[.0130,.0630,3],[.0120,.0580,3],[0,.0565,2]],s*.0335,0,0);
    lathe([[0,-.0015],[.004,-.0015,1],[.004,.0015,1],[0,.0015,1]],s*.0555,.004,.012,1,1,10)}
  lathe([[0,-.034],[.010,-.030,0],[.016,-.016,0],[.016,.016,0],[.010,.027,0],[0,.030,0]],0,.002,-.002,1.1,.62);
  lathe([[0,.004],[.0088,.0045,1],[.0094,.006,1],[.0094,.020,1],[.0088,.0215,1],[0,.022,1]],0,.0115,.004);
  return new Float32Array(o)}
