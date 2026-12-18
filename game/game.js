'use strict';
// Starforge Duel — an original tactical card game. You vs Morgath, the Ash Warden.
const SUITS = { ember:{icon:'🔥',name:'Ember'}, tide:{icon:'🌊',name:'Tide'},
                thorn:{icon:'🌿',name:'Thorn'}, star:{icon:'✦',name:'Star'} };
// cost, damage, shield, heal, draw, burn, energy
const POOL = [
 ['Ember Lance','ember','🗡',1,4,0,0,0,0,0],['Cinder Volley','ember','☄',2,6,0,0,0,1,0],
 ['Magma Heart','ember','🌋',3,9,0,0,0,0,0],['Spark Trick','ember','✨',0,2,0,0,1,0,0],
 ['Tide Ward','tide','🛡',1,0,6,0,0,0,0],['Riptide','tide','🌀',2,5,3,0,0,0,0],
 ['Deep Current','tide','🐚',1,0,0,0,2,0,0],['Moonwell','tide','🌙',2,0,4,4,0,0,0],
 ['Thornlash','thorn','🌵',1,3,0,0,0,1,0],['Briar Wall','thorn','🧱',2,0,9,0,0,0,0],
 ['Verdant Gift','thorn','🍀',1,0,0,3,1,0,0],['Ancient Oak','thorn','🌳',3,4,8,2,0,0,0],
 ['Starfall','star','🌠',3,8,0,0,1,0,0],['Nova Shard','star','💎',1,3,2,0,0,0,0],
 ['Astral Surge','star','🔮',0,0,0,0,1,0,1],['Comet Prayer','star','☀',2,4,0,4,0,0,0],
].map(a=>({name:a[0],suit:a[1],art:a[2],cost:a[3],dmg:a[4],shield:a[5],heal:a[6],draw:a[7],burn:a[8],energy:a[9]}));
const text = c => [c.dmg&&`Deal ${c.dmg} damage`,c.shield&&`Gain ${c.shield} shield`,
  c.heal&&`Heal ${c.heal}`,c.draw&&`Draw ${c.draw}`,c.burn&&`Burn ${c.burn}`,c.energy&&`+${c.energy} energy`]
  .filter(Boolean).join('. ')+'.';

let seed = +(new URLSearchParams(location.search).get('seed')||Date.now()%100000);
const rnd = () => (seed = (seed*1103515245+12345)%2147483648) / 2147483648;
const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=(rnd()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]];} return a; };
const deck = () => shuffle([...POOL,...POOL.slice(0,8)].map(c=>({...c})));
const $ = id => document.getElementById(id);
let S, soundOn = true, audio = null;
function beep(f,d=.12,type='triangle'){ if(!soundOn) return;
  try{ audio ??= new (window.AudioContext||window.webkitAudioContext)();
    const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(.12,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);
    o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+d);}catch(e){} }

function newGame(){
  S = { turn:1, over:false, busy:false, comboUsed:false, suitsPlayed:{}, playedCount:0, damageDealt:0,
    hero:{hp:30,shield:0,burn:0,hand:[],deck:deck(),discard:[],energy:3,maxEnergy:3},
    foe :{hp:30,shield:0,burn:0,hand:[],deck:deck(),discard:[],energy:3,maxEnergy:3} };
  draw(S.hero,5); draw(S.foe,5);
  $('played').innerHTML=''; log('The duel begins. Morgath watches you over the ash.');
  banner('Play a card — match two of a suit in one turn for a Starforge combo!');
  render();
}
function draw(p,n){ for(let i=0;i<n && p.hand.length<7;i++){
  if(!p.deck.length){ p.deck=shuffle(p.discard); p.discard=[]; }
  if(p.deck.length) p.hand.push(p.deck.pop()); } }
function hurt(p,n){ const blocked=Math.min(p.shield,n); p.shield-=blocked; p.hp-=n-blocked; return n-blocked; }
function banner(t){ $('banner').textContent=t; }
function log(t){ $('log').textContent=t; }

