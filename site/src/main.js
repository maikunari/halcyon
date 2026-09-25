// The Halcyon No. 4 — machine, letter and UI wiring.
// Split out of the prototype (reference/typewriter-original.html) with no behaviour change:
// the CSS lives in styles/app.css, the sound kit in ./sound.js and the constants in ./config.js.
// Since M2 the machine itself — carriage, platen, body, spools, wordmark, keys, spacebar — is
// built by ./machine.js from a per-machine manifest (site/art/machines/<id>/manifest.js); this
// file only wires input, sound, the demo and the sheet UI.
import { CW, LH, COLS, BELL_COL } from './config.js';
import { wake, S, isAwake, isSoundOn, toggleSound } from './sound.js';
import { MACHINES, DEFAULT_MACHINE } from '../art/machines/index.js';
import { buildMachine, keyEl, pressKey, fireBar, vibrate, ribbon, spinSpools, moveCarriage, movePaper, leverPull, bump } from './machine.js';

const $=id=>document.getElementById(id);
const CLIP0=2420; // sheet clip offset; mirrors #clip/.sheet in styles/app.css
const sheet=$('sheet'), txt=$('txt'), stage=$('stage');
let col=0, line=0, red=false, bellRung=false, user=false, busy=false, auto=true;
const FAST=location.hash.includes('fast');

/* ---------- which machine ---------- */
// DEFAULT_MACHINE boots. ?machine=<id> overrides it: the hook the screenshots and QA use, and
// the one M8's settings picker can keep as an override. The manifest is the art contract, so
// no coordinate lives in this file.
const Q=new URLSearchParams(location.search);
const want=Q.get('machine');
const M=await import(`../art/machines/${MACHINES.some(m=>m.id===want)?want:DEFAULT_MACHINE}/manifest.js`);
buildMachine(stage,M);
document.title=M.MACHINE.name;
$('brand').textContent=M.MACHINE.name.toUpperCase();
const DEBUG=Q.get('debug')==='art', GRID=Q.has('grid');
if(DEBUG||GRID)import('./debug.js').then(d=>d.initDebug({stage,manifest:M,debug:DEBUG,grid:GRID}));

/* ---------- sound ---------- */
function updSnd(){$('snd').textContent='Sound: '+(isAwake()&&isSoundOn()?'on':'off');if(isAwake()&&!user&&auto)$('hint').textContent='Listen closely: every clack is synthesised.'}
function wakeSound(){wake();updSnd()}
addEventListener('pointerdown',wakeSound);addEventListener('keydown',wakeSound);
$('snd').onclick=e=>{e.stopPropagation();wakeSound();toggleSound();updSnd()};

/* ---------- layout ---------- */
function fit(){const s=Math.min(1,innerWidth/835,innerHeight/(M.STAGE.h+120));stage.style.transform=`translateX(-50%) scale(${s})`}
fit();addEventListener('resize',fit);

/* the machine (carriage, platen, body, spools, wordmark, keys, spacebar) is built by machine.js */
const SHIFTED={'!':'1','"':'2','#':'3','$':'4','%':'5','_':'6','&':'7',"'":'8','(':'9',')':'0','*':'-',':':';','?':'/'};
const rnd=(a,b)=>a+Math.random()*(b-a);

