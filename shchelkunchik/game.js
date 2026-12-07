'use strict';
const side = 6, goal = 5;
const names = ['мандарин', 'кружка какао', 'ёлочка', 'пряничная звезда', 'леденец'];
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
    if (cell.dataset.piece !== String(v)) {
      cell.dataset.piece=String(v);cell.firstChild.src='art/stamp-'+v+'.webp';
    }
    cell.setAttribute('aria-label',(Math.floor(i/side)+1)+' ряд, '+(i%side+1)+' место: '+names[v]);
  });
  document.querySelector('#counter').textContent=lights+' из '+goal;
  [...document.querySelector('#lights').children].forEach((lamp,i)=>lamp.classList.toggle('on',i<lights));
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const effectLayer = document.querySelector('#effects');
function animate(node, frames, options) {
  if (reduced.matches || !node.animate) return Promise.resolve();
  const animation = node.animate(frames, options);
  return animation.finished.catch(()=>{});
}
function motion(i, frames, ms, extra={}) {
  return animate(board.children[i].firstChild, frames, {duration: ms, easing:'ease-in-out', ...extra});
}
function center(node) {
  const box=node.getBoundingClientRect();
  return {x:box.left+box.width/2, y:box.top+box.height/2};
}
function spark(position, frames, duration, color, size, shape='spark') {
  if(reduced.matches || !effectLayer.animate) return Promise.resolve();
  const dot=document.createElement('i');
  dot.className=shape;
  Object.assign(dot.style,{left:position.x+'px',top:position.y+'px',width:size+'px',height:size+'px',backgroundColor:color});
  effectLayer.append(dot);
  return animate(dot,frames,{duration,easing:'ease-out'}).finally(()=>dot.remove());
}
const inks=['#ffbf43','#ef7431','#a6312b','#19715b'];
function burst(position, count=7, spread=38) {
  for(let n=0;n<count;n++) {
    const angle=(n+Math.random()*.5)*2*Math.PI/count;
    const distance=spread*(.55+Math.random()*.65);
    const x=Math.cos(angle)*distance, y=Math.sin(angle)*distance;
    void spark(position,[{transform:'translate(-50%,-50%) scale(.3)',opacity:0},
      {offset:.22,opacity:1},{transform:'translate('+x+'px,'+y+'px) rotate(140deg) scale(.4)',opacity:0}],
      370+Math.random()*160,inks[n%inks.length],5+Math.random()*5);
  }
}
async function lightUp(i) {
  const lamp=document.querySelector('#lights').children[lights];
  const start=center(board.children[i]),end=center(lamp);
  const x=end.x-start.x,y=end.y-start.y;
  await spark(start,[{transform:'translate(-50%,-50%) scale(.6)'},
    {offset:.4,transform:'translate('+(x*.42-20)+'px,'+(y*.57)+'px) scale(1.3)'},
    {transform:'translate('+x+'px,'+y+'px) scale(.6)'}],430,'#ffc752',15,'ember');
  lights++;draw();burst(end,9,24);
  await animate(lamp,[{transform:'scale(1)'},{transform:'scale(1.55)'},{transform:'scale(1)'}],{duration:270});
}
function deal() {
  if(reduced.matches) return;
  for(let i=0;i<side*side;i++) void motion(i,[{transform:'translateY(-8px) scale(.72)',opacity:0},{transform:'none',opacity:1}],220,
    {delay:(Math.floor(i/side)+i%side)*17,fill:'backwards'});
}
async function slide(a,b) {
  const A=board.children[a].getBoundingClientRect(), B=board.children[b].getBoundingClientRect();
  const shift = (dx,dy)=>[{transform:'translate(0)'},{transform:'translate('+dx+'px,'+dy+'px)'}];
  await Promise.all([motion(a,shift(B.x-A.x,B.y-A.y),180),motion(b,shift(A.x-B.x,A.y-B.y),180)]);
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
function celebrate() {
  if(reduced.matches) return;
  const r=ticket.getBoundingClientRect();
  for(let i=0;i<34;i++) {
    const p={x:r.left+Math.random()*r.width,y:r.top+Math.random()*40};
    const drift=(Math.random()-.5)*130,fall=85+Math.random()*175;
    void spark(p,[{opacity:0,transform:'translateY(-15px) rotate(0deg)'},{offset:.12,opacity:1},
      {opacity:0,transform:'translate('+drift+'px,'+fall+'px) rotate('+((i%2?1:-1)*260)+'deg)'}],
      700+Math.random()*650,inks[i%4],5+Math.random()*6);
  }
}
function finish(focus=true) {
  clearHint();play.hidden=true;ticket.hidden=false;
  if(focus) {document.querySelector('#win-title').focus({preventScroll:true});celebrate();}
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
    let cascades=0;
    const lampFlight=lightUp([...found][Math.floor(found.size/2)]);
    while(found.size) {
      if(cascades) statusLine.textContent='Каскад ×'+(cascades+1)+'!';
      for(const i of found) burst(center(board.children[i]));
      await Promise.all([...found].map(i=>motion(i,[{transform:'scale(1)'},{offset:.35,transform:'scale(1.22) rotate(-6deg)'},{transform:'scale(.12) rotate(10deg)',opacity:0}],245)));
      const drops=collapse(found);draw();
      const pitch=board.children[side].offsetTop-board.children[0].offsetTop;
      await Promise.all(drops.map(([i,rows])=>motion(i,[
        {transform:'translateY(-'+rows*pitch+'px)',opacity:.55},
        {offset:.72,transform:'translateY(3px) scale(1.05,.94)',opacity:1},
        {offset:.88,transform:'translateY(-2px)'},{transform:'none'}
      ],230+Math.min(rows,4)*38,{easing:'cubic-bezier(.33,.04,.62,1)',delay:i%side*10,fill:'backwards'})));
      found=matches();cascades++;
    }
    await lampFlight;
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
  lights=0;selected=null;ticket.hidden=true;play.hidden=false;fillBoard();draw();deal();save();
  statusLine.textContent='Собери три одинаковые игрушки в ряд.';board.children[0].focus();idleHint();
};
restore();
if(!pieces.length || matches().size || !nextMove()) fillBoard();
draw();
if(lights===goal) finish(false);else {deal();idleHint();}