function playCard(who, idx){
  const me=S[who], foe=S[who==='hero'?'foe':'hero'], c=me.hand[idx];
  if(!c || c.cost>me.energy || S.over) return false;
  me.hand.splice(idx,1); me.energy-=c.cost; me.discard.push(c);
  if(c.dmg){ const dealt=hurt(foe,c.dmg); if(who==='hero') S.damageDealt+=dealt; }
  me.shield+=c.shield; me.hp=Math.min(30,me.hp+c.heal); foe.burn+=c.burn; me.energy+=c.energy;
  draw(me,c.draw);
  showPlayed(c, who);
  beep(c.dmg?220:520,.14,c.dmg?'sawtooth':'triangle');
  log(`${who==='hero'?'You play':'Morgath plays'} ${c.name} — ${text(c)}`);
  if(who==='hero'){
    S.playedCount++; S.suitsPlayed[c.suit]=(S.suitsPlayed[c.suit]||0)+1;
    if(!S.comboUsed && S.suitsPlayed[c.suit]>=2){
      S.comboUsed=true; const dealt=hurt(foe,3); S.damageDealt+=dealt; draw(me,1);
      banner(`✦ STARFORGE COMBO! Two ${SUITS[c.suit].name} cards: +3 damage and draw 1 ✦`);
      beep(880,.25); beep(1320,.3);
    } else if (S.suitsPlayed[c.suit]===1 && !S.comboUsed)
      banner(`One ${SUITS[c.suit].name} card played — one more ${SUITS[c.suit].name} this turn triggers the Starforge combo!`);
    else banner('Keep going, or end your turn when your energy is spent.');
  }
  checkEnd(); render(); return true;
}
function showPlayed(c, who){
  const el=document.createElement('div');
  el.className='card playedCard '+c.suit;
  el.innerHTML=`<div class="cost">${c.cost}</div><h3>${c.name}</h3><div class="suit">${SUITS[c.suit].icon} ${SUITS[c.suit].name}</div><div class="art">${c.art}</div><p>${text(c)}</p>`;
  el.title = who==='hero' ? 'Played by you' : 'Played by Morgath';
  const box=$('played'); box.appendChild(el);
  while(box.children.length>4) box.removeChild(box.firstChild);
}
function checkEnd(){
  if(S.foe.hp<=0) end(true); else if(S.hero.hp<=0) end(false);
}
function end(won){
  if(S.over) return; S.over=true;
  const score = Math.max(0, S.damageDealt*10 + S.hero.hp*15 + (won?500:0) - S.turn*10);
  $('endSigil').textContent = won?'🏆':'💀';
  $('endTitle').textContent = won?'VICTORY':'DEFEAT';
  $('endText').textContent = won
    ? 'Morgath crumbles to ash and starlight. The forge is yours, Starforger!'
    : 'The ash closes over the table… but every Starforger rises again.';
  $('scoreBox').innerHTML = `Score <b>${score}</b> · Turns ${S.turn} · Cards played ${S.playedCount}<br>Damage dealt ${S.damageDealt} · Life remaining ${Math.max(0,S.hero.hp)}/30`;
  $('endOverlay').classList.remove('hidden');
  beep(won?784:160,.5); if(won){beep(988,.5);beep(1175,.6);}
  render();
}
function startTurn(who){
  const me=S[who];
  if(me.burn>0){ const dealt=hurt(me,me.burn);
    log(`${who==='hero'?'You burn':'Morgath burns'} for ${dealt}.`); me.burn=Math.max(0,me.burn-1);
    checkEnd(); if(S.over){render();return;} }
  me.maxEnergy=Math.min(3+Math.floor((S.turn-1)/2),6); me.energy=me.maxEnergy;
  draw(me,2);
}
function endTurn(){
  if(S.over||S.busy) return; S.busy=true; render();
  banner('Morgath takes his turn…');
  startTurn('foe');
  const step=()=>{
    if(S.over){S.busy=false;render();return;}
    // AI: prefer lethal / high damage, then defence when hurt, then value.
    let best=-1,bestScore=-1;
    S.foe.hand.forEach((c,i)=>{ if(c.cost>S.foe.energy) return;
      let v=c.dmg*2+c.burn*2.5+c.draw*2+c.energy*2+c.heal*(S.foe.hp<16?1.6:.5)+c.shield*(S.foe.hp<16?1.1:.55)-c.cost*.4;
      if(c.dmg>=S.hero.hp+S.hero.shield) v+=100;
      if(v>bestScore){bestScore=v;best=i;} });
    if(best<0){ finishAi(); return; }
    playCard('foe',best);
    setTimeout(step,750);
  };
  setTimeout(step,650);
  function finishAi(){
    S.turn++; S.comboUsed=false; S.suitsPlayed={};
    startTurn('hero'); S.busy=false;
    if(!S.over) banner(`Turn ${S.turn} — your move. Energy refilled, 2 cards drawn.`);
    render();
  }
}
function stats(p){ return `❤ ${Math.max(0,p.hp)}/30 life &nbsp;·&nbsp; 🛡 ${p.shield} shield` +
  (p.burn?` &nbsp;·&nbsp; 🔥 burn ${p.burn}`:'') + ` &nbsp;·&nbsp; 🃏 ${p.hand.length} cards`; }