/* ---------- mechanics ---------- */
function strike(c,heavy=1){
  if(col>=COLS){S.tick();leverPull(true);return}
  const lower=c.toLowerCase(), shifted=c!==lower||SHIFTED[c], base=SHIFTED[c]||lower;
  pressKey(keyEl[base]);if(shifted)pressKey(keyEl['shift'],140);fireBar(base);
  vibrate();spinSpools();
  S.clack(heavy);
  const i=document.createElement('i'), a=Math.min(1,rnd(.6,.95)*heavy);
  i.textContent=c;
  const dy=rnd(-.7,.7)+(shifted?-.9:0), dx=rnd(-.5,.5);
  i.style.cssText=`left:${col*CW}px;top:${line*LH}px;transform:translate(${dx}px,${dy}px) rotate(${rnd(-2.2,2.2)}deg);color:${red?`rgba(160,28,36,${a})`:`rgba(28,22,34,${a})`};text-shadow:0 0 ${rnd(.3,.9)}px rgba(28,22,34,${a*.7})`
    +(Math.random()<.08?`;-webkit-mask-image:linear-gradient(${rnd(0,360)}deg,rgba(0,0,0,.3),#000 70%);mask-image:linear-gradient(${rnd(0,360)}deg,rgba(0,0,0,.3),#000 70%)`:'');
  txt.appendChild(i);
  col++;moveCarriage(col);ding();
}
function space(n=1){if(col>=COLS)return;pressKey(keyEl.space,90);S.space();col=Math.min(COLS,col+n);moveCarriage(col);ding()}
function ding(){if(col>=BELL_COL&&!bellRung){bellRung=true;S.bell()}}
function back(){if(!col)return;pressKey(keyEl.back);S.tick();col--;moveCarriage(col)}
function cr(){
  pressKey(keyEl.return,160);leverPull();
  S.ret(Math.max(3,Math.round(col/5)));col=0;line++;bellRung=false;moveCarriage(col,{ret:true});movePaper(line);bump();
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
  else if(e.t==='tab'){S.ret(2);col=e.n;moveCarriage(col);wait=300}
  else if(e.t==='bs'){back();wait=110}
  else if(e.t==='ink'){red=!red;ribbon(red)}
  else if(e.t==='ch'){e.c===' '?space():strike(e.c,e.h||rnd(.85,1.08));wait=e.ms}
  setTimeout(run,FAST?wait*.02:wait);
}
// the demo is disabled in the art-tuning modes so the composition holds still
if(!DEBUG&&!GRID)setTimeout(run,FAST?50:1400);
/* ---------- user typing ---------- */
function stopAuto(){if(auto){auto=false;user=true;queue.length=0;red=false;ribbon(false);$('hint').textContent='All yours. Enter returns the carriage; Backspace overstrikes.'}}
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
  else if(e.key==='Shift'){pressKey(keyEl['shift'],160)}
  else if(e.key.length===1){e.preventDefault();typeChar(e.key)}
});
$('keys').addEventListener('pointerdown',e=>{const k=e.target.closest('.key');if(!k)return;e.preventDefault();wake();const c=k.dataset.c;
  if(c==='return')typeChar('\n');else if(c==='back')typeChar('\b');else if(c.length>1)pressKey(k);else typeChar(c)});
keyEl.space.addEventListener('pointerdown',e=>{e.preventDefault();wake();typeChar(' ')});
if(keyEl.lever)keyEl.lever.addEventListener('pointerdown',e=>{e.preventDefault();wake();typeChar('\n')});

/* ---------- pull the sheet / fresh sheet ---------- */
$('pull').onclick=e=>{
  e.stopPropagation();if(busy)return;wake();busy=true;auto=false;S.zip();
  const copy=sheet.cloneNode(true);copy.removeAttribute('id');copy.className='sheet';
  sheet.classList.add('pull');sheet.style.transform=`translateY(${-line*LH-1500}px)`;
  const turning=setInterval(bump,90);   // the platen turning: its knurled knobs are art now
  setTimeout(()=>{clearInterval(turning);
    const h=$('holder');h.innerHTML='';h.appendChild(copy);
    const sc=Math.min(1,(innerHeight-110)/Math.max(840,copy.scrollHeight||840),(innerWidth-32)/600);
    h.style.transform=`translateY(40px) scale(${sc*.9}) rotate(-4deg)`;$('read').classList.add('on');
    requestAnimationFrame(()=>requestAnimationFrame(()=>h.style.transform=`translateY(-24px) scale(${sc}) rotate(-1.2deg)`));
  },1000);
};
$('fresh').onclick=()=>{
  $('read').classList.remove('on');txt.innerHTML='';col=0;line=0;bellRung=false;red=false;ribbon(false);
  moveCarriage(col,{ret:true});
  sheet.classList.remove('pull');sheet.style.transform='translateY(900px)';sheet.offsetHeight;
  sheet.classList.add('feed');S.ret(24);movePaper(line);
  setTimeout(()=>{sheet.classList.remove('feed');busy=false;user=true;$('hint').textContent='A fresh sheet. Write something you mean.'},1250);
};
