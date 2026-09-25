// The Halcyon No. 4 — machine, letter and UI wiring.
// Split out of the prototype (reference/typewriter-original.html) with no behaviour change:
// the CSS lives in styles/app.css, the sound kit in ./sound.js and the constants in ./config.js.
import { CW, LH, COLS, BELL_COL } from './config.js';
import { wake, S, isAwake, isSoundOn, toggleSound } from './sound.js';

const $=id=>document.getElementById(id);
const CLIP0=2420; // sheet clip offset; mirrors #clip/.sheet in styles/app.css
const sheet=$('sheet'), txt=$('txt'), car=$('carriage'), stage=$('stage');
let col=0, line=0, red=false, bellRung=false, user=false, busy=false, auto=true, kturn=0;
const FAST=location.hash.includes('fast');

/* ---------- sound ---------- */
function updSnd(){$('snd').textContent='Sound: '+(isAwake()&&isSoundOn()?'on':'off');if(isAwake()&&!user&&auto)$('hint').textContent='Listen closely: every clack is synthesised.'}
function wakeSound(){wake();updSnd()}
addEventListener('pointerdown',wakeSound);addEventListener('keydown',wakeSound);
$('snd').onclick=e=>{e.stopPropagation();wakeSound();toggleSound();updSnd()};

/* ---------- layout ---------- */
function fit(){const s=Math.min(1,innerWidth/835,innerHeight/720);stage.style.transform=`translateX(-50%) scale(${s})`}
fit();addEventListener('resize',fit);

/* resting typebars in the basket */
const BASKET="qwertyuiopasdfghjkl;zxcvbnm,./1234567890-";
const barG=$('bars');
for(let k=0;k<BASKET.length;k++){const a=(14+k*152/(BASKET.length-1))*Math.PI/180;
  const l=document.createElementNS('http://www.w3.org/2000/svg','line');
  l.setAttribute('x1',410+46*Math.cos(a));l.setAttribute('y1',8+30*Math.sin(a));
  l.setAttribute('x2',410+176*Math.cos(a));l.setAttribute('y2',8+112*Math.sin(a));barG.appendChild(l)}
const flyer=[0,1,2].map(()=>{const b=document.createElement('div');b.className='bar';stage.appendChild(b);return b});

/* keyboard */
const ROWS=[['1234567890-',362,34,50,-18],['qwertyuiop',410,36,53,-4],['asdfghjkl;',459,38,56,10],['zxcvbnm,./',510,40,57,20]];
const keyEl={};
ROWS.forEach(([s,y,d,p,o])=>[...s].forEach((c,i)=>{
  const k=document.createElement('div');k.className='key';k.style.cssText=`left:${410+o+(i-(s.length-1)/2)*p}px;top:${y}px;--d:${d}px`;
  k.innerHTML=`<div class="cap">${c.toUpperCase()}</div>`;k.dataset.c=c;$('keys').appendChild(k);keyEl[c]=k}));
[['shift',102,510,40,66],['shift ',756,510,40,66],['lock',108,459,38,62],['back',706,362,34,62],['return',716,410,36,78]].forEach(([n,x,y,d,w])=>{
  const k=document.createElement('div');k.className='key wide';k.style.cssText=`left:${x}px;top:${y}px;--d:${d}px;--w:${w}px`;
  k.innerHTML=`<div class="cap">${n.trim().toUpperCase()}</div>`;k.dataset.c=n.trim();$('keys').appendChild(k);keyEl[n]=k});
const SHIFTED={'!':'1','"':'2','#':'3','$':'4','%':'5','_':'6','&':'7',"'":'8','(':'9',')':'0','*':'-',':':';','?':'/'};

function press(el,ms=110){if(!el)return;el.classList.add('down');setTimeout(()=>el.classList.remove('down'),ms)}

/* ---------- mechanics ---------- */
function moveCarriage(){car.style.transform=`translateX(${-col*CW}px)`}
function movePaper(){sheet.style.transform=`translateY(${-line*LH}px)`}
function rotKnobs(){const p=line*9+'px 0';$('kl').style.backgroundPosition=p;$('kr').style.backgroundPosition=p}
const rnd=(a,b)=>a+Math.random()*(b-a);

