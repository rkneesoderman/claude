/* Points and sticks at a fixed 120 steps a second. Used for the rope, the cloth strings and the ragdoll. */
class Verlet{constructor(o={}){Object.assign(this,{pts:[],sticks:[],g:1400,drag:.997,floor:1e9,left:-1e9,right:1e9,top:-1e9,iter:12,fric:.25,bounce:.3},o);this.acc=0;this.held=null}
  pt(x,y,r=0,o={}){const p={x,y,ox:x,oy:y,r,im:1,...o};this.pts.push(p);return p}
  st(a,b,o={}){const s={a,b,l:hyp(a.x-b.x,a.y-b.y),k:1,...o};this.sticks.push(s);return s}
  grab(m,rad,f=()=>true){let d=rad,h=null;for(const p of this.pts)if(p.im&&f(p)){const q=hyp(p.x-m.x,p.y-m.y)-p.r*.5;if(q<d){d=q;h=p}}this.held=h;return h}
  step(h,m){const gh=this.g*h*h;for(const p of this.pts){if(!p.im)continue;const vx=clamp((p.x-p.ox)*this.drag,-26,26),vy=clamp((p.y-p.oy)*this.drag,-26,26);p.ox=p.x;p.oy=p.y;p.x+=vx;p.y+=vy+gh*(p.gs??1)}
    for(let n=0;n<this.iter;n++){if(this.held){this.held.x=lerp(this.held.x,m.x,.5);this.held.y=lerp(this.held.y,m.y,.5)}
      for(const s of this.sticks){const{a,b}=s,dx=b.x-a.x,dy=b.y-a.y,d=hyp(dx,dy)||.001;if(s.min&&d>=s.min)continue;if(s.max&&d<=s.max)continue;const t=s.min||s.max||s.l,w=a.im+b.im;if(!w)continue;const f=(d-t)/d/w*s.k;a.x+=dx*f*a.im;a.y+=dy*f*a.im;b.x-=dx*f*b.im;b.y-=dy*f*b.im}
      this.solve?.(n);
      for(const p of this.pts){if(!p.im)continue;const r=p.r;if(p.y>this.floor-r){const v=p.y-p.oy;p.y=this.floor-r;p.oy=p.y+Math.max(0,v)*(p.b??this.bounce)*(n===0?1:0);if(n===0&&v>5)this.onHit?.(p,v);p.ox+=(p.x-p.ox)*(p.f??this.fric)}if(p.y<this.top+r){p.y=this.top+r}if(p.x<this.left+r){p.x=this.left+r;if(!n)p.ox=p.x+(p.ox-p.x)*-.4}if(p.x>this.right-r){p.x=this.right-r;if(!n)p.ox=p.x+(p.ox-p.x)*-.4}}}}
  run(dt,m){this.acc+=dt;let n=0;while(this.acc>=1/120&&n++<8){this.step(1/120,m);this.acc-=1/120}}}
function collide(a,b,e=0){const dx=b.x-a.x,dy=b.y-a.y,R=a.r+b.r;if(dx>R||dx<-R||dy>R||dy<-R)return false;const d=hyp(dx,dy)||.01;if(d>=R)return false;const w=a.im+b.im;if(!w)return false;const f=(R-d)/d/w;a.x-=dx*f*a.im;a.y-=dy*f*a.im;b.x+=dx*f*b.im;b.y+=dy*f*b.im;return true}
