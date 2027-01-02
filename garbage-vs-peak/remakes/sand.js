/* Falling-sand engine. Cells hold an element number plus a little colour noise. */
const EL={Sand:1,Water:2,Fire:3,Wall:4,Oil:5,Wood:6,Plant:7,Lava:8,Gunpowder:9,Acid:10,Ice:11,Steam:12,Smoke:13};
const EC=[[6,7,18],[240,200,110],[50,140,240],[255,140,30],[98,110,132],[92,66,40],[140,92,52],[70,190,80],[255,90,20],[92,92,104],[170,255,60],[170,225,250],[170,190,215],[70,70,80]];
const DENS=[0,5,3,0,99,2,99,99,4,5,3,99,-2,-1],burns={5:.25,6:.018,7:.05,9:.9};
class Sand{
  constructor(w,h){this.w=w;this.h=h;this.t=new Uint8Array(w*h);this.v=new Uint8Array(w*h);this.life=new Uint8Array(w*h);this.mark=new Uint8Array(w*h);this.tick=0;this.rain=false;this.cv=document.createElement('canvas');this.cv.width=w;this.cv.height=h;this.g=this.cv.getContext('2d');this.im=this.g.createImageData(w,h);this.gl=document.createElement('canvas');this.gl.width=w>>2;this.gl.height=h>>2;this.gg=this.gl.getContext('2d');this.hot=this.gg.createImageData(w>>2,h>>2);this.hue=0}
  put(x,y,e){if(x<0||y<0||x>=this.w||y>=this.h)return;const i=y*this.w+x;if(e&&this.t[i]&&e!==4&&!(e===3&&burns[this.t[i]]))return;if(e===3&&burns[this.t[i]]&&Math.random()>.3)return;this.t[i]=e;this.v[i]=this.rain&&e===1?this.hue|0:Math.random()*256;this.life[i]=e===3?40+Math.random()*40:e===12?200:e===13?90:0}
  brush(x,y,r,e){this.hue=(this.hue+.35)%256;const thin=e&&![4,6,7,11].includes(e);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r&&(!thin||Math.random()<.35))this.put(x+i|0,y+j|0,e)}
  stroke(x0,y0,x1,y1,r,e){const n=Math.max(1,Math.ceil(hyp(x1-x0,y1-y0)/Math.max(1,r*.7)));for(let i=1;i<=n;i++)this.brush(lerp(x0,x1,i/n),lerp(y0,y1,i/n),r,e)}
  swap(i,j){const{t,v,life,mark}=this;let a=t[i];t[i]=t[j];t[j]=a;a=v[i];v[i]=v[j];v[j]=a;a=life[i];life[i]=life[j];life[j]=a;mark[j]=this.tick;mark[i]=this.tick}
  to(i,j,d){const o=this.t[j];if(this.mark[j]===this.tick&&o)return false;if(!o||(DENS[o]<d&&DENS[o]!==0&&DENS[o]<90)||(o===3&&d>0)){this.swap(i,j);return true}return false}
  step(){const{w,h,t,life,v,mark}=this;this.tick=this.tick%250+1;const T=this.tick,R=Math.random;
    for(let yy=0;yy<h;yy++){const y=h-1-yy,ltr=R()<.5;for(let n=0;n<w;n++){const x=ltr?n:w-1-n,i=y*w+x,e=t[i];if(!e||e===4||mark[i]===T)continue;
      const L=x>0,Rr=x<w-1,D=y<h-1,U=y>0,s=R()<.5?1:-1,ok=k=>x+k>=0&&x+k<w;const near=f=>{if(L)f(i-1);if(Rr)f(i+1);if(D)f(i+w);if(U)f(i-w)};
      if(e===6||e===11||e===7){if(e===7&&R()<.04)near(j=>{if(t[j]===2&&R()<.5){t[j]=7;v[j]=R()*256}});if(e===11&&R()<.02)near(j=>{if(t[j]===2&&R()<.06)t[j]=11;if(t[j]===3||t[j]===8)t[i]=2});continue}
      if(e===3){if(!life[i]||--life[i]===0){t[i]=R()<.25?13:0;life[i]=60;continue}let out=false;near(j=>{const o=t[j];if(o===2){out=true;if(R()<.4){t[j]=12;life[j]=200}}else if(burns[o]&&R()<burns[o]){t[j]=3;life[j]=o===9?25:60+R()*60;if(o===9)this.blast(j)}});if(out){t[i]=0;continue}const k=i-w+(R()*3|0)-1;if(U&&R()<.75&&x>0&&x<w-1&&!t[k])this.swap(i,k);continue}
      if(e===12||e===13){if(life[i]>0&&R()<.5)life[i]--;if(!life[i]){t[i]=e===12&&R()<.4?2:0;continue}const k=i-w+(R()*3|0)-1;if(U&&x>0&&x<w-1&&(!t[k]||t[k]===2||t[k]===5)&&R()<.7)this.swap(i,k);else if(ok(s)&&!t[i+s])this.swap(i,i+s);continue}
      if(e===8){near(j=>{const o=t[j];if(o===2){t[j]=12;life[j]=220;t[i]=4}else if(burns[o]&&R()<.3){t[j]=3;life[j]=60}else if(o===11)t[j]=2;else if(o===1&&R()<.004)t[j]=8});if(t[i]!==8)continue;if(U&&!t[i-w]&&R()<.003){t[i-w]=3;life[i-w]=30}if(R()<.55)continue}
      if(e===10)near(j=>{const o=t[j];if(o&&o!==10&&o!==3&&R()<.05){t[j]=R()<.3?13:0;life[j]=60;if(R()<.35)t[i]=0}});if(!t[i])continue;
      const d=DENS[e];if(D&&this.to(i,i+w,d))continue;if(D&&ok(s)&&this.to(i,i+w+s,d))continue;if(D&&ok(-s)&&this.to(i,i+w-s,d))continue;
      if(e===2||e===5||e===10||e===8){let k=0,m=e===8?1:5;while(k<m&&ok(s*(k+1))&&!t[i+s*(k+1)])k++;if(k)this.swap(i,i+s*k);else if(ok(-s)&&!t[i-s])this.swap(i,i-s)}}}}
  blast(i){const x=i%this.w,y=i/this.w|0;for(let a=0;a<8;a++){const X=x+rnd(-4,4)|0,Y=y+rnd(-4,4)|0;if(X>=0&&Y>=0&&X<this.w&&Y<this.h){const j=Y*this.w+X;if(!this.t[j]){this.t[j]=3;this.life[j]=12+rnd(12)}}}}
  draw(g,W,H,time){const{t,v,life,w,h}=this,d=this.im.data,hot=this.hot.data;hot.fill(0);const gw=w>>2;for(let i=0;i<t.length;i++){const e=t[i],c=EC[e],k=i*4;let n=e?.82+v[i]/256*.36:1,r=c[0]*n,gr=c[1]*n,b=c[2]*n;
      if(e===1&&this.rain){const q=v[i]/256*6,f=a=>255*clamp(Math.abs((q+a)%6-3)-1,0,1);r=f(0)*.8+50;gr=f(4)*.8+50;b=f(2)*.8+50}
      else if(e===2){const top=i>=w&&!t[i-w],q=Math.sin((i%w)*.25+time*3+(i/w|0)*.3)*14;r=40+q;gr=125+q+(top?80:0);b=235+(top?20:0)}
      else if(e===3){const l=life[i]/80;r=255;gr=60+200*l;b=40*l*l*3}else if(e===8){const q=Math.sin((i%w)*.2+time*1.5+(i/w|0)*.35);r=245;gr=90+50*q;b=15}
      else if(e===12||e===13){const a=Math.min(1,life[i]/90)*.6;r=6+c[0]*a;gr=7+c[1]*a;b=18+c[2]*a}
      else if(!e){const y=i/w/h;r=8+10*y;gr=9+10*y;b=24+14*y}
      d[k]=r;d[k+1]=gr;d[k+2]=b;d[k+3]=255;if(e===3||e===8||e===10){const x=i%w>>2,y=(i/w|0)>>2,q=(y*gw+x)*4;if(x<gw&&q<hot.length){hot[q]=Math.min(255,hot[q]+r*.1);hot[q+1]=Math.min(255,hot[q+1]+gr*.08);hot[q+2]=Math.min(255,hot[q+2]+b*.08);hot[q+3]=255}}}
    this.g.putImageData(this.im,0,0);this.gg.putImageData(this.hot,0,0);g.imageSmoothingEnabled=false;g.drawImage(this.cv,0,0,W,H);g.imageSmoothingEnabled=true;g.globalCompositeOperation='lighter';g.globalAlpha=.55;const z=W/w*4;for(const[a,b]of[[0,0],[-z,0],[z,0],[0,-z],[0,z]]){g.globalAlpha=.28;g.drawImage(this.gl,a,b,W,H)}g.globalAlpha=1;g.globalCompositeOperation='source-over'}}