function fire(c){
  const k=BASKET.indexOf(c.toLowerCase());if(k<0)return;
  const a=(14+k*152/(BASKET.length-1))*Math.PI/180, px=410+176*Math.cos(a), py=148+112*Math.sin(a), sx=410, sy=126;
  const L=Math.hypot(sx-px,sy-py), ang=Math.atan2(sy-py,sx-px)*180/Math.PI-90;
  const b=flyer[kturn++%3];b.style.cssText=`left:${px}px;top:${py}px;height:${L}px`;
  b.animate([{transform:`rotate(${ang}deg) scaleY(.2)`,opacity:0},{transform:`rotate(${ang}deg) scaleY(1)`,opacity:1,offset:.45},{transform:`rotate(${ang}deg) scaleY(.2)`,opacity:0}],{duration:120});
}
let spin=0;
function strike(c,heavy=1){
  if(col>=COLS){S.tick();$('lever').animate([{transform:'rotate(0)'},{transform:'rotate(-4deg)'},{transform:'rotate(0)'}],{duration:260});return}
  const lower=c.toLowerCase(), shifted=c!==lower||SHIFTED[c], base=SHIFTED[c]||lower;
  press(keyEl[base]);if(shifted)press(keyEl['shift'],140);fire(base);
  $('vib').classList.add('up');setTimeout(()=>$('vib').classList.remove('up'),70);
  spin+=4;$('sp1').style.transform=$('sp2').style.transform=`rotate(${spin}deg)`;
  S.clack(heavy);
  const i=document.createElement('i'), a=Math.min(1,rnd(.6,.95)*heavy);
  i.textContent=c;
  const dy=rnd(-.7,.7)+(shifted?-.9:0), dx=rnd(-.5,.5);
  i.style.cssText=`left:${col*CW}px;top:${line*LH}px;transform:translate(${dx}px,${dy}px) rotate(${rnd(-2.2,2.2)}deg);color:${red?`rgba(160,28,36,${a})`:`rgba(28,22,34,${a})`};text-shadow:0 0 ${rnd(.3,.9)}px rgba(28,22,34,${a*.7})`
    +(Math.random()<.08?`;-webkit-mask-image:linear-gradient(${rnd(0,360)}deg,rgba(0,0,0,.3),#000 70%);mask-image:linear-gradient(${rnd(0,360)}deg,rgba(0,0,0,.3),#000 70%)`:'');
  txt.appendChild(i);
  col++;moveCarriage();ding();
}
function space(n=1){if(col>=COLS)return;press($('space'),90);S.space();col=Math.min(COLS,col+n);moveCarriage();ding()}
function ding(){if(col>=BELL_COL&&!bellRung){bellRung=true;S.bell()}}
function back(){if(!col)return;press(keyEl['back']);S.tick();col--;moveCarriage()}
function cr(){
  press(keyEl['return'],160);$('lever').animate([{transform:'translateX(0)'},{transform:'translateX(18px) rotate(6deg)'},{transform:'translateX(0)'}],{duration:420,easing:'ease-out'});
  S.ret(Math.max(3,Math.round(col/5)));car.classList.add('ret');col=0;line++;bellRung=false;moveCarriage();movePaper();rotKnobs();
  setTimeout(()=>car.classList.remove('ret'),520);
}

/* ---------- the letter ---------- */
// {a>b}: strike a, then backspace and overstrike b.  [word]: type, back up, x it out.  ^ toggles red ribbon.
const LETTER=`                        Harbour Street,
                        a Wednesday, late.

My dear Marguerite,

The kettle has gone cold twice tonight
because I keep forge{r>t}ting it for you. I have
decided this is your fault, and I forgive
you compl{r>e}tely.

I wanted to write something [poetic] clever.
Instead: the light on the water looked like
your laugh today, and I stood there like a
fool until the ferry left without {mw>me}.

Come home soon. The cat has started sleeping
on your side of the bed, out of protest.

Yours, in every draft,
                ^T.^`;