function render(){
  if(!S) return;
  $('turnInfo').textContent=`Turn ${S.turn} · ${S.over?'Duel over':S.busy?"Morgath's move":'Your move'}`;
  $('foeHpBar').style.width=Math.max(0,S.foe.hp)/30*100+'%';
  $('heroHpBar').style.width=Math.max(0,S.hero.hp)/30*100+'%';
  $('foeStats').innerHTML=stats(S.foe); $('heroStats').innerHTML=stats(S.hero);
  $('foeDeck').textContent=S.foe.deck.length; $('heroDeck').textContent=S.hero.deck.length;
  $('heroDiscard').textContent=S.hero.discard.length;
  $('foeHand').innerHTML=S.foe.hand.map(()=>'<div class="mini">✦</div>').join('');
  $('energy').innerHTML=Array.from({length:S.hero.maxEnergy},(_,i)=>
    `<span class="${i<S.hero.energy?'':'off'}">⚡</span>`).join('')+` <small>${S.hero.energy}/${S.hero.maxEnergy}</small>`;
  $('endBtn').disabled=S.busy||S.over;
  $('hand').innerHTML='';
  S.hero.hand.forEach((c,i)=>{
    const el=document.createElement('div');
    const ok=!S.busy&&!S.over&&c.cost<=S.hero.energy;
    el.className='card '+c.suit+(ok?' playable':' unaffordable');
    el.innerHTML=`<div class="cost">${c.cost}</div><div class="key">${i+1}</div><h3>${c.name}</h3>
      <div class="suit">${SUITS[c.suit].icon} ${SUITS[c.suit].name}</div><div class="art">${c.art}</div><p>${text(c)}</p>`;
    el.onclick=()=>{ if(ok) playCard('hero',i); };
    $('hand').appendChild(el);
  });
}
$('startBtn').onclick=()=>{ $('overlay').classList.add('hidden'); beep(660,.2); };
$('againBtn').onclick=()=>{ $('endOverlay').classList.add('hidden'); newGame(); };
$('restartBtn').onclick=()=>{ $('endOverlay').classList.add('hidden'); $('overlay').classList.add('hidden'); newGame(); };
$('endBtn').onclick=endTurn;
$('rulesBtn').onclick=()=>$('rules').classList.remove('hidden');
$('closeRules').onclick=()=>$('rules').classList.add('hidden');
$('soundBtn').onclick=e=>{ soundOn=!soundOn; e.target.textContent='Sound: '+(soundOn?'on':'off'); };
addEventListener('keydown',e=>{
  if(!$('overlay').classList.contains('hidden')&&(e.key==='Enter'||e.key===' ')) $('startBtn').click();
  else if(e.key>='1'&&e.key<='7'&&!S.busy) playCard('hero',+e.key-1);
  else if(e.key.toLowerCase()==='e') endTurn();
  else if(e.key.toLowerCase()==='r') $('restartBtn').click();
});
newGame();
// Screenshot states: real renders of this same code (?shot=play|win|loss)
const shot=new URLSearchParams(location.search).get('shot');
if(shot==='play'||shot==='win'||shot==='loss'){
  $('overlay').classList.add('hidden');
  S.turn=4; S.hero.hp=shot==='loss'?4:22; S.hero.shield=5; S.foe.hp=shot==='win'?3:17; S.foe.shield=3; S.foe.burn=1;
  S.hero.energy=4; S.hero.maxEnergy=4; S.hero.deck.splice(0,7); S.foe.deck.splice(0,6);
  const picks=['Cinder Volley','Tide Ward','Starfall','Verdant Gift','Ember Lance','Astral Surge'];
  S.hero.hand=picks.map(n=>({...POOL.find(c=>c.name===n)}));
  showPlayed(POOL.find(c=>c.name==='Thornlash'),'foe');
  showPlayed(POOL.find(c=>c.name==='Nova Shard'),'hero');
  banner('✦ STARFORGE COMBO ready — play a second Ember card for +3 damage and a draw ✦');
  log('You play Nova Shard — Deal 3 damage. Gain 2 shield.');
  if(shot==='win'){ S.damageDealt=31; S.playedCount=11; hurt(S.foe,99); end(true); }
  if(shot==='loss'){ S.damageDealt=18; S.playedCount=10; hurt(S.hero,99); end(false); }
  render();
}
