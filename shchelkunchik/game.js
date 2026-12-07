'use strict';
const side = 6, goal = 5;
const names = ['красный шар', 'звезда', 'ёлочка', 'леденец', 'варежка'];
const storageKey = 'dp-nutcracker-2026-v1';
const board = document.querySelector('#board');
const statusLine = document.querySelector('#message');
const hintButton = document.querySelector('#hint');
const play = document.querySelector('#play');
const ticket = document.querySelector('#ticket');
let pieces = [], lights = 0, selected = null, busy = false, hintTimer;
const randomPiece = () => Math.floor(Math.random() * names.length);
const adjacent = (a,b) => Math.abs(a%side-b%side) + Math.abs(Math.floor(a/side)-Math.floor(b/side)) === 1;
function swap(a,b) { [pieces[a],pieces[b]] = [pieces[b],pieces[a]]; }
function matches() {
  const found = new Set();
  for (let i=0; i<pieces.length; i++) {
    for (const step of [1,side]) {
      if (step === 1 && i%side > side-3) continue;
      if (i+2*step >= pieces.length) continue;
      if (pieces[i] === pieces[i+step] && pieces[i] === pieces[i+2*step]) {
        found.add(i); found.add(i+step); found.add(i+2*step);
      }
    }
  }
  return found;
}
function nextMove() {
  for (let a=0; a<pieces.length; a++) {
    for (const b of [a+1,a+side]) {
      if (b >= pieces.length || !adjacent(a,b) || pieces[a]===pieces[b]) continue;
      swap(a,b); const ok = matches().size > 0; swap(a,b);
      if (ok) return [a,b];
    }
  }
  return null;
}
function fillBoard() {
  do {
    pieces = [];
    for (let i=0;i<side*side;i++) {
      let v;
      do { v=randomPiece(); }
      while ((i%side>=2 && pieces[i-1]===v && pieces[i-2]===v) ||
             (i>=2*side && pieces[i-side]===v && pieces[i-2*side]===v));
      pieces.push(v);
    }
  } while (!nextMove());
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify({lights,pieces})); } catch {}
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey));
    if (!s || !Number.isInteger(s.lights) || s.lights<0 || s.lights>goal ||
      !Array.isArray(s.pieces) || s.pieces.length!==side*side ||
      !s.pieces.every(n=>Number.isInteger(n) && n>=0 && n<names.length)) return;
    lights=s.lights; pieces=s.pieces;
  } catch {}
}
function clearHint() {
  clearTimeout(hintTimer);
  for(const node of board.querySelectorAll('.hinted')) node.classList.remove('hinted');
}
function hint() {
  if(busy || lights===goal) return;
  select(null); clearHint();
  const move=nextMove();
  if (!move) return;
  for (const i of move) board.children[i].classList.add('hinted');
  statusLine.textContent='Поменяй местами две игрушки со звёздочками.';
}
function idleHint() { clearTimeout(hintTimer); hintTimer=setTimeout(()=>{if(selected===null) hint();},12000); }
function select(i) {
  if(selected!==null) board.children[selected].classList.remove('chosen');
  selected=i;
  if(i!==null) board.children[i].classList.add('chosen');
}
function draw() {
  pieces.forEach((v,i)=>{
    const cell=board.children[i];
    cell.firstChild.src='art/piece-'+v+'.webp';
    cell.setAttribute('aria-label',(Math.floor(i/side)+1)+' ряд, '+(i%side+1)+' место: '+names[v]);
  });
  document.querySelector('#counter').textContent=lights+' из '+goal;
  [...document.querySelector('#lights').children].forEach((lamp,i)=>lamp.classList.toggle('on',i<lights));
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
async function motion(i,frames,ms) {
  if(reduced.matches || !Element.prototype.animate) return;
  const anim=board.children[i].firstChild.animate(frames,{duration:ms,easing:'ease-in-out'});
  try { await anim.finished; } catch {}
}
async function slide(a,b) {
  const A=board.children[a].getBoundingClientRect(), B=board.children[b].getBoundingClientRect();
  const shift = (dx,dy)=>[{transform:'translate(0)'},{transform:'translate('+dx+'px,'+dy+'px)'}];
  await Promise.all([motion(a,shift(B.x-A.x,B.y-A.y),150),motion(b,shift(A.x-B.x,A.y-B.y),150)]);
}
function collapse(found) {
  const drops=[];
  for(let col=0;col<side;col++) {
    let dst=(side-1)*side+col;
    for(let src=dst;src>=col;src-=side) {
      if(found.has(src)) continue;
      pieces[dst]=pieces[src];
      if(src!==dst) drops.push([dst,(dst-src)/side]);
      dst-=side;
    }
    const gaps=Math.floor(dst/side)+1;
    while(dst>=col) {pieces[dst]=randomPiece(); drops.push([dst,gaps]);dst-=side;}
  }
  return drops;
}
function finish(focus=true) {
  clearHint();play.hidden=true;ticket.hidden=false;
  if(focus) document.querySelector('#win-title').focus({preventScroll:true});
}
async function tryMove(a,b) {
  if (busy || lights===goal || !adjacent(a,b)) return;
  busy=true;hintButton.disabled=true;select(null);clearHint();
  try {
    await slide(a,b);swap(a,b);draw();
    let found=matches();
    if (!found.size) {
      await slide(b,a);swap(a,b);draw();
      statusLine.textContent='Ряд не сложился. Попробуй другую пару.';
      return;
    }
    lights++;
    let cascades=0;
    while(found.size) {
      await Promise.all([...found].map(i=>motion(i,[{transform:'scale(1)'},{transform:'scale(1.13)'},{transform:'scale(.1)',opacity:0}],220)));
      const drops=collapse(found);draw();
      await Promise.all(drops.map(([i,rows])=>motion(i,[{transform:'translateY(-'+Math.min(70,rows*23)+'%)',opacity:.25},{transform:'none',opacity:1}],220)));
      found=matches();cascades++;
    }
    statusLine.textContent=cascades>1?'Каскад! Ещё один огонёк зажёгся.':'Огонёк зажёгся! Собери следующий ряд.';
    if(lights<goal && !nextMove()) {fillBoard();draw();statusLine.textContent='Игрушки перемешались. Найди новый ряд!';}
    save();
    if(lights===goal) finish();
  } finally {busy=false;hintButton.disabled=false;if(lights<goal) idleHint();}
}
function tap(i) {
  if(busy || lights===goal) return;
  clearHint();
  if(selected!==null && adjacent(selected,i)) {void tryMove(selected,i);return;}
  select(selected===i?null:i);idleHint();
}
let gesture=null, skipClick=false;
for(let i=0;i<side*side;i++) {
  const cell=document.createElement('button');cell.type='button';cell.className='tile';
  const img=new Image();img.alt='';img.draggable=false;cell.append(img);board.append(cell);
  cell.onclick=()=>{if(skipClick){skipClick=false;return;}tap(i);};
  cell.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || busy) return;
    skipClick=false;gesture={i,x:e.clientX,y:e.clientY,id:e.pointerId};
    cell.setPointerCapture(e.pointerId);
  };
  cell.onpointerup=e=>{
    if(!gesture || gesture.id!==e.pointerId) return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<16) return;
    skipClick=true;setTimeout(()=>{skipClick=false;},0);
    const target=i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*side);
    if(target>=0 && target<side*side && adjacent(i,target)) void tryMove(i,target);
  };
  cell.onlostpointercapture=cell.onpointercancel=()=>{gesture=null;};
  cell.onkeydown=e=>{
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-side,ArrowDown:side}[e.key];
    if(!d) return;e.preventDefault();
    const j=i+d;if(j>=0 && j<side*side && adjacent(i,j)) board.children[j].focus();
  };
}
hintButton.onclick=hint;
document.querySelector('#replay').onclick=()=>{
  lights=0;selected=null;ticket.hidden=true;play.hidden=false;fillBoard();draw();save();
  statusLine.textContent='Собери три одинаковые игрушки в ряд.';board.children[0].focus();idleHint();
};
restore();
if(!pieces.length || matches().size || !nextMove()) fillBoard();
draw();
if(lights===goal) finish(false);else idleHint();
