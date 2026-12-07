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
function spark(position, frames, duration, color, size, shape='spark', delay=0) {
  if(reduced.matches || !effectLayer.animate) return Promise.resolve();
  const dot=document.createElement('i');
  dot.className=shape;
  Object.assign(dot.style,{left:position.x+'px',top:position.y+'px',width:size+'px',height:size+'px',backgroundColor:color});
  effectLayer.append(dot);
  return animate(dot,frames,{duration,delay,fill:'backwards',easing:'ease-out'}).finally(()=>dot.remove());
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
function explode(i, cascade) {
  if(reduced.matches) return;
  const tile=board.children[i], img=tile.firstChild;
  const position=center(tile), size=img.getBoundingClientRect().width;
  burst(position, cascade ? 11 : 8, size*(cascade ? 1.65 : 1.25));
  void spark(position,[
    {transform:'translate(-50%,-50%) scale(.25)',opacity:.95},
    {transform:'translate(-50%,-50%) scale(1.7)',opacity:0}
  ],430,'transparent',size,'ring');
  // Each shard keeps its own quarter of the actual illustration.
  const cuts=['polygon(0 0,58% 0,47% 54%,0 42%)','polygon(58% 0,100% 0,100% 48%,47% 54%)',
    'polygon(0 42%,47% 54%,61% 100%,0 100%)','polygon(47% 54%,100% 48%,100% 100%,61% 100%)'];
  cuts.forEach((cut,n)=>{
    const shard=document.createElement('i');
    shard.className='shard';
    Object.assign(shard.style,{left:(position.x-size/2)+'px',top:(position.y-size/2)+'px',
      width:size+'px',height:size+'px',backgroundImage:'url("'+img.src+'")',clipPath:cut});
    effectLayer.append(shard);
    const dx=(n%2?1:-1)*size*(.32+Math.random()*.32);
    const dy=(n<2?-1.1:.35)*size, spin=(n%2?1:-1)*48;
    void animate(shard,[{transform:'none',opacity:1},
      {offset:.56,transform:'translate('+dx+'px,'+dy+'px) rotate('+spin+'deg)',opacity:1},
      {transform:'translate('+dx*1.35+'px,'+(dy+size*.7)+'px) rotate('+spin*2+'deg) scale(.35)',opacity:0}],
      {duration:500,easing:'ease-out'}).finally(()=>shard.remove());
  });
}
async function lightUp(i) {
  const lamp=document.querySelector('#lights').children[lights];
  const start=center(board.children[i]),end=center(lamp);
  const x=end.x-start.x,y=end.y-start.y;
  // A curved flight with a tapering trail of gold dust.
  const path=Array.from({length:13},(_,step)=>{
    const t=step/12,arc=Math.sin(Math.PI*t);
    return {transform:'translate('+(x*t-arc*30)+'px,'+(y*t-arc*37)+'px) scale('+(.7+arc*.45)+')',opacity:1};
  });
  for(let n=1;n<=6;n++) void spark(start,path,540,'#ffe9a5',12-n,'ember',n*17);
  await spark(start,path,540,'#fff6c1',15,'ember');
  lights++;draw();burst(end,12,30);
  void animate(document.querySelector('#counter'),[{transform:'translateY(5px) scale(.85)',opacity:.4},
    {offset:.55,transform:'translateY(-2px) scale(1.2)',opacity:1},{transform:'none'}],{duration:330});
  await animate(lamp,[{transform:'scale(1)'},{transform:'scale(1.55)'},{transform:'scale(1)'}],{duration:270});
}
const ambienceButton=document.querySelector('#ambience');
function setAmbience(paused) {
  document.documentElement.classList.toggle('still',paused);
  const label=paused?'Включить фоновые анимации':'Приостановить фоновые анимации';
  ambienceButton.textContent=paused?'▶':'Ⅱ';
  ambienceButton.title=label;ambienceButton.setAttribute('aria-label',label);
}
try {setAmbience(localStorage.getItem('dp-stage-paused')==='1');} catch {}
ambienceButton.onclick=()=>{
  const paused=!document.documentElement.classList.contains('still');
  setAmbience(paused);
  try {localStorage.setItem('dp-stage-paused',paused?'1':'0');} catch {}
};
const snow=document.querySelector('.snow');
for(let n=0;n<23;n++) {
  const flake=document.createElement('i');
  flake.textContent=n%4===0?'❄':'•';
  flake.style.left=(n*43%99)+'%';flake.style.fontSize=(7+n%9)+'px';
  flake.style.setProperty('--period',(4+n%5)+'s');
  flake.style.setProperty('--phase',(-n*.83)+'s');
  snow.append(flake);
}
function openCurtains() {
  document.querySelectorAll('.curtains i').forEach((panel,index)=>{
    const dir=index ? 1 : -1;
    void animate(panel,[{transform:'translateX(0)'},{offset:.2,transform:'translateX('+dir*4+'%)'},
      {transform:'translateX('+dir*104+'%)'}],{duration:900,easing:'cubic-bezier(.4,0,.2,1)'});
  });
}
function scoreRibbon(cells,depth) {
  if(reduced.matches) return;
  const mid=cells[Math.floor(cells.length/2)], pos=center(board.children[mid]);
  const box=board.getBoundingClientRect();
  const badge=document.createElement('b');
  badge.className='combo';
  badge.textContent=depth?'Каскад ×'+(depth+1):'Собрано: '+cells.length;
  badge.style.left=Math.max(box.left+67,Math.min(box.right-67,pos.x))+'px';
  badge.style.top=Math.max(box.top+65,pos.y-18)+'px';effectLayer.append(badge);
  void animate(badge,[{transform:'translate(-50%,0) rotate(-8deg) scale(.5)',opacity:0},
    {offset:.22,transform:'translate(-50%,-55%) rotate(2deg) scale(1.12)',opacity:1},
    {offset:.67,transform:'translate(-50%,-76%) scale(1)',opacity:1},
    {transform:'translate(-50%,-145%) scale(.94)',opacity:0}],{duration:840}).finally(()=>badge.remove());
  // A diagonal ripple runs away from the toys that just burst.
  for(let i=0;i<board.children.length;i++) {
    const distance=Math.abs(i%side-mid%side)+Math.abs(Math.floor(i/side)-Math.floor(mid/side));
    const cell=board.children[i];
    cell.style.setProperty('--ripple-delay',(distance*36)+'ms');
    cell.classList.remove('ripple');
  }
  void board.offsetWidth;
  for(const cell of board.children)cell.classList.add('ripple');
}
function fireworks() {
  if(reduced.matches) return;
  const rect=ticket.getBoundingClientRect();
  for(let shell=0;shell<3;shell++) {
    const x=rect.left+rect.width*[.18,.82,.50][shell],y=rect.top+[92,110,65][shell];
    const fuse=270,delay=shell*220;
    const rise=82+shell*9;
    void spark({x,y:y+rise},[{opacity:0,transform:'translateY(0)'},{offset:.2,opacity:1},
      {opacity:.85,transform:'translateY(-'+rise+'px)'}],fuse,'#ffb341',9,'comet',delay);
    for(let n=0;n<16;n++) {
      const angle=n*Math.PI/8,dx=Math.cos(angle)*rect.width*.19,dy=Math.sin(angle)*rect.width*.19;
      void spark({x,y},[{opacity:0,transform:'scale(.1)'},{offset:.12,opacity:1},
        {offset:.65,transform:'translate('+dx+'px,'+dy+'px) rotate(45deg)',opacity:1},
        {transform:'translate('+dx*1.11+'px,'+(dy+18)+'px) scale(.2)',opacity:0}],
        620,inks[n%4],6+n%3,'spark',fuse+delay);
    }
  }
}
function deal() {
  if(reduced.matches) return;
  openCurtains();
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
  fireworks();
  const r=ticket.getBoundingClientRect();
  for(let i=0;i<34;i++) {
    const p={x:r.left+Math.random()*r.width,y:r.top+Math.random()*40};
    const drift=(Math.random()-.5)*130,fall=85+Math.random()*175;
    void spark(p,[{opacity:0,transform:'translateY(-15px) rotate(0deg)'},{offset:.12,opacity:1},
      {opacity:0,transform:'translate('+drift+'px,'+fall+'px) rotate('+((i%2?1:-1)*260)+'deg)'}],
      700+Math.random()*650,inks[i%4],5+Math.random()*6);
  }
}
async function turnPage(outgoing,incoming) {
  const panel=outgoing.parentElement;
  const direction=outgoing===play ? 1 : -1;
  panel.classList.add('turning');
  outgoing.inert=true;incoming.inert=true;incoming.hidden=false;
  try {
    await Promise.all([
      animate(outgoing,[{transform:'none',opacity:1},
        {offset:.6,opacity:.9},{transform:'rotateY('+(-83*direction)+'deg) translateX(-3%)',opacity:0}],
        {duration:490,easing:'ease-in',fill:'both'}),
      animate(incoming,[{transform:'translateX('+(15*direction)+'%) rotateY('+(65*direction)+'deg)',opacity:0},
        {offset:.26,opacity:.55},{transform:'none',opacity:1}],
        {delay:265,duration:520,easing:'cubic-bezier(.16,.76,.22,1)',fill:'backwards'})
    ]);
  } finally {
    outgoing.hidden=true;outgoing.inert=false;incoming.inert=false;
    outgoing.getAnimations().forEach(animation=>animation.cancel());
    panel.classList.remove('turning');
  }
}
async function finish(focus=true) {
  clearHint();
  if(!focus) {
    play.hidden=true;ticket.hidden=false;
    void animate(ticket,[{transform:'perspective(950px) rotateY(12deg) translateY(9px)',opacity:.15},
      {transform:'none',opacity:1}],{duration:480,easing:'ease-out'});
    return;
  }
  await turnPage(play,ticket);
  document.querySelector('#win-title').focus({preventScroll:true});celebrate();
}
async function tryMove(a,b) {
  if (busy || lights===goal || !adjacent(a,b)) return;
  busy=true;board.classList.add('moving');hintButton.disabled=true;select(null);clearHint();
  try {
    await slide(a,b);swap(a,b);draw();
    let found=matches();
    if (!found.size) {
      await slide(b,a);swap(a,b);draw();
      for(const i of [a,b])void motion(i,[{transform:'translateX(-4px)'},{transform:'translateX(3px)'},{transform:'none'}],190);
      statusLine.textContent='Ряд не сложился. Попробуй другую пару.';
      return;
    }
    let cascades=0;
    let lampFlight;
    while(found.size) {
      if(cascades) statusLine.textContent='Каскад ×'+(cascades+1)+'!';
      const cells=[...found];
      await Promise.all(cells.map(i=>motion(i,[{transform:'scale(1)'},{transform:'scale(1.19) rotate(-5deg)'}],145)));
      if(!cascades) lampFlight=lightUp(cells[Math.floor(cells.length/2)]);
      scoreRibbon(cells,cascades);
      cells.forEach(i=>explode(i,cascades));
      await Promise.all(cells.map(i=>motion(i,[{opacity:0},{opacity:0}],160)));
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
    if(lights===goal) await finish();
  } finally {board.classList.remove('moving');busy=false;hintButton.disabled=false;if(lights<goal) idleHint();}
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
  cell.style.setProperty('--beat',(-((i%side+Math.floor(i/side))*.38))+'s');
  const img=new Image();img.alt='';img.draggable=false;cell.append(img);board.append(cell);
  cell.onclick=()=>{if(skipClick){skipClick=false;return;}tap(i);};
  cell.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || busy) return;
    void motion(i,[{transform:'scale(1)'},{offset:.4,transform:'scale(.82) rotate(-5deg)'},{transform:'scale(1)'}],200);
    burst(center(cell),5,16);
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
document.querySelector('#replay').onclick=async()=>{
  if(busy) return;
  busy=true;lights=0;selected=null;fillBoard();draw();save();
  await turnPage(ticket,play);deal();busy=false;
  statusLine.textContent='Собери три одинаковые игрушки в ряд.';board.children[0].focus();idleHint();
};
restore();
if(!pieces.length || matches().size || !nextMove()) fillBoard();
draw();
if(lights===goal) finish(false);else {deal();idleHint();}