function compile(src){
  const q=[];let prev='';
  src.split('\n').forEach((ln,li)=>{
    if(li)q.push({t:'pause',ms:rnd(300,700)},{t:'cr'},{t:'pause',ms:rnd(350,800)});
    const lead=ln.match(/^ */)[0].length;if(lead){q.push({t:'tab',n:lead},{t:'pause',ms:500});ln=ln.slice(lead)}
    for(let i=0;i<ln.length;i++){
      const c=ln[i];
      if(c==='^'){q.push({t:'ink'},{t:'pause',ms:400});continue}
      if(c==='{'){const j=ln.indexOf('}',i),[w,r]=ln.slice(i+1,j).split('>');
        [...w].forEach(x=>q.push({t:'ch',c:x,ms:rnd(60,110)}));q.push({t:'pause',ms:rnd(450,800)});
        for(let k=w.length;k>1;k--)q.push({t:'bs'},{t:'pause',ms:150});
        q.push({t:'bs'},{t:'pause',ms:rnd(250,400)});[...r].forEach(x=>q.push({t:'ch',c:x,ms:rnd(160,240),h:1.15}));
        i=j;continue}
      if(c==='['){const j=ln.indexOf(']',i),w=ln.slice(i+1,j);
        [...w].forEach(x=>q.push({t:'ch',c:x,ms:rnd(80,150)}));q.push({t:'pause',ms:1300});
        for(const _ of w)q.push({t:'bs'},{t:'pause',ms:90});
        for(const _ of w)q.push({t:'ch',c:'x',ms:rnd(55,80),h:1.2});q.push({t:'pause',ms:700});
        i=j;continue}
      let ms=rnd(70,150);
      if('thheinerreanon'.includes(prev+c)&&prev)ms-=35;
      if(c===' '){ms=rnd(60,120);if(Math.random()<.05)ms+=rnd(600,1400)}
      if(c!==c.toLowerCase())ms+=90;
      if('.!?'.includes(prev))ms+=rnd(350,700);else if(',:;'.includes(prev))ms+=rnd(180,320);
      q.push({t:'ch',c,ms:Math.max(35,ms)});prev=c;
    }
  });
  return q;
}
const queue=compile(LETTER);
function run(){
  if(!auto)return;
  if(!queue.length){auto=false;user=true;$('hint').textContent='Your turn. Type anything — Enter returns the carriage, Backspace overstrikes.';return}
  const e=queue.shift();let wait=0;
  if(e.t==='pause')wait=e.ms;
  else if(e.t==='cr'){cr();wait=520}
  else if(e.t==='tab'){S.ret(2);col=e.n;moveCarriage();wait=300}
  else if(e.t==='bs'){back();wait=110}
  else if(e.t==='ink'){red=!red;$('vib').classList.toggle('red',red)}
  else if(e.t==='ch'){e.c===' '?space():strike(e.c,e.h||rnd(.85,1.08));wait=e.ms}
  setTimeout(run,FAST?wait*.02:wait);
}
setTimeout(run,FAST?50:1400);

/* ---------- user typing ---------- */
function stopAuto(){if(auto){auto=false;user=true;queue.length=0;red=false;$('vib').classList.remove('red');$('hint').textContent='All yours. Enter returns the carriage; Backspace overstrikes.'}}
function typeChar(c){
  if(busy)return;stopAuto();
  if(c==='\n')return cr();if(c==='\b')return back();if(c===' ')return space();
  strike(c,rnd(.8,1.08));
}
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Enter'){e.preventDefault();typeChar('\n')}
  else if(e.key==='Backspace'){e.preventDefault();typeChar('\b')}
  else if(e.key==='Tab'){e.preventDefault();stopAuto();space(5)}
  else if(e.key==='Shift'){press(keyEl['shift'],160)}
  else if(e.key.length===1){e.preventDefault();typeChar(e.key)}
});
$('keys').addEventListener('pointerdown',e=>{const k=e.target.closest('.key');if(!k)return;e.preventDefault();wake();const c=k.dataset.c;
  if(c==='return')typeChar('\n');else if(c==='back')typeChar('\b');else if(c==='shift'||c==='lock')press(k);else typeChar(c)});
$('space').addEventListener('pointerdown',e=>{e.preventDefault();wake();typeChar(' ')});
$('lever').addEventListener('pointerdown',e=>{e.preventDefault();wake();typeChar('\n')});

/* ---------- pull the sheet / fresh sheet ---------- */
$('pull').onclick=e=>{
  e.stopPropagation();if(busy)return;wake();busy=true;auto=false;S.zip();
  const copy=sheet.cloneNode(true);copy.removeAttribute('id');copy.className='sheet';
  sheet.classList.add('pull');sheet.style.transform=`translateY(${-line*LH-1500}px)`;
  let r=0;const spinK=setInterval(()=>{r+=40;$('kl').style.backgroundPosition=$('kr').style.backgroundPosition=r+'px 0'},30);
  setTimeout(()=>{clearInterval(spinK);
    const h=$('holder');h.innerHTML='';h.appendChild(copy);
    const sc=Math.min(1,(innerHeight-110)/Math.max(840,copy.scrollHeight||840),(innerWidth-32)/600);
    h.style.transform=`translateY(40px) scale(${sc*.9}) rotate(-4deg)`;$('read').classList.add('on');
    requestAnimationFrame(()=>requestAnimationFrame(()=>h.style.transform=`translateY(-24px) scale(${sc}) rotate(-1.2deg)`));
  },1000);
};
$('fresh').onclick=()=>{
  $('read').classList.remove('on');txt.innerHTML='';col=0;line=0;bellRung=false;red=false;$('vib').classList.remove('red');
  car.classList.add('ret');moveCarriage();setTimeout(()=>car.classList.remove('ret'),520);
  sheet.classList.remove('pull');sheet.style.transform='translateY(900px)';sheet.offsetHeight;
  sheet.classList.add('feed');S.ret(24);movePaper();
  setTimeout(()=>{sheet.classList.remove('feed');busy=false;user=true;$('hint').textContent='A fresh sheet. Write something you mean.'},1250);
};
