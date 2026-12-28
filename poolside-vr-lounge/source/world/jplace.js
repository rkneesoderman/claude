 /* ---- Japan: a valley of its own between two tunnels ---- */
 {const J={e:'jp',ground:1},jp=(k,s,l,r,o)=>put(k,s,l,0,r||0,{...J,...(o||{})}),L_=PI/2,Rr=-PI/2,v=(a,b)=>a+rnd()*(b-a),tint=()=>pick([null,null,[1,.93,.84],[.88,.94,1],[1,.88,.80],[.93,1,.92],[.82,.80,.78]]);R.poles=[];
  const pole=(s,l,run)=>{const it=jp('jpole',s,l,0);(R.poles[run]||(R.poles[run]=[])).push(it);return it};
  /* rice country */
  for(let s=17790;s<18470;s+=4)for(let l=-15;l>-44;l-=4){if((s-17770)%46<4||(-l-13)%28<2.2)continue;put('rice',s,l,0,(rnd()<.5?0:PI),{...J,k:1}).y+=.03}
  for(const[s,l]of[[17850,-26],[18030,-33],[18330,-24]])jp('scare',s,l,L_+v(-.4,.4),{k:1.1});
  for(const[s,l,r]of[[17880,-74,L_],[17985,-96,L_+.3],[18090,-70,L_-.2],[18190,-104,L_],[18405,-78,L_+.15]])jp('minka',s,l,r);
  jp('koi',17905,-60,.5);jp('koi',18112,-58,.3);for(let i=0;i<60;i++)jp(pick(['matsu','sugi','sakura2','bush']),v(17800,18460),-v(60,170),v(0,6),{k:v(.7,1.1)});
  for(let s=18020;s<18470;s+=15)jp(rnd()<.5?'sakura':'sakura2',s+v(-2,2),-11.8+v(-.6,.6),v(0,6),{k:v(.85,1.1)});
  jp('torii',18265,-38,L_);jp('shrine',18265,-72,L_);for(let i=0;i<4;i++)for(const q of[-3,3])jp('jlantern',18265+q,-44-i*5,0);for(let i=0;i<26;i++){const a=i/26*6.28;jp('sugi',18265+Math.cos(a)*v(15,26),-78+Math.sin(a)*v(16,26),v(0,6),{k:v(.7,1.05)})}
  /* the canal, cherry trees on both banks */
  for(let s=18490;s<19310;s+=8.5)for(const l of[-16.8,-34.2]){if(Math.abs(s-18950)<8||Math.abs(s-18700)<4||Math.abs(s-19160)<4)continue;jp(rnd()<.65?'sakura':'sakura2',s+v(-1.5,1.5),l+v(-.5,.5),v(0,6),{k:v(.85,1.12)})}
  for(const s of[18700,19160])jp('redbridge',s,-25.5,0);for(let s=18500;s<19310;s+=24)jp('jlantern',s,-19.2,0,{k:.9});
  /* a street of houses past the canal */
  for(let s=18510;s<19310;s+=10.6){if(Math.abs(s-18950)<9)continue;jp(rnd()<.5?'jhA':'jhB',s,-52+v(-1,1),L_,{c:null});if(rnd()<.85)jp(rnd()<.5?'jhA':'jhB',s+3,-69,Rr)}
  for(let s=18496;s<19310;s+=30)pole(s,-37.6,0);for(let s=18520;s<19300;s+=37)if(Math.abs(s-18950)>12)jp('kei',s,-39.6,rnd()<.5?0:PI,{c:pick([null,[.35,.55,.8],[.9,.3,.25],[.25,.28,.3]])});jp('vend',18610,-37.2,L_);jp('vend',19080,-37.2,L_);
  for(const[a,b]of[[17790,18470],[18490,19312],[21590,21965]])for(let s=a;s<b;s+=3.6){if(Math.abs(s-18950)<8)continue;jp('nano',s,-9.2+Math.sin(s*.05)*.5,rnd()<.5?0:PI,{k:v(.9,1.15)});if(a===18490)jp('nano',s+1.5,-12.4+Math.sin(s*.05)*.4,rnd()<.5?0:PI,{k:v(.9,1.15)})}
  for(const[a,b]of[[19325,20008],[20195,20905],[20945,21400]])for(let s=a;s<b;s+=5.05)if(Math.abs(s-20920)>9&&Math.abs(s-21040)>4)jp('azalea',s,-8.9,0,{k:1});
  /* the shopping street */
  {let s=19332,i=0;while(s<19985){if(Math.abs(s-19470)<16){jp('konbini',19470,-28,L_);s=19488;continue}if(i%6===4){jp('zakC',s+3.2,-27.5,L_);s+=7.4}else if(i%9===7){jp('vend',s+2.6,-23.4,L_);s+=6}else{jp('jshop'+(i*7%4)+'_',s+3.4,-26.5,L_);s+=7.1}i++}}
  for(let s=19336;s<19990;s+=11.5){jp(rnd()<.5?'jhA':'jhB',s,-46,rnd()<.5?L_:Rr);if(rnd()<.6)jp('jhB',s+4,-63,L_)}
  for(let s=19340;s<20000;s+=28)pole(s,-18.2,1);for(let s=19350;s<19990;s+=41)jp('sakura2',s,-17.6,v(0,6),{k:.62});for(let s=19360;s<19990;s+=33)jp('kei',s,-15.6,0,{c:pick([null,[.35,.55,.8],[.9,.3,.25]])});jp('postbox',19400,-19,L_);jp('postbox',19700,-19,L_);
  for(const s of[19380,19620,19740])jp('danchi',s,-96,L_);
  /* the station and the square behind it */
  jp('jsta',20104,0,0,{ground:0});for(let s=20030;s<20180;s+=20)put('lampost',s,-7.4,.92,PI,{e:'jp'});for(const s of[20046,20156])jp('sakura',s,-12,1,{});put('vend',20076,-7.3,.92,L_,{e:'jp',k:.95});for(const s of[20040,20062,20140,20165])jp(s%4?'zakA':'zakB',s,-46,L_);jp('konbini',20104,-52,L_);for(let i=0;i<5;i++)jp('kei',20082+i*6,-30,L_,{c:i%2?[.9,.8,.15]:null});
  jp('pstone',20122,-24,0);{const it=jp('ball',20122,-24,L_,{k:3.1});it.y+=1.5}for(const[s,l]of[[20060,-24],[20078,-38],[20128,-38],[20150,-26],[20172,-36]])jp('sakura2',s,l,s,{k:.9});for(let i=0;i<6;i++)jp('azalea',20112+i*4,-19,0);
  /* downtown: narrow buildings, signs to the sky */
  {let s=20205,i=0;while(s<20880){const k=['zakB','zakA','zakC','zakA','jshop1_','zakB','zakC'][i%7],w={zakB:9.4,zakA:7.4,zakC:6.4,jshop1_:7}[k];jp(k,s+w/2,-27.5,L_,{c:k==='jshop1_'?null:pick([null,null,[1,.9,.8],[.85,.92,1],[1.1,1.05,.95]])});if(i%2)jp(pick(['zakA','zakB']),s+w/2,-47,rnd()<.5?L_:Rr,{k:v(1,1.35)});if(i%3===0)jp('danchi',s,-82-(i%2)*20,L_,{k:1.3});s+=w+v(.3,1.6);i++}}
  for(let s=20210;s<20880;s+=28)pole(s,-18.2,2);for(let s=20222;s<20880;s+=22)jp('kei',s,-15.6,0,{c:pick([null,[.95,.8,.1],[.2,.25,.3],[.9,.3,.25]])});jp('jtower',20560,-330,.6);
  /* temple gardens */
  jp('torii',21040,-17,L_,{k:1.35});for(let i=0;i<9;i++)for(const q of[-4,4])jp('jlantern',21040+q,-23-i*5.5,0,{k:1.15});jp('temple',21040,-84,L_);jp('pagoda',21122,-60,L_+.4);
  for(let i=0;i<96;i++){const s=v(20945,21240),l=-v(18,110);if(Math.abs(l+44.5)<4&&s>21036)continue;if(Math.abs(s-21040)<13||Math.hypot(s-21122,l+60)<11)continue;jp(pick(['matsu','matsu','sakura','sakura2','bush']),s,l,v(0,6),{k:v(.8,1.2)})}
  for(let s=20945;s<21240;s+=11)if(Math.abs(s-21040)>30)jp('sakura',s,-13,v(0,6),{k:v(.8,1)});for(let i=0;i<30;i++)jp('torii_s',21208+Math.sin(i*.12)*5,-20-i*1.45,L_,{k:1.12});
  for(let i=0;i<46;i++)jp('bamboo',v(21225,21400),-v(12.5,46),v(0,6),{k:v(.85,1.15)});jp('torii_w',21484,-58,L_);for(let i=0;i<14;i++)jp('matsu',v(21410,21560),pick([-1,1])*v(5,7)-(rnd()<.5?20:96),v(0,6));
  {const it=jp('castle',21330,-300,L_+.5);it.y+=33}
  /* tea fields */
  for(let i=0;i<40;i++)jp(pick(['sugi','matsu','sakura2']),v(21580,21970),-v(66,130),v(0,6),{k:v(.7,1.1)});for(const[s,l]of[[21640,-84],[21790,-92]])jp('minka',s,l,L_);for(let s=21585;s<21970;s+=34)jp('jpole',s,-13,0,{k:.8});
  /* the far side of the town */
  for(let s=18470;s<20930;s+=15.5)for(let l=s<19320?-90:-112;l>-370;l-=16){if(rnd()<.14||Math.hypot(s-20560,l+330)<46)continue;jp(rnd()<.42?'jlowA':rnd()<.6?'jlowB':'jlowC',s+v(-3,3),l+v(-3,3),(rnd()<.5?0:L_)+(rnd()<.5?PI:0),{c:tint(),k:v(.9,1.15)})}
  for(let i=0;i<150;i++)jp(pick(['sakura2','matsu','sugi','sakura2']),v(18480,20930),-v(84,360),v(0,6),{k:v(.7,1)});for(let i=0;i<190;i++){const s=v(17780,21960);jp('sugi',s,-v(390,470)-40*Math.sin(s*.004),v(0,6),{k:v(.9,1.5)})}
  /* right hand side */
  for(let s=18520;s<20880;s+=11.4){if(Math.abs(s-20100)<100||Math.abs(s-18950)<12||Math.abs(s-20920)<12)continue;if(s<19320)jp(rnd()<.5?'jhA':'jhB',s,20.5,Rr);else if(s<20000)jp('jshop'+(rnd()*4|0)+'_',s,20.5,Rr);else jp(pick(['zakA','zakC','zakB']),s,21.5,Rr);if(rnd()<.8)jp(pick(['jlowA','jlowB','jlowC']),s,38,Rr,{c:tint()});if(rnd()<.7)jp(pick(['jlowA','jlowB']),s,56,Rr,{c:tint()})}
  for(let s=18500;s<20900;s+=30)if(Math.abs(s-20100)>100)pole(s,13.6,3);for(let s=17790;s<18480;s+=13)jp('sakura2',s,15.5+v(0,2),v(0,6),{k:v(.8,1)});for(let i=0;i<150;i++){const s=v(17780,21960);jp('sugi',s,v(s>18450&&s<20950?84:24,130),v(0,6),{k:v(.7,1.2)})}}
