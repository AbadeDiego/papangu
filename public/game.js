/* ============================================================
   PAPANGU — protótipo jogável single-player
   Fase 1: escolher máscara numa galeria de opções prontas
   Fase 2: esconder-se dançando no meio do bloco, fugindo de
           caçadores de IA, arriscando peraltagens por pontos.
   ============================================================ */

// ---------- pré-carregamento de assets de arte (máscaras + figuras do bloco) ----------
const ASSETS = { masks:[], crowd:[], player:{}, bg:{}, ready:false, playerReady:false };
const NUM_MASK_ASSETS = 18;
const NUM_CROWD_ASSETS = 8;
const PLAYER_ANIMS = { idle:6, walk:8, run:7, jump:6, action:6 };
const BG_NAMES = ['rua_dia','sertao','praca_noite'];
function loadImg(src){
  return new Promise(res => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}
async function preloadAssets(){
  const maskP = [];
  for(let i=0;i<NUM_MASK_ASSETS;i++) maskP.push(loadImg(`assets/masks/mask_${String(i).padStart(2,'0')}.png`));
  const crowdP = [];
  for(let i=0;i<NUM_CROWD_ASSETS;i++) crowdP.push(loadImg(`assets/crowd/crowd_${String(i).padStart(2,'0')}.png`));
  ASSETS.masks = await Promise.all(maskP);
  ASSETS.crowd = await Promise.all(crowdP);
  ASSETS.ready = ASSETS.masks.some(Boolean) && ASSETS.crowd.some(Boolean);
  // quadros de animação do jogador
  for(const [anim,count] of Object.entries(PLAYER_ANIMS)){
    const frames = [];
    for(let i=0;i<count;i++) frames.push(loadImg(`assets/player/${anim}_${String(i).padStart(2,'0')}.png`));
    ASSETS.player[anim] = await Promise.all(frames);
  }
  ASSETS.playerReady = (ASSETS.player.walk||[]).some(Boolean);
  // fundos panorâmicos
  for(const name of BG_NAMES){
    ASSETS.bg[name] = await loadImg(`assets/bg/${name}.png`);
  }
  if(typeof renderMaskGallery === 'function') renderMaskGallery();
}
preloadAssets();

// ---------- navegação de telas ----------
const screens = {
  title: document.getElementById('screen-title'),
  howto: document.getElementById('screen-howto'),
  mask: document.getElementById('screen-mask'),
  game: document.getElementById('screen-game'),
  end: document.getElementById('screen-end'),
};
function showScreen(name){
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

document.getElementById('btn-start').onclick = () => showScreen('mask');
document.getElementById('btn-howto').onclick = () => showScreen('howto');
document.getElementById('btn-howto-back').onclick = () => showScreen('title');
document.getElementById('btn-again').onclick = () => { showScreen('game'); startGamePhase(); };
document.getElementById('btn-new-mask').onclick = () => showScreen('mask');

// ============================================================
// FASE 1 — ESCOLHER MÁSCARA
// ============================================================
// cada opção reaproveita o mesmo sistema visual dos figurantes do bloco
// (formato + cor de destaque + padrão pintado), só que com curadoria fixa
// cada opção agora usa uma máscara de arte real (assets/masks). Os campos
// style/accent/pattern permanecem como fallback procedural caso a imagem
// não carregue, e como base da máscara do jogador no desenho da multidão.
const MASK_NAMES = [
  'Coroa de Penas','Riso Largo','Losango Real','Chapéu de Palha','Chifres de Ouro','Coroa Tribal',
  'Chama Vermelha','Sorriso Ocre','Face Partida','Olhar Fundo','Losango Azul','Bico Fino',
  'Estrela Terra','Dente de Ouro','Crista Real','Careta Alta','Penacho Vivo','Máscara do Mestre'
];
const FALLBACK_STYLE = [0,3,2,1,0,2, 3,0,3,1,2,1, 0,3,2,0,1,3];
const FALLBACK_ACCENT = ['#B5651D','#C0392B','#F2B705','#D9A15B','#F2B705','#8E44AD','#C0392B','#B5651D','#2E86DE','#1B1035','#2E86DE','#0FA895','#B5651D','#F2B705','#C0392B','#8E44AD','#0FA895','#B5651D'];
const FALLBACK_PATTERN = ['dots','band','petals','whiskers','band','dots','split','petals','split','dots','band','whiskers','petals','band','dots','split','petals','whiskers'];
const MASK_OPTIONS = [];
for(let i=0;i<NUM_MASK_ASSETS;i++){
  MASK_OPTIONS.push({
    name: MASK_NAMES[i] || ('Máscara '+(i+1)),
    assetIndex: i,
    style: FALLBACK_STYLE[i], accent: FALLBACK_ACCENT[i], pattern: FALLBACK_PATTERN[i],
    hasMustache: (i%4===2)
  });
}
let selectedMaskIndex = 0;
let chosenMask = MASK_OPTIONS[0];

function renderMaskGallery(){
  const wrap = document.getElementById('mask-gallery');
  if(!wrap) return;
  wrap.innerHTML = '';
  MASK_OPTIONS.forEach((opt,i) => {
    const card = document.createElement('div');
    card.className = 'mask-card' + (i === selectedMaskIndex ? ' selected' : '');

    const art = ASSETS.masks[opt.assetIndex];
    if(art){
      const imgEl = document.createElement('div');
      imgEl.className = 'mask-card-art';
      imgEl.style.backgroundImage = `url(assets/masks/mask_${String(opt.assetIndex).padStart(2,'0')}.png)`;
      card.appendChild(imgEl);
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 120; canvas.height = 148;
      const ctx = canvas.getContext('2d');
      ctx.save(); ctx.translate(60,80);
      drawProceduralMask(ctx, 46, opt.style, opt.accent, opt.pattern, false, opt.hasMustache);
      ctx.restore();
      card.appendChild(canvas);
    }

    const label = document.createElement('div');
    label.className = 'mask-card-name';
    label.textContent = opt.name;
    card.appendChild(label);

    card.onclick = () => {
      selectedMaskIndex = i;
      chosenMask = opt;
      document.querySelectorAll('.mask-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
    };
    wrap.appendChild(card);
  });
}
renderMaskGallery();

document.getElementById('btn-mask-done').onclick = () => {
  showScreen('game');
  startGamePhase();
};

// ============================================================
// FASE 2 — O BLOCO: disfarce, observação, movimento e risco
// ============================================================

// ---------- canvas, util genérico ----------
const gameCanvas = document.getElementById('game-canvas');
const gctx = gameCanvas.getContext('2d');
let W, H;
function resizeCanvas(){
  W = gameCanvas.width = gameCanvas.clientWidth * devicePixelRatio;
  H = gameCanvas.height = gameCanvas.clientHeight * devicePixelRatio;
}
window.addEventListener('resize', () => { if(screens.game.classList.contains('active')) resizeCanvas(); });

function rand(a,b){ return a + Math.random()*(b-a); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function dist(a,b){ return Math.hypot(a.x-b.x,a.y-b.y); }
function angleDiff(a,b){ let d=a-b; while(d>Math.PI)d-=Math.PI*2; while(d<-Math.PI)d+=Math.PI*2; return d; }
function shade(hex, amt){
  const n = parseInt(hex.slice(1),16);
  let r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  r=clamp(Math.round(r+255*amt),0,255); g=clamp(Math.round(g+255*amt),0,255); b=clamp(Math.round(b+255*amt),0,255);
  return `rgb(${r},${g},${b})`;
}
function shuffle(arr){ return [...arr].sort(()=>Math.random()-0.5); }

// ---------- áudio sintetizado (sem arquivos externos) ----------
let audioCtx = null;
function ensureAudio(){ if(!audioCtx){ try{ audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } }

// ---------- música de fundo ----------
// Toca em loop assets/audio/bloco.mp3 durante a partida, com fade suave.
let bgMusic = null;
let bgMusicFade = null;
let bgTargetVol = 0.4;
let musicMuted = false;
function initBackgroundMusic(){
  if(bgMusic!==null) return;
  const audio = new Audio();
  audio.loop = true; audio.volume = 0; audio.preload = 'auto';
  audio.src = 'assets/audio/bloco.mp3';
  audio.addEventListener('error', () => { bgMusic = false; });
  bgMusic = audio;
}
function fadeMusicTo(target, ms){
  if(!bgMusic || !bgMusic.play) return;
  if(bgMusicFade) clearInterval(bgMusicFade);
  const start = bgMusic.volume;
  const steps = Math.max(1, Math.round((ms||600)/40));
  let i = 0;
  bgMusicFade = setInterval(() => {
    i++;
    const v = start + (target-start)*(i/steps);
    try{ bgMusic.volume = clamp(v,0,1); }catch(e){}
    if(i>=steps){
      clearInterval(bgMusicFade); bgMusicFade=null;
      if(target<=0 && bgMusic.pause){ try{ bgMusic.pause(); }catch(e){} }
    }
  }, 40);
}
function playBackgroundMusic(){
  if(!bgMusic) initBackgroundMusic();
  if(bgMusic && bgMusic.play && !musicMuted){
    const p = bgMusic.play();
    if(p && p.catch) p.catch(()=>{}); // autoplay pode ser bloqueado até um gesto
    fadeMusicTo(bgTargetVol, 800);
  }
}
function stopBackgroundMusic(){
  if(bgMusic && bgMusic.pause){ fadeMusicTo(0, 500); }
}
function toggleMusicMute(){
  musicMuted = !musicMuted;
  if(musicMuted){ fadeMusicTo(0, 250); }
  else if(running){ playBackgroundMusic(); }
  const btn = document.getElementById('btn-mute');
  if(btn) btn.textContent = musicMuted ? '🔇' : '🔊';
  return musicMuted;
}
// destrava o autoplay no primeiro gesto do usuário (política dos navegadores)
function unlockAudioOnce(){
  ensureAudio();
  if(bgMusic && running && !musicMuted && bgMusic.paused){ playBackgroundMusic(); }
}
window.addEventListener('pointerdown', unlockAudioOnce, { once:false });
window.addEventListener('keydown', unlockAudioOnce, { once:false });

function beep(freq,dur,type,vol,delay){
  if(!audioCtx) return;
  type=type||'sine'; vol=vol||0.16; delay=delay||0;
  const t0=audioCtx.currentTime+delay;
  const osc=audioCtx.createOscillator(), gain=audioCtx.createGain();
  osc.type=type; osc.frequency.setValueAtTime(freq,t0);
  gain.gain.setValueAtTime(0,t0);
  gain.gain.linearRampToValueAtTime(vol,t0+0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(t0); osc.stop(t0+dur+0.03);
}
function sfx(name){
  if(!audioCtx) return;
  switch(name){
    case 'stepEnter': beep(520,0.12,'sine',0.15); break;
    case 'stepExit': beep(330,0.10,'sine',0.13); break;
    case 'suspicionHigh': beep(210,0.16,'sawtooth',0.09); break;
    case 'peraltagemReady': beep(720,0.08,'square',0.10); break;
    case 'peraltagemDone': beep(880,0.09,'sine',0.15); beep(1180,0.12,'sine',0.13,0.09); break;
    case 'pointsConfirmed': beep(660,0.08,'sine',0.14); beep(990,0.14,'sine',0.14,0.08); break;
    case 'accuseWrong': beep(150,0.20,'sawtooth',0.16); break;
    case 'accuseCorrect': beep(120,0.32,'square',0.19); break;
    case 'hunterRevealed': beep(980,0.06,'square',0.11); beep(700,0.08,'square',0.10,0.06); break;
    case 'segmentChange': beep(440,0.10,'triangle',0.13); beep(660,0.12,'triangle',0.12,0.10); break;
    case 'beatChange': beep(300,0.10,'triangle',0.13); break;
    case 'win': [523,659,784,1046].forEach((f,i)=>beep(f,0.15,'sine',0.15,i*0.11)); break;
    case 'lose': [400,340,260].forEach((f,i)=>beep(f,0.20,'sawtooth',0.13,i*0.14)); break;
  }
}

// ---------- dificuldade (arquitetura pronta para 3 níveis; só "normal" está em uso) ----------
const DIFFICULTY = {
  easy:   { visionRange:130, visionAngle:0.55, suspicionRiseMult:0.7, suspicionDecayMult:1.4, errorChance:0.30, memoryDecay:0.030, followDuration:4.2, boldnessGoal:110, eventIntensity:0.8 },
  normal: { visionRange:165, visionAngle:0.62, suspicionRiseMult:1.0, suspicionDecayMult:1.0, errorChance:0.18, memoryDecay:0.018, followDuration:3.2, boldnessGoal:150, eventIntensity:1.0 },
  hard:   { visionRange:205, visionAngle:0.70, suspicionRiseMult:1.3, suspicionDecayMult:0.75, errorChance:0.08, memoryDecay:0.008, followDuration:2.4, boldnessGoal:190, eventIntensity:1.3 },
};
let DIFF = DIFFICULTY.normal; // único nível ligado ao fluxo nesta etapa, por pedido do documento

// ---------- constantes da partida ----------
const MATCH_LENGTH = 300; // 5 minutos
const NUM_BOTS = 32;
const NUM_HUNTERS = 2;
const NUM_GROUPS = 7;
const SELECT_THRESHOLD = 52;
const HUNTER_ACCUSATIONS = 3;
const DISGUISE_START = 2;

// trechos do percurso — "esquina", "rua estreita" e "praça" são os FORMATOS estruturais;
// os demais eventos (abaixo) são sorteados por cima desses formatos
const ROUTE_SEGMENTS = [
  { kind:'street', dur:30, label:'Entrada do bloco' },
  { kind:'street', dur:45, label:'Rua principal'    },
  { kind:'narrow', dur:45, label:'Rua estreita'     },
  { kind:'corner', dur:30, label:'Esquina'          },
  { kind:'plaza',  dur:60, label:'Praça aberta'     },
  { kind:'street', dur:30, label:'Rua principal'    },
  { kind:'corner', dur:30, label:'Esquina'          },
  { kind:'plaza',  dur:30, label:'Aperto final'     },
];

const PERALTAGEM_POOL = [
  { type:'poke',           name:'Cutucar o caçador' },
  { type:'crossVision',    name:'Atravessar o olhar dele' },
  { type:'lingerNearby',   name:'Dançar coladinho nele' },
  { type:'fetchObject',    name:'Pegar um objeto por perto' },
  { type:'approachReturn', name:'Chegar perto e voltar' },
  { type:'swapWithBot',    name:'Trocar figurinha por perto dele' },
];

const EVENT_POOL = ['newMaskers','confetti','beatChange','split','suddenStop'];
const EVENT_LABELS = {
  newMaskers:'Novos mascarados entram no bloco!',
  confetti:'Explosão de confetes!',
  beatChange:'A batida mudou!',
  split:'O bloco se divide!',
  suddenStop:'Parada repentina!',
};

function segmentParams(kind){
  switch(kind){
    case 'narrow': return { xMin:0.30, xMax:0.70, density:0.7 };
    case 'plaza':  return { xMin:0.05, xMax:0.95, density:0.55 };
    case 'corner': return { xMin:0.14, xMax:0.86, density:0.85 };
    default:       return { xMin:0.08, xMax:0.92, density:1.0 }; // street
  }
}

// ---------- estado global da partida ----------
let player, bots, hunters, groups;
let running=false, paused=false, elapsed=0, lastT=null;
let confirmed=0, boldnessAtRisk=0, bestMultiplier=1, boldnessGoal=150;
let activePeraltagens=[], activeEvents=[], eventLog=[];
let segIndex=0, segT=0, segCum=[];
let confettiEventTimer=0, beatChangeTimer=0, beatChangeFactor=1, stopTimer=0, splitTimer=0;
let stats={};
let toastTimer=0;

document.getElementById('btn-resume').onclick = () => togglePause(true);
document.getElementById('btn-quit').onclick = () => {
  paused=false; running=false;
  stopBackgroundMusic();
  document.getElementById('pause-overlay').classList.remove('show');
  showScreen('title');
};
const muteBtn = document.getElementById('btn-mute');
if(muteBtn) muteBtn.onclick = () => toggleMusicMute();

function togglePause(forceOff){
  if(!running) return;
  paused = forceOff===true ? false : !paused;
  document.getElementById('pause-overlay').classList.toggle('show', paused);
  if(paused){ fadeMusicTo(0, 300); }
  else { lastT=null; if(!musicMuted) playBackgroundMusic(); }
}

// ---------- entrada ----------
let keys = {};
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if(k === ' '){ e.preventDefault(); if(!e.repeat) toggleStep(); }
  if(k === 'e' && !e.repeat) tryPeraltagemPress();
  if((k === 'k' || k === 'j') && !e.repeat) tryJump();
  if(k === 'm' && !e.repeat) toggleMusicMute();
  if(k === 'escape' && !e.repeat) togglePause();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

// ---------- início da partida ----------
function startGamePhase(){
  resizeCanvas();
  ensureAudio();

  DIFF = DIFFICULTY.normal;
  boldnessGoal = DIFF.boldnessGoal;

  const ribbonPalette = ['#E8368F','#F2B705','#0FA895','#2E86DE','#C0392B','#F3ECDA','#2E5E3F','#7A3FA0'];
  function pickRibbons(){ return shuffle(ribbonPalette).slice(0,3); }
  const skinTones = ['#8D5524','#C68642','#E0AC69','#F1C27D','#A9673F'];
  function pickSkin(){ return skinTones[Math.floor(Math.random()*skinTones.length)]; }
  const maskAccents = ['#1B1035','#C0392B','#2E86DE','#0FA895','#F2B705','#8E44AD','#2E5E3F','#B5651D'];
  const facePatterns = ['split','band','dots','whiskers','petals'];
  const HAT_TYPES = ['cone','brim','cap','fedora','none'];
  const hatColors = ['#D9A15B','#8B3A3A','#3D5A80','#5C7A4A','#B5651D','#F3ECDA'];
  function pickHat(){
    const type = HAT_TYPES[Math.floor(Math.random()*HAT_TYPES.length)];
    return { hat:type, hatColor:hatColors[Math.floor(Math.random()*hatColors.length)], hatAccent:maskAccents[Math.floor(Math.random()*maskAccents.length)] };
  }

  // ---- grupos ----
  groups = [];
  for(let i=0;i<NUM_GROUPS;i++){
    groups.push({ id:i, cx:W/2, cy:H/2, wanderAngle:Math.random()*Math.PI*2, wanderTimer:rand(1.5,3.5), phase:Math.random()*10 });
  }

  // ---- jogador ----
  player = {
    isPlayer:true, id:'player', x:W/2, y:H/2, facing:1, dancePhase:Math.random()*10, moving:false,
    ribbons:pickRibbons(), skin:pickSkin(), ...pickHat(), crowdIndex:Math.floor(Math.random()*NUM_CROWD_ASSETS),
    maskStyle:chosenMask.style, maskAccent:chosenMask.accent, facePattern:chosenMask.pattern, hasMustache:!!chosenMask.hasMustache,
    suspicion:0, inStep:false, groupId:0, _offX:0, _offY:0,
    lastMoveDir:{x:0,y:1}, recentPos:[], stationaryTimer:0,
    disguiseLeft:DISGUISE_START, actionLock:0, flourishTimer:0, criticalFlag:false,
    anim:'idle', animFrame:0, animTimer:0, jumpTimer:0
  };

  // ---- figurantes do bloco ----
  bots = [];
  for(let i=0;i<NUM_BOTS;i++){
    bots.push({
      id:'bot'+i, isPlayer:false, isHunter:false,
      x:0, y:0, baseX:0, baseY:0, phase:Math.random()*10, speed:rand(0.6,1.4),
      hue:['#E8368F','#F2B705','#0FA895','#2E86DE','#C0392B','#8E44AD'][i%6],
      ribbons:pickRibbons(), skin:pickSkin(), ...pickHat(), crowdIndex:i%NUM_CROWD_ASSETS,
      maskStyle:i%4, maskAccent:maskAccents[Math.floor(Math.random()*maskAccents.length)],
      facePattern:facePatterns[Math.floor(Math.random()*facePatterns.length)], hasMustache:Math.random()<0.4,
      facing:Math.random()<0.5?1:-1,
      groupId:i%NUM_GROUPS, offsetX:rand(-45,45), offsetY:rand(-30,30), regroupTimer:rand(4,9),
      suspicion:0, lastMoveDir:{x:0,y:1}, recentPos:[], stationaryTimer:0,
      startledTimer:0, lookTimer:0
    });
  }

  // ---- caçadores: aparência sorteada do MESMO conjunto do bloco, sem manto preto/vermelho ----
  hunters = [];
  for(let i=0;i<NUM_HUNTERS;i++){
    hunters.push({
      id:'hunter'+i, isHunter:true, x:0, y:0, facing:1, stepPhase:Math.random()*10, facingAngle:0,
      hue:['#E8368F','#F2B705','#0FA895','#2E86DE','#C0392B','#8E44AD'][Math.floor(Math.random()*6)],
      ribbons:pickRibbons(), skin:pickSkin(), ...pickHat(), crowdIndex:Math.floor(Math.random()*NUM_CROWD_ASSETS),
      maskStyle:Math.floor(Math.random()*4), maskAccent:maskAccents[Math.floor(Math.random()*maskAccents.length)],
      facePattern:facePatterns[Math.floor(Math.random()*facePatterns.length)], hasMustache:Math.random()<0.4,
      state:'patrol', stateTimer:rand(2,4), target:null, followGood:0,
      accusationsLeft:HUNTER_ACCUSATIONS, visionRange:DIFF.visionRange, visionAngle:DIFF.visionAngle,
      patrolTarget:{x:W/2,y:H/2}, memory:{}
    });
  }

  // ---- percurso ----
  segIndex = 0; segT = 0;
  segCum = []; let acc=0;
  ROUTE_SEGMENTS.forEach(s => { segCum.push(acc); acc += s.dur; });

  resetGroupPositions();
  bots.forEach(b => placeBotInGroup(b));
  hunters.forEach(h => { h.x = rand(W*0.2,W*0.8); h.y = rand(H*0.35,H*0.75); h.patrolTarget = randomPatrolPoint(); });

  // ---- peraltagens sorteadas (2 a 3) ----
  const count = 2 + (Math.random()<0.5?1:0);
  activePeraltagens = shuffle(PERALTAGEM_POOL).slice(0,count).map(p => ({ ...p, state:'locked', cooldown:0, doneCount:0 }));

  // ---- eventos de percurso sorteados (2 a 3, dos 5 transientes) ----
  const evCount = 2 + (Math.random()<0.5?1:0);
  const chosenEvents = shuffle(EVENT_POOL).slice(0,evCount);
  activeEvents = chosenEvents.map((type,i) => ({ type, t: MATCH_LENGTH*(0.22 + i*0.27 + rand(-0.03,0.03)), fired:false }));

  confirmed=0; boldnessAtRisk=0; bestMultiplier=1;
  confettiEventTimer=0; beatChangeTimer=0; beatChangeFactor=1; stopTimer=0; splitTimer=0;
  stats = { peraltagensDone:0, wrongAccusations:0, correctAccusations:0, criticalSuspicionCount:0, stepTime:0 };

  elapsed=0; running=true; paused=false; lastT=null;
  toastTimer=0;

  buildScenery(currentSegment().kind);
  buildPeraltagemObjectivesUI();
  buildDisguiseIconsUI();
  updateHUD();
  playBackgroundMusic();
  requestAnimationFrame(loop);
}

function currentSegment(){ return ROUTE_SEGMENTS[Math.min(segIndex, ROUTE_SEGMENTS.length-1)]; }
function currentSegmentBand(){ return segmentParams(currentSegment().kind); }

function resetGroupPositions(){
  const band = currentSegmentBand();
  groups.forEach(g => {
    g.cx = rand(W*band.xMin+40, W*band.xMax-40);
    g.cy = rand(H*0.34, H*0.82);
    g.wanderAngle = Math.random()*Math.PI*2;
    g.wanderTimer = rand(2,4);
  });
}
function placeBotInGroup(b){
  const g = groups[b.groupId];
  b.baseX = g.cx + b.offsetX; b.baseY = g.cy + b.offsetY;
  b.x = b.baseX; b.y = b.baseY;
}
function randomPatrolPoint(){
  const band = currentSegmentBand();
  return { x: rand(W*band.xMin+30,W*band.xMax-30), y: rand(H*0.32,H*0.85) };
}
function groupCentroid(){
  let sx=0,sy=0; groups.forEach(g=>{sx+=g.cx;sy+=g.cy;});
  return { x:sx/groups.length, y:sy/groups.length };
}
function allTrackable(){ return [player, ...bots]; }

// ---------- HUD: construção de listas ----------
function buildPeraltagemObjectivesUI(){
  const wrap = document.getElementById('peraltagem-objectives');
  wrap.innerHTML = '';
  activePeraltagens.forEach((p,i) => {
    const el = document.createElement('div');
    el.className = 'peraltagem-obj';
    el.id = 'p-obj-'+i;
    el.innerHTML = `<span class="dot"></span><span>${p.name}</span>`;
    wrap.appendChild(el);
  });
}
function refreshPeraltagemObjectivesUI(){
  activePeraltagens.forEach((p,i) => {
    const el = document.getElementById('p-obj-'+i);
    if(!el) return;
    el.classList.toggle('ready', p.state==='ready'||p.state==='armed');
    el.classList.toggle('done', p.state==='done');
  });
}
function buildDisguiseIconsUI(){
  const wrap = document.getElementById('disguise-icons');
  wrap.innerHTML = '';
  for(let i=0;i<DISGUISE_START;i++){
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 40 48');
    svg.setAttribute('class','disguise-icon');
    svg.innerHTML = `<path d="M20 2 C31 2 36 12 36 24 C36 36 29 46 20 46 C11 46 4 36 4 24 C4 12 9 2 20 2 Z" fill="#F3ECDA" stroke="#1B1035" stroke-width="2"/>`;
    wrap.appendChild(svg);
  }
}
function refreshDisguiseIconsUI(){
  const icons = document.querySelectorAll('.disguise-icon');
  icons.forEach((el,i) => el.classList.toggle('spent', i >= player.disguiseLeft));
}
function showToast(text, ms){
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  toastTimer = (ms||1800)/1000;
}

// ---------- cenário: prédios, serpentinas, calçamento e adereços (por trecho) ----------
let buildings=[], streamers=[], fabricBands=[], stones=[], props=[], confetti=[], airConfetti=[];

function buildScenery(kind){
  const band = segmentParams(kind);
  buildings = [];
  const wallColors = ['#C97B63','#D9A15B','#B8CFC2','#CBA6C3','#E3C77E'];
  let x = -40;
  const densityGap = kind==='plaza' ? [30,70] : [4,14];
  while(x < W+80){
    const w = rand(90,190)*devicePixelRatio*(kind==='narrow'?0.8:1);
    const roofRoll = Math.random();
    buildings.push({
      x, w, h: rand(150,250)*devicePixelRatio,
      color: wallColors[Math.floor(Math.random()*wallColors.length)],
      windows: Math.floor(rand(2,5)), hasBalcony: Math.random()<0.5, hasDoor: Math.random()<0.6,
      hasShutters: Math.random()<0.55,
      roofStyle: roofRoll<0.26 ? 1 : (roofRoll<0.42 ? 2 : 0)
    });
    x += w + rand(densityGap[0],densityGap[1])*devicePixelRatio;
  }
  if(buildings.length > 4 && Math.random()<0.8){
    const churchIdx = 2 + Math.floor(Math.random()*(buildings.length-4));
    buildings[churchIdx].isChurch = true;
  }

  // serpentinas de carnaval (fitas onduladas) — substituem as bandeirinhas de festa junina
  streamers = [];
  const streamerColors = ['#E8368F','#F2B705','#0FA895','#2E86DE','#F3ECDA'];
  for(let i=0;i<5;i++){
    streamers.push({
      baseY: H*0.05 + rand(-6,10),
      amp: rand(8,18)*devicePixelRatio,
      freq: rand(0.008,0.016),
      phase: rand(0,Math.PI*2),
      color: streamerColors[i%streamerColors.length],
      width: rand(2.5,4)*devicePixelRatio
    });
  }
  // faixas de tecido — uma ou duas, diagonais, cruzando a rua
  fabricBands = [];
  const fbCount = Math.random()<0.6 ? 1 : 2;
  for(let i=0;i<fbCount;i++){
    fabricBands.push({
      x1: rand(0,W*0.4), x2: rand(W*0.6,W),
      y1: H*rand(0.04,0.1), y2: H*rand(0.04,0.1),
      color: streamerColors[Math.floor(Math.random()*streamerColors.length)]
    });
  }

  stones = [];
  const skyH0 = H*0.22;
  const cell = 40*devicePixelRatio;
  for(let gy=skyH0; gy<H+cell; gy+=cell){
    for(let gx=-cell; gx<W+cell; gx+=cell){
      stones.push({ x:gx+rand(-6,6), y:gy+rand(-6,6), s:cell*rand(0.78,0.95), shade:rand(-14,10) });
    }
  }

  props = [];
  const kinds = ['lamp','plant','barrel','stall','crates'];
  const stallColors = ['#E8368F','#0FA895','#F2B705'];
  const numProps = kind==='plaza' ? 10 : 8;
  for(let i=0;i<numProps;i++){
    props.push({ x:rand(30,W-30), y:skyH0+rand(6,26), kind:kinds[Math.floor(Math.random()*kinds.length)], stallColor:stallColors[Math.floor(Math.random()*stallColors.length)] });
  }

  confetti = [];
  for(let i=0;i<70;i++){
    confetti.push({ x:rand(0,W), y:rand(H*0.35,H), size:rand(3,7)*devicePixelRatio, color:streamerColors[Math.floor(Math.random()*streamerColors.length)], rot:rand(0,Math.PI*2) });
  }
  airConfetti = [];
  for(let i=0;i<16;i++){
    airConfetti.push({ x:rand(0,W), y:rand(0,H), vy:rand(14,30)*devicePixelRatio, drift:rand(-8,8)*devicePixelRatio, size:rand(4,8)*devicePixelRatio, color:streamerColors[Math.floor(Math.random()*streamerColors.length)], rot:rand(0,Math.PI*2), rotSpeed:rand(-2.5,2.5) });
  }
}

function addAirConfettiBurst(n){
  for(let i=0;i<n;i++){
    airConfetti.push({ x:rand(0,W), y:rand(-40,H*0.4), vy:rand(40,90)*devicePixelRatio, drift:rand(-20,20)*devicePixelRatio, size:rand(4,9)*devicePixelRatio, color:['#E8368F','#F2B705','#0FA895','#2E86DE','#F3ECDA'][Math.floor(Math.random()*5)], rot:rand(0,Math.PI*2), rotSpeed:rand(-3,3) });
  }
}

function updateAirConfetti(dt){
  airConfetti.forEach(c => {
    c.y += c.vy*dt; c.x += c.drift*dt; c.rot += c.rotSpeed*dt;
    if(c.y > H){ c.y = -10*devicePixelRatio; c.x = rand(0,W); }
    if(c.x < -10) c.x = W+10; else if(c.x > W+10) c.x = -10;
  });
}

// ---------- sinais de comportamento e suspeita (compartilhado: jogador e figurantes) ----------
function updateSuspicionSignals(ent, dt){
  const px = ent._px ?? ent.x, py = ent._py ?? ent.y;
  const ddx = ent.x-px, ddy = ent.y-py;
  const spd = Math.hypot(ddx,ddy)/Math.max(dt,0.0001);
  const moving = spd > 4;
  if(moving){
    const inv = 1/Math.max(spd*dt,0.0001);
    const nd = { x:ddx*inv, y:ddy*inv };
    const dot = (ent.lastMoveDir.x*nd.x + ent.lastMoveDir.y*nd.y);
    ent._suddenTurn = dot < -0.15;
    ent.lastMoveDir = nd;
    ent.stationaryTimer = 0;
  } else {
    ent.stationaryTimer += dt;
    ent._suddenTurn = false;
  }
  ent._px = ent.x; ent._py = ent.y; ent._moving = moving;
  ent._sampleTimer = (ent._sampleTimer||0) - dt;
  if(ent._sampleTimer<=0){
    ent._sampleTimer = 0.5;
    ent.recentPos = ent.recentPos||[];
    ent.recentPos.push({x:ent.x,y:ent.y});
    if(ent.recentPos.length>6) ent.recentPos.shift();
  }
}
function repetitionScore(ent){
  if(!ent.recentPos || ent.recentPos.length<6) return 0;
  const disp = dist(ent.recentPos[0], ent.recentPos[5]);
  let total=0; for(let i=1;i<6;i++) total += dist(ent.recentPos[i-1], ent.recentPos[i]);
  if(total<10) return 0;
  return clamp(1-disp/total,0,1);
}
function updateSuspicionFor(ent, dt){
  updateSuspicionSignals(ent, dt);
  const seg = currentSegment();
  const inStep = ent.isPlayer ? ent.inStep : true;
  const visibleHunter = hunters.find(h => canSee(h,ent));

  let delta = 0;
  if(inStep){
    delta -= 24*DIFF.suspicionDecayMult*dt;
  } else if(!visibleHunter){
    delta -= 10*DIFF.suspicionDecayMult*dt;
  }
  if(visibleHunter && !inStep){
    delta += 6*DIFF.suspicionRiseMult*dt;
    const d = dist(ent, visibleHunter);
    if(d < 110*devicePixelRatio) delta += 16*DIFF.suspicionRiseMult*dt;
    if(!ent._moving && ent.stationaryTimer>1.1) delta += (seg.kind==='plaza'?14:7)*DIFF.suspicionRiseMult*dt;
    if(ent._suddenTurn) delta += 16*DIFF.suspicionRiseMult;
    delta += repetitionScore(ent)*8*DIFF.suspicionRiseMult*dt;
  }
  if(ent._suspicionBlip){ delta += ent._suspicionBlip; ent._suspicionBlip=0; }
  ent.suspicion = clamp((ent.suspicion||0)+delta, 0, 100);
}

// ---------- visão dos caçadores: alcance, ângulo e obstrução pela multidão ----------
function canSee(h, ent){
  if(ent===h) return false;
  const dx=ent.x-h.x, dy=ent.y-h.y;
  const d=Math.hypot(dx,dy);
  const range = h.visionRange*devicePixelRatio*(confettiEventTimer>0?0.6:1);
  if(d > range) return false;
  const ang = Math.atan2(dy,dx);
  if(Math.abs(angleDiff(ang,h.facingAngle)) > h.visionAngle) return false;
  let between=0;
  for(const b of bots){
    if(b===ent) continue;
    const t = ((b.x-h.x)*dx+(b.y-h.y)*dy)/(d*d||1);
    if(t>0.15 && t<0.9){
      const pxp=h.x+dx*t, pyp=h.y+dy*t;
      if(Math.hypot(b.x-pxp,b.y-pyp) < 30*devicePixelRatio) between++;
    }
  }
  const occ = clamp(between*0.14,0,0.82);
  return Math.random() > occ;
}

// ---------- IA dos caçadores: patrulhar, observar, selecionar, seguir, preparar, acusar, reagir, expor, retomar ----------
function steerToward(h, target, speedMult, dt){
  const dx=target.x-h.x, dy=target.y-h.y;
  const d=Math.hypot(dx,dy);
  if(d<1) return;
  const spd = 46*devicePixelRatio*speedMult;
  h.x += (dx/d)*spd*dt; h.y += (dy/d)*spd*dt;
  if(Math.abs(dx)>0.5) h.facing = dx>=0?1:-1;
  const band = currentSegmentBand();
  h.x = clamp(h.x, W*band.xMin+20, W*band.xMax-20);
  h.y = clamp(h.y, H*0.30, H*0.9);
}
function steerAwayFrom(h, target, dt){
  const dx=h.x-target.x, dy=h.y-target.y;
  const d=Math.hypot(dx,dy)||1;
  const spd = 40*devicePixelRatio;
  h.x += (dx/d)*spd*dt; h.y += (dy/d)*spd*dt;
  const band = currentSegmentBand();
  h.x = clamp(h.x, W*band.xMin+20, W*band.xMax-20);
  h.y = clamp(h.y, H*0.30, H*0.9);
}

function updateHunter(h, dt){
  h.stateTimer -= dt;
  h.stepPhase += dt*5*(beatChangeFactor);

  if(h.target) h.facingAngle = Math.atan2(h.target.y-h.y, h.target.x-h.x);
  else if(h._lastMoveAngle!==undefined) h.facingAngle = h._lastMoveAngle;

  const accusationsLocked = elapsed < 30;

  switch(h.state){
    case 'patrol': {
      const before={x:h.x,y:h.y};
      steerToward(h, h.patrolTarget, 1.0, dt);
      h.facingAngle = Math.atan2(h.y-before.y, h.x-before.x) || h.facingAngle;
      if(dist(h,h.patrolTarget)<24*devicePixelRatio || h.stateTimer<=0){
        h.patrolTarget = randomPatrolPoint(); h.stateTimer = rand(2.5,4.5);
      }
      if(Math.random() < 0.6*dt) h.state='observe', h.stateTimer=rand(2,3.4);
      break;
    }
    case 'observe': {
      steerToward(h, h.patrolTarget, 0.5, dt);
      if(!accusationsLocked){
        let candidates = allTrackable().filter(e => canSee(h,e) && (e.suspicion + (h.memory[e.id]||0)) > SELECT_THRESHOLD);
        if(candidates.length){
          let pick = candidates.reduce((a,b)=> (b.suspicion+(h.memory[b.id]||0)) > (a.suspicion+(h.memory[a.id]||0)) ? b : a);
          if(Math.random() < DIFF.errorChance){
            const visibleAny = allTrackable().filter(e=>canSee(h,e));
            if(visibleAny.length) pick = visibleAny[Math.floor(Math.random()*visibleAny.length)];
          }
          h.target = pick; h.state='select'; h.stateTimer=0.4;
        }
      }
      if(h.stateTimer<=0 && h.state==='observe'){ h.state='patrol'; h.stateTimer=rand(2,4); }
      break;
    }
    case 'select': {
      if(h.stateTimer<=0){ h.state='follow'; h.stateTimer=DIFF.followDuration; h.followGood=0; }
      break;
    }
    case 'follow': {
      const abandon = 18 * (elapsed>=210 ? 0.5 : 1);
      if(!h.target || h.target.suspicion < abandon){
        if(h.target) h.memory[h.target.id] = Math.max(h.memory[h.target.id]||0, h.target.suspicion*0.4);
        h.target=null; h.state='observe'; h.stateTimer=rand(1.5,3); break;
      }
      steerToward(h, h.target, 1.7, dt);
      if(canSee(h,h.target)) h.followGood += dt; else h.followGood -= dt*0.5;
      if(h.followGood >= DIFF.followDuration && h.accusationsLeft>0 && !accusationsLocked){
        h.state='prepare'; h.stateTimer=1.0;
      } else if(h.stateTimer<=0){
        if(h.target.suspicion > SELECT_THRESHOLD*0.7){ h.stateTimer=DIFF.followDuration; }
        else { h.state='observe'; h.stateTimer=rand(1.5,3); }
      }
      break;
    }
    case 'prepare': {
      if(h.target) steerToward(h, h.target, 0.35, dt);
      if(!h.target || h.target.suspicion < 22 || !canSee(h,h.target)){
        h.state='observe'; h.stateTimer=rand(1.5,3); h.target=null; break;
      }
      if(h.stateTimer<=0){ h.state='accuse'; h.stateTimer=0.35; }
      break;
    }
    case 'accuse': {
      if(h.stateTimer<=0) resolveAccusation(h);
      break;
    }
    case 'reactError': {
      if(h.stateTimer<=0){ h.state='exposed'; h.stateTimer=3.6/Math.max(0.6,DIFF.eventIntensity); }
      break;
    }
    case 'exposed': {
      if(player) steerAwayFrom(h, player, dt);
      if(h.stateTimer<=0){ h.state='resume'; h.stateTimer=0.5; }
      break;
    }
    case 'resume': {
      if(h.stateTimer<=0){ h.state='patrol'; h.stateTimer=rand(2,4); h.patrolTarget=randomPatrolPoint(); h.target=null; }
      break;
    }
  }
  Object.keys(h.memory).forEach(k => { h.memory[k] = Math.max(0, h.memory[k] - DIFF.memoryDecay*100*dt); });
}

function spawnBonusPeraltagemNear(h){
  const p = activePeraltagens.find(x => x.state!=='done');
  if(p){ p.cooldown = Math.max(0, p.cooldown-4); }
}

function resolveAccusation(h){
  h.accusationsLeft--;
  const t = h.target;
  if(t && t.isPlayer){
    sfx('accuseCorrect');
    player.disguiseLeft--;
    boldnessAtRisk = 0;
    stats.correctAccusations++;
    player.suspicion = clamp(player.suspicion*0.5, 0, 100);
    showToast('Acusado! Disfarces restantes: '+player.disguiseLeft, 2000);
    refreshDisguiseIconsUI();
    h.state='resume'; h.stateTimer=0.8; h.target=null;
    if(player.disguiseLeft<=0){ endMatch('discovered'); return; }
  } else {
    sfx('accuseWrong');
    stats.wrongAccusations++;
    if(t){
      t.startledTimer=1.2;
      bots.forEach(b => { if(dist(b,t)<95*devicePixelRatio) b.lookTimer=0.6; });
    }
    spawnBonusPeraltagemNear(h);
    h.revealTimer = 0; // marcador visual tratado via state 'reactError'/'exposed'
    h.state='reactError'; h.stateTimer=0.45; h.target=null;
    sfx('hunterRevealed');
  }
}

// ---------- multidão: grupos que vagam, se separam e se reencontram ----------
function updateGroups(dt){
  const band = currentSegmentBand();
  groups.forEach(g => {
    g.phase += dt*3*beatChangeFactor;
    if(stopTimer>0) return; // parada repentina: o bloco todo segura a posição
    g.wanderTimer -= dt;
    if(g.wanderTimer<=0){ g.wanderAngle = Math.random()*Math.PI*2; g.wanderTimer = rand(2,4); }
    const spd = 14*beatChangeFactor;
    g.cx = clamp(g.cx + Math.cos(g.wanderAngle)*spd*dt, W*band.xMin+40, W*band.xMax-40);
    g.cy = clamp(g.cy + Math.sin(g.wanderAngle)*spd*0.7*dt, H*0.34, H*0.84);
  });
}
function updateBots(dt){
  bots.forEach(b => {
    b.phase += dt*3*beatChangeFactor;
    b.regroupTimer -= dt;
    if(b.regroupTimer<=0){
      if(Math.random()<0.45) b.groupId = Math.floor(Math.random()*groups.length);
      b.regroupTimer = rand(5,11);
    }
    const g = groups[b.groupId];
    const tx = g.cx+b.offsetX, ty = g.cy+b.offsetY;
    const lerp = Math.min(1, dt*1.4);
    b.baseX += (tx-b.baseX)*lerp; b.baseY += (ty-b.baseY)*lerp;
    if(Math.abs(tx-b.baseX)>0.6) b.facing = (tx-b.baseX)>=0?1:-1;
    b.x = b.baseX + Math.sin(b.phase)*6; b.y = b.baseY;
    updateSuspicionFor(b, dt);
    if(b.startledTimer>0) b.startledTimer -= dt;
    if(b.lookTimer>0) b.lookTimer -= dt;
  });
}

// ---------- jogador: movimento, entrar/sair do passo ----------
function toggleStep(){
  if(!running || paused) return;
  if(!player.inStep){
    let best=null, bd=Infinity;
    groups.forEach(g => { const d=Math.hypot(g.cx-player.x,g.cy-player.y); if(d<bd){bd=d;best=g;} });
    if(best){
      const changedGroup = player.groupId!==best.id;
      player.groupId = best.id;
      player._offX = clamp(player.x-best.cx, -42*devicePixelRatio, 42*devicePixelRatio);
      player._offY = clamp(player.y-best.cy, -42*devicePixelRatio, 42*devicePixelRatio);
      player.inStep = true;
      if(changedGroup) player._suspicionBlip = (player._suspicionBlip||0) - 10;
      sfx('stepEnter');
    }
  } else {
    player.inStep = false;
    player._suspicionBlip = (player._suspicionBlip||0) + 8;
    sfx('stepExit');
  }
}

function handleInput(dt){
  let dx=0, dy=0;
  if(keys['w']||keys['arrowup']) dy-=1;
  if(keys['s']||keys['arrowdown']) dy+=1;
  if(keys['a']||keys['arrowleft']) dx-=1;
  if(keys['d']||keys['arrowright']) dx+=1;
  const len = Math.hypot(dx,dy);
  player.moving = len>0;
  const running_ = (keys['shift']||keys['shiftleft']||keys['shiftright']) && !player.inStep;
  player.running = player.moving && running_;
  if(player.actionLock>0) player.actionLock -= dt;

  if(len>0 && player.actionLock<=0){
    dx/=len; dy/=len;
    if(Math.abs(dx)>0.15) player.facing = dx>0?1:-1;
    if(player.inStep){
      const spd = 1.7*devicePixelRatio;
      player._offX = clamp(player._offX + dx*spd*dt*60, -42*devicePixelRatio, 42*devicePixelRatio);
      player._offY = clamp(player._offY + dy*spd*dt*60, -42*devicePixelRatio, 42*devicePixelRatio);
    } else {
      const band = currentSegmentBand();
      const spd = (running_ ? 4.4 : 2.7)*devicePixelRatio;
      player.x = clamp(player.x + dx*spd*dt*60, W*band.xMin+30, W*band.xMax-30);
      player.y = clamp(player.y + dy*spd*dt*60, H*0.30, H*0.9);
    }
  }
  if(player.inStep){
    const g = groups[player.groupId];
    player.x = g.cx + player._offX; player.y = g.cy + player._offY;
  }
  player.dancePhase += dt*(player.moving?8:2)*beatChangeFactor;

  updatePlayerAnim(dt);

  if(player.flourishTimer>0) player.flourishTimer -= dt;
  updateSuspicionFor(player, dt);
  if(player.suspicion>=85 && !player.criticalFlag){ player.criticalFlag=true; stats.criticalSuspicionCount++; sfx('suspicionHigh'); }
  if(player.suspicion<70) player.criticalFlag=false;
  if(player.inStep) stats.stepTime += dt;
}

// ---------- máquina de animação do jogador (sprite sheet) ----------
function tryJump(){
  if(!running || paused || player.inStep) return;
  if(player.jumpTimer>0) return;
  player.jumpTimer = 0.6; // duração do pulo
  player.anim='jump'; player.animFrame=0; player.animTimer=0;
  sfx('stepExit');
}
function updatePlayerAnim(dt){
  // decide a animação-alvo por prioridade: pulo > ação(peraltagem) > corrida > caminhada > dança/idle
  let target;
  if(player.jumpTimer>0){ player.jumpTimer -= dt; target='jump'; }
  else if(player.flourishTimer>0.1){ target='action'; }
  else if(player.running){ target='run'; }
  else if(player.moving){ target='walk'; }
  else { target='idle'; } // idle = balanço/dança no lugar

  if(target!==player.anim && !(player.anim==='jump'&&player.jumpTimer>0)){
    player.anim=target; player.animFrame=0; player.animTimer=0;
  }
  const frames = (ASSETS.player && ASSETS.player[player.anim]) || [];
  const nf = frames.length || 1;
  // velocidade do quadro por tipo de animação
  const fps = player.anim==='run'?14 : player.anim==='walk'?11 : player.anim==='jump'?10 : player.anim==='action'?12 : 7;
  player.animTimer += dt;
  if(player.animTimer >= 1/fps){
    player.animTimer = 0;
    if(player.anim==='jump'){
      player.animFrame = Math.min(player.animFrame+1, nf-1); // pulo não faz loop
    } else {
      player.animFrame = (player.animFrame+1) % nf;
    }
  }
}

// ---------- peraltagens: contexto, execução e pontuação ----------
function checkPeraltagemContext(p, dt){
  const nearHunter = hunters.find(h => dist(h,player) < 220*devicePixelRatio);
  const nearestH = hunters.reduce((a,h)=> dist(h,player)<dist(a,player)?h:a, hunters[0]);
  switch(p.type){
    case 'poke':
      return !!nearHunter && dist(nearHunter,player) < 110*devicePixelRatio;
    case 'crossVision':
      return !!hunters.find(h=>canSee(h,player)) && dist(nearestH,player) < 240*devicePixelRatio;
    case 'lingerNearby': {
      const inRing = !!hunters.find(h => { const d=dist(h,player); return d < 150*devicePixelRatio; });
      p._lingerT = inRing ? (p._lingerT||0)+dt : Math.max(0,(p._lingerT||0)-dt*2);
      return (p._lingerT||0) > 1.2;
    }
    case 'fetchObject':
      return !!props.find(pr => dist(pr,player) < 130*devicePixelRatio);
    case 'approachReturn':
      return !!nearHunter && dist(nearHunter,player) < 130*devicePixelRatio;
    case 'swapWithBot': {
      const nb = bots.find(b => dist(b,player) < 95*devicePixelRatio);
      return !!nb && !!nearHunter;
    }
  }
  return false;
}
function updatePeraltagens(dt){
  activePeraltagens.forEach(p => {
    if(p.cooldown>0) p.cooldown -= dt;
    if(p.type==='approachReturn' && p._armed){
      p._armTimer -= dt;
      const c = groupCentroid();
      if(dist(player,c) < 74*devicePixelRatio){ p._armed=false; completePeraltagem(p); }
      else if(p._armTimer<=0){ p._armed=false; }
      p.state = p._armed ? 'armed' : (p.state==='done'?'done':'locked');
      return;
    }
    const wasReady = p.state==='ready';
    const ready = !player.inStep && p.cooldown<=0 && checkPeraltagemContext(p,dt);
    p.state = ready ? 'ready' : (p.state==='done' ? 'done' : 'locked');
    if(ready && !wasReady) sfx('peraltagemReady');
  });
  refreshPeraltagemObjectivesUI();
  const anyReady = activePeraltagens.some(p=>p.state==='ready');
  const promptEl = document.getElementById('prompt-e');
  if(anyReady && !player.inStep){
    promptEl.style.display='block';
    promptEl.style.left=(player.x/devicePixelRatio)+'px';
    promptEl.style.top=((player.y-70)/devicePixelRatio)+'px';
  } else promptEl.style.display='none';
}
function tryPeraltagemPress(){
  if(!running || paused || player.inStep) return;
  const p = activePeraltagens.find(x => x.state==='ready');
  if(!p) return;
  if(p.type==='approachReturn'){ p._armed=true; p._armTimer=4.0; p.state='armed'; sfx('peraltagemReady'); return; }
  completePeraltagem(p);
}
function completePeraltagem(p){
  p.doneCount = (p.doneCount||0)+1;
  const isFirst = p.doneCount===1;
  const varietyDone = activePeraltagens.filter(x=>x.doneCount>0).length;
  const mult = (1 + 0.3*Math.max(0, varietyDone-(isFirst?1:0))) * (elapsed>=210?1.25:1) * (elapsed>=270?1.15:1);
  const base = 20;
  const pts = Math.round(isFirst ? base*mult : base*0.4);
  boldnessAtRisk += pts;
  bestMultiplier = Math.max(bestMultiplier, mult);
  stats.peraltagensDone++;
  p.state='done'; p.cooldown=6;
  player._suspicionBlip = (player._suspicionBlip||0) + 13;
  player.actionLock = 0.55; player.flourishTimer = 0.7; player.flourishLabel = '+'+pts;
  sfx('peraltagemDone');
}

// ---------- percurso: trechos, checkpoints e eventos transientes ----------
function advanceRoute(dt){
  segT += dt;
  const seg = currentSegment();
  if(segT >= seg.dur && segIndex < ROUTE_SEGMENTS.length-1){
    // checkpoint: confirma a ousadia em risco
    confirmed += boldnessAtRisk;
    if(boldnessAtRisk>0) sfx('pointsConfirmed');
    boldnessAtRisk = 0;
    segIndex++; segT = 0;
    sfx('segmentChange');
    buildScenery(currentSegment().kind);
    resetGroupPositions();
    bots.forEach(b => { b.groupId = Math.floor(Math.random()*groups.length); placeBotInGroup(b); });
    showToast(currentSegment().label+' — ousadia confirmada!', 2200);
  }
  // eventos sorteados
  activeEvents.forEach(ev => {
    if(!ev.fired && elapsed >= ev.t){
      ev.fired = true;
      fireEvent(ev.type);
    }
  });
  if(confettiEventTimer>0) confettiEventTimer -= dt;
  if(beatChangeTimer>0){ beatChangeTimer -= dt; if(beatChangeTimer<=0) beatChangeFactor=1; }
  if(stopTimer>0) stopTimer -= dt;
  if(splitTimer>0) splitTimer -= dt;
}
function fireEvent(type){
  showToast(EVENT_LABELS[type], 2400);
  switch(type){
    case 'newMaskers': {
      const addCount = 6+Math.floor(Math.random()*4);
      const skinTones=['#8D5524','#C68642','#E0AC69','#F1C27D','#A9673F'];
      const maskAccents=['#1B1035','#C0392B','#2E86DE','#0FA895','#F2B705','#8E44AD','#2E5E3F','#B5651D'];
      const facePatterns=['split','band','dots','whiskers','petals'];
      const ribbonPalette=['#E8368F','#F2B705','#0FA895','#2E86DE','#C0392B','#F3ECDA','#2E5E3F','#7A3FA0'];
      const hatTypesLocal=['cone','brim','cap','fedora','none'];
      const hatColorsLocal=['#D9A15B','#8B3A3A','#3D5A80','#5C7A4A','#B5651D','#F3ECDA'];
      for(let i=0;i<addCount;i++){
        const gid = Math.floor(Math.random()*groups.length);
        const b = {
          id:'bot_new'+bots.length, isPlayer:false, isHunter:false,
          x:0,y:0,baseX:0,baseY:0, phase:Math.random()*10, speed:rand(0.6,1.4),
          hue:['#E8368F','#F2B705','#0FA895','#2E86DE','#C0392B','#8E44AD'][Math.floor(Math.random()*6)],
          ribbons:shuffle(ribbonPalette).slice(0,3), skin:skinTones[Math.floor(Math.random()*skinTones.length)],
          crowdIndex:Math.floor(Math.random()*NUM_CROWD_ASSETS),
          hat:hatTypesLocal[Math.floor(Math.random()*hatTypesLocal.length)], hatColor:hatColorsLocal[Math.floor(Math.random()*hatColorsLocal.length)], hatAccent:maskAccents[Math.floor(Math.random()*maskAccents.length)],
          maskStyle:Math.floor(Math.random()*4), maskAccent:maskAccents[Math.floor(Math.random()*maskAccents.length)],
          hasMustache:Math.random()<0.4,
          facePattern:facePatterns[Math.floor(Math.random()*facePatterns.length)],
          facing:Math.random()<0.5?1:-1, groupId:gid, offsetX:rand(-45,45), offsetY:rand(-30,30),
          regroupTimer:rand(4,9), suspicion:0, lastMoveDir:{x:0,y:1}, recentPos:[], stationaryTimer:0,
          startledTimer:0, lookTimer:0
        };
        placeBotInGroup(b);
        bots.push(b);
      }
      break;
    }
    case 'confetti': confettiEventTimer = 6/Math.max(0.6,DIFF.eventIntensity); addAirConfettiBurst(40); break;
    case 'beatChange': beatChangeTimer = 8; beatChangeFactor = Math.random()<0.6 ? 1.6 : 0.65; sfx('beatChange'); break;
    case 'split': {
      splitTimer = 9;
      const gi = Math.floor(Math.random()*groups.length);
      groups[gi].cx = clamp(groups[gi].cx + (Math.random()<0.5?-100:100)*devicePixelRatio, W*0.1, W*0.9);
      break;
    }
    case 'suddenStop': stopTimer = 3.2/Math.max(0.6,DIFF.eventIntensity); break;
  }
}

// ---------- laço principal ----------
function updateHUD(){
  document.getElementById('hud-score').textContent = confirmed;
  document.getElementById('hud-goal').textContent = boldnessGoal;
  document.getElementById('hud-risk').textContent = '+'+boldnessAtRisk;
  document.getElementById('hud-mult').textContent = '×'+bestMultiplier.toFixed(1);

  const frac = clamp((MATCH_LENGTH-elapsed)/MATCH_LENGTH,0,1);
  const ang = -Math.PI/2 + (1-frac)*Math.PI*2;
  const cx=50,cy=54,r=36;
  const wx=cx+r*Math.cos(ang), wy=cy+r*Math.sin(ang);
  const largeArc = (1-frac)>0.5?1:0;
  const wedge = document.getElementById('sw-wedge');
  wedge.setAttribute('d', frac>=0.999 ? '' : `M${cx},${cy} L${cx},${cy-r} A${r},${r} 0 ${largeArc} 1 ${wx},${wy} Z`);

  const p = clamp(player.suspicion,0,100)/100;
  const dial = document.getElementById('dial-progress');
  dial.style.strokeDashoffset = (2*Math.PI*44)*(1-p);
  dial.style.stroke = p<0.34?'#2ecc71':p<0.67?'#F2B705':p<0.9?'#e67e22':'#C0392B';

  const seg = currentSegment();
  document.getElementById('segment-label').textContent = seg.label;
  document.getElementById('segment-fill').style.width = clamp(segT/seg.dur,0,1)*100+'%';

  document.getElementById('step-badge').classList.toggle('active', player.inStep);
  document.getElementById('step-label').textContent = player.inStep ? 'no passo' : 'fora do passo';

  if(toastTimer>0){ toastTimer -= 1/60; if(toastTimer<=0) document.getElementById('toast').classList.remove('show'); }
}

let animFrame=null;
function loop(t){
  if(!running) return;
  animFrame = requestAnimationFrame(loop);
  if(paused){ lastT=null; return; }
  if(lastT===null) lastT=t;
  const dt = Math.min(0.05, (t-lastT)/1000);
  lastT = t;
  elapsed += dt;

  advanceRoute(dt);
  handleInput(dt);
  updateGroups(dt);
  updateBots(dt);
  hunters.forEach(h => updateHunter(h,dt));
  updatePeraltagens(dt);
  updateAirConfetti(dt);

  draw();
  updateHUD();
  refreshDisguiseIconsUI();

  if(elapsed >= MATCH_LENGTH){
    const finalBoldness = confirmed + boldnessAtRisk;
    endMatch(finalBoldness >= boldnessGoal ? 'win' : 'timeoutShort');
  }
}

// ---------- desenho ----------
function bgForSegment(kind){
  if(kind==='plaza') return elapsed>240 ? ASSETS.bg.praca_noite : ASSETS.bg.sertao;
  if(kind==='narrow') return ASSETS.bg.rua_dia;
  if(kind==='corner') return ASSETS.bg.rua_dia;
  return ASSETS.bg.rua_dia;
}

function draw(){
  gctx.clearRect(0,0,W,H);
  const skyH = H*0.22;
  const parX = clamp((player.x-W/2)*-0.05, -16*devicePixelRatio, 16*devicePixelRatio);

  // pano de fundo panorâmico de arte (horizonte pintado), se disponível
  const bgImg = ASSETS.ready ? bgForSegment(currentSegment().kind) : null;
  if(bgImg){
    // desenha a faixa cobrindo do topo até um pouco abaixo do horizonte, com leve parallax
    const bh = H*0.42;
    const bw = bh*(bgImg.width/bgImg.height);
    const scale = Math.max(W/bw, 1) * 1.08;
    const dw = bw*scale, dh = bh*scale;
    const ox = parX*1.6 - (dw-W)/2;
    gctx.drawImage(bgImg, ox, -dh*0.04, dw, dh);
    // esfumar a base do panorama para casar com o chão
    const fade = gctx.createLinearGradient(0,skyH*0.5,0,skyH*1.15);
    fade.addColorStop(0,'rgba(139,102,80,0)');
    fade.addColorStop(1,'rgba(139,102,80,0.9)');
    gctx.fillStyle=fade; gctx.fillRect(0,skyH*0.5,W,skyH*0.7);
  } else {
    const sky = gctx.createLinearGradient(0,0,0,skyH);
    sky.addColorStop(0,'#F0C77E'); sky.addColorStop(1,'#E3A868');
    gctx.fillStyle = sky; gctx.fillRect(0,0,W,skyH);
  }

  gctx.save(); gctx.translate(parX,0);

  // com fundo de arte, os prédios ficam mais discretos (só sombra/silhueta leve)
  const buildingsVisible = !bgImg;
  if(buildingsVisible)
  buildings.forEach(b => {
    const topY = skyH - b.h*0.5;
    gctx.fillStyle = b.color; gctx.fillRect(b.x, topY, b.w, b.h);

    if(b.roofStyle===1){
      const gh=22*devicePixelRatio;
      gctx.beginPath(); gctx.moveTo(b.x-4*devicePixelRatio,topY); gctx.lineTo(b.x+b.w/2,topY-gh); gctx.lineTo(b.x+b.w+4*devicePixelRatio,topY); gctx.closePath();
      gctx.fillStyle = shade(b.color,-0.22); gctx.fill();
      gctx.fillStyle='rgba(40,20,10,0.3)'; gctx.fillRect(b.x-4*devicePixelRatio,topY-2*devicePixelRatio,b.w+8*devicePixelRatio,4*devicePixelRatio);
    } else if(b.roofStyle===2){
      const stepW=b.w*0.2, stepH=8*devicePixelRatio;
      for(let s=0;s<3;s++){ gctx.fillStyle=shade(b.color,-0.05*s); gctx.fillRect(b.x+b.w/2-stepW*(1.4-s*0.35), topY-stepH*(s+1), stepW*(2.8-s*0.7), stepH); }
      gctx.fillStyle='rgba(40,20,10,0.35)'; gctx.fillRect(b.x,topY,b.w,4*devicePixelRatio);
    } else {
      gctx.fillStyle='rgba(40,20,10,0.35)'; gctx.fillRect(b.x,topY,b.w,4*devicePixelRatio);
      gctx.fillStyle='rgba(40,20,10,0.12)'; gctx.fillRect(b.x,topY+4*devicePixelRatio,b.w,10*devicePixelRatio);
    }

    if(b.isChurch){
      const towerW=b.w*0.34, towerX=b.x+b.w/2-towerW/2, towerH=54*devicePixelRatio;
      gctx.fillStyle='#F3ECDA'; gctx.fillRect(towerX,topY-towerH,towerW,towerH);
      gctx.strokeStyle='rgba(60,35,20,0.3)'; gctx.lineWidth=1.5*devicePixelRatio; gctx.strokeRect(towerX,topY-towerH,towerW,towerH);
      gctx.beginPath(); gctx.moveTo(towerX-3*devicePixelRatio,topY-towerH); gctx.lineTo(towerX+towerW/2,topY-towerH-26*devicePixelRatio); gctx.lineTo(towerX+towerW+3*devicePixelRatio,topY-towerH); gctx.closePath();
      gctx.fillStyle='#8a6a3f'; gctx.fill();
      gctx.fillStyle='rgba(50,25,15,0.35)'; gctx.fillRect(towerX+towerW*0.28,topY-towerH*0.62,towerW*0.44,towerH*0.3);
      gctx.strokeStyle='#8a6a3f'; gctx.lineWidth=2.5*devicePixelRatio; gctx.lineCap='round';
      const crossX=towerX+towerW/2, crossTopY=topY-towerH-26*devicePixelRatio-14*devicePixelRatio;
      gctx.beginPath(); gctx.moveTo(crossX,crossTopY); gctx.lineTo(crossX,crossTopY+12*devicePixelRatio); gctx.stroke();
      gctx.beginPath(); gctx.moveTo(crossX-4*devicePixelRatio,crossTopY+4*devicePixelRatio); gctx.lineTo(crossX+4*devicePixelRatio,crossTopY+4*devicePixelRatio); gctx.stroke();
    }

    const winW = b.w/(b.windows+1)*0.4;
    for(let i=1;i<=b.windows;i++){
      const wx=b.x+(b.w/(b.windows+1))*i-winW/2, wy=topY+b.h*0.16;
      gctx.fillStyle='rgba(50,25,15,0.22)'; gctx.fillRect(wx,wy,winW,b.h*0.24);
      if(b.hasShutters){
        gctx.fillStyle=shade(b.color,-0.3);
        gctx.fillRect(wx-winW*0.32,wy,winW*0.28,b.h*0.24); gctx.fillRect(wx+winW*1.04,wy,winW*0.28,b.h*0.24);
        gctx.strokeStyle='rgba(30,15,10,0.3)'; gctx.lineWidth=1*devicePixelRatio;
        gctx.strokeRect(wx-winW*0.32,wy,winW*0.28,b.h*0.24); gctx.strokeRect(wx+winW*1.04,wy,winW*0.28,b.h*0.24);
      }
      if(b.hasBalcony){
        gctx.save(); gctx.strokeStyle='rgba(30,15,10,0.4)'; gctx.lineWidth=1.5*devicePixelRatio;
        const railY=wy+b.h*0.24+4*devicePixelRatio;
        gctx.beginPath(); gctx.moveTo(wx-4*devicePixelRatio,railY); gctx.lineTo(wx+winW+4*devicePixelRatio,railY); gctx.stroke();
        for(let rx=wx-4*devicePixelRatio; rx<=wx+winW+4*devicePixelRatio; rx+=5*devicePixelRatio){ gctx.beginPath(); gctx.moveTo(rx,railY); gctx.lineTo(rx,railY+7*devicePixelRatio); gctx.stroke(); }
        gctx.restore();
      }
    }
    if(b.hasDoor){
      const dw=b.w*0.22, dh=b.h*0.38, dx=b.x+b.w*0.5-dw/2, dy=topY+b.h-dh;
      gctx.fillStyle='rgba(40,20,12,0.5)';
      gctx.beginPath(); gctx.moveTo(dx,dy+dh); gctx.lineTo(dx,dy+dh*0.35); gctx.quadraticCurveTo(dx,dy,dx+dw/2,dy); gctx.quadraticCurveTo(dx+dw,dy,dx+dw,dy+dh*0.35); gctx.lineTo(dx+dw,dy+dh); gctx.closePath(); gctx.fill();
    }
    gctx.fillStyle='rgba(30,15,10,0.25)'; gctx.fillRect(b.x,skyH-4*devicePixelRatio,b.w,8*devicePixelRatio);
  });

  // serpentinas de carnaval, onduladas
  streamers.forEach(s => {
    gctx.beginPath();
    for(let x=0;x<=W;x+=14*devicePixelRatio){
      const y = s.baseY + Math.sin(x*s.freq + s.phase + roadOffsetish())*s.amp;
      if(x===0) gctx.moveTo(x,y); else gctx.lineTo(x,y);
    }
    gctx.strokeStyle = s.color; gctx.lineWidth = s.width; gctx.lineCap='round'; gctx.globalAlpha=0.85;
    gctx.stroke(); gctx.globalAlpha=1;
  });
  // faixas de tecido diagonais
  fabricBands.forEach(f => {
    gctx.strokeStyle = f.color; gctx.lineWidth = 10*devicePixelRatio; gctx.globalAlpha=0.75; gctx.lineCap='round';
    gctx.beginPath(); gctx.moveTo(f.x1,f.y1); gctx.lineTo(f.x2,f.y2); gctx.stroke(); gctx.globalAlpha=1;
  });
  // varal de lâmpadas
  gctx.save();
  const lightY = skyH*0.12+16*devicePixelRatio;
  gctx.beginPath();
  streamers.forEach((s,i)=>{ const x=(i+0.5)*(W/streamers.length); const y=lightY+Math.sin((x/W)*Math.PI)*10*devicePixelRatio; if(i===0) gctx.moveTo(x,y); else gctx.lineTo(x,y); });
  gctx.strokeStyle='rgba(40,25,10,0.4)'; gctx.lineWidth=1*devicePixelRatio; gctx.stroke();
  streamers.forEach((s,i)=>{
    const x=(i+0.5)*(W/streamers.length); const y=lightY+Math.sin((x/W)*Math.PI)*10*devicePixelRatio;
    const glow=gctx.createRadialGradient(x,y,0,x,y,7*devicePixelRatio); glow.addColorStop(0,s.color); glow.addColorStop(1,'rgba(255,255,255,0)');
    gctx.fillStyle=glow; gctx.beginPath(); gctx.arc(x,y,7*devicePixelRatio,0,Math.PI*2); gctx.fill();
    gctx.beginPath(); gctx.arc(x,y,2*devicePixelRatio,0,Math.PI*2); gctx.fillStyle=s.color; gctx.fill();
  });
  gctx.restore();
  gctx.restore(); // fim do grupo de paralaxe

  const groundGrad = gctx.createLinearGradient(0,skyH,0,H);
  groundGrad.addColorStop(0,'#8B6650'); groundGrad.addColorStop(1,'#5E4433');
  gctx.fillStyle=groundGrad; gctx.fillRect(0,skyH,W,H-skyH);
  stones.forEach(st => {
    const c = st.shade>=0 ? `rgba(255,235,205,${st.shade/120})` : `rgba(25,12,6,${-st.shade/90})`;
    gctx.fillStyle=c; gctx.beginPath();
    gctx.roundRect ? gctx.roundRect(st.x-st.s/2,st.y-st.s/2,st.s,st.s,6*devicePixelRatio) : gctx.rect(st.x-st.s/2,st.y-st.s/2,st.s,st.s);
    gctx.fill();
  });

  gctx.save(); gctx.translate(parX,0);
  const shadowLen=H*0.16, skew=shadowLen*0.55;
  if(buildingsVisible) buildings.forEach(b => {
    gctx.beginPath(); gctx.moveTo(b.x,skyH); gctx.lineTo(b.x+b.w,skyH); gctx.lineTo(b.x+b.w+skew,skyH+shadowLen); gctx.lineTo(b.x+skew,skyH+shadowLen); gctx.closePath();
    gctx.fillStyle='rgba(25,12,6,0.16)'; gctx.fill();
  });
  gctx.restore();

  props.forEach(p => drawProp(p));
  confetti.forEach(c => { gctx.save(); gctx.translate(c.x,c.y); gctx.rotate(c.rot); gctx.fillStyle=c.color; gctx.fillRect(-c.size/2,-c.size/4,c.size,c.size/2); gctx.restore(); });

  // caçadores: cone de visão (só quando relevante) — desenhado antes da multidão
  hunters.forEach(h => {
    if(h.state==='observe'||h.state==='follow'||h.state==='prepare'){
      gctx.save();
      gctx.beginPath(); gctx.moveTo(h.x,h.y);
      gctx.arc(h.x,h.y, h.visionRange*devicePixelRatio*(confettiEventTimer>0?0.6:1), h.facingAngle-h.visionAngle, h.facingAngle+h.visionAngle);
      gctx.closePath();
      gctx.fillStyle='rgba(192,57,43,0.07)'; gctx.fill();
      gctx.strokeStyle='rgba(192,57,43,0.22)'; gctx.stroke();
      gctx.restore();
    }
  });

  const drawList = bots.map(b => ({...b}));
  drawList.sort((a,b)=>a.y-b.y);
  drawList.forEach(b => drawFigure(b.x,b.y,b.hue,Math.sin(b.phase)*(b.startledTimer>0?0.6:0.35),false,b.ribbons,b.facing,b.phase,b.skin,b.maskStyle,b.maskAccent,b.facePattern,b.hat,b.hatColor,b.hatAccent,b.hasMustache,b));

  drawPlayerFigure();
  drawPlayerMarker();
  if(player.flourishTimer>0) drawFlourish();

  hunters.forEach(h => {
    drawFigure(h.x,h.y,h.hue,Math.sin(h.stepPhase)*0.22,false,h.ribbons,h.facing,h.stepPhase,h.skin,h.maskStyle,h.maskAccent,h.facePattern,h.hat,h.hatColor,h.hatAccent,h.hasMustache,h);
    if(h.state==='prepare'||h.state==='accuse'||h.state==='reactError'||h.state==='exposed'){
      const pulse = 0.6+0.4*Math.sin(elapsed*10);
      gctx.save(); gctx.beginPath(); gctx.arc(h.x,h.y,32*devicePixelRatio,0,Math.PI*2);
      gctx.strokeStyle = (h.state==='exposed'||h.state==='reactError') ? `rgba(230,90,30,${pulse})` : `rgba(242,183,5,${pulse})`;
      gctx.lineWidth=3*devicePixelRatio; gctx.stroke(); gctx.restore();
    }
  });

  const vin = gctx.createRadialGradient(W/2,H*0.55,H*0.15,W/2,H*0.55,H*0.85);
  vin.addColorStop(0,'rgba(255,210,140,0.05)'); vin.addColorStop(1,'rgba(30,15,10,0.38)');
  gctx.fillStyle=vin; gctx.fillRect(0,0,W,H);

  airConfetti.forEach(c => { gctx.save(); gctx.translate(c.x,c.y); gctx.rotate(c.rot); gctx.fillStyle=c.color; gctx.globalAlpha=0.85; gctx.fillRect(-c.size/2,-c.size/4,c.size,c.size/2); gctx.restore(); });
  gctx.globalAlpha=1;
}
function roadOffsetish(){ return elapsed*0.6; }

function drawPlayerMarker(){
  const bob = Math.sin(elapsed*3)*3*devicePixelRatio;
  gctx.save();
  gctx.globalAlpha = 0.55;
  gctx.translate(player.x, player.y - 66*devicePixelRatio + bob);
  gctx.beginPath();
  gctx.moveTo(-5*devicePixelRatio,0); gctx.lineTo(5*devicePixelRatio,0); gctx.lineTo(0,6*devicePixelRatio); gctx.closePath();
  gctx.fillStyle = '#F2B705'; gctx.fill();
  gctx.restore(); gctx.globalAlpha=1;
}
function drawFlourish(){
  gctx.save();
  gctx.globalAlpha = clamp(player.flourishTimer/0.7,0,1);
  gctx.font = `800 ${20*devicePixelRatio}px Archivo, sans-serif`;
  gctx.fillStyle = '#F2B705'; gctx.textAlign='center';
  gctx.fillText(player.flourishLabel||'', player.x, player.y-90*devicePixelRatio - (0.7-player.flourishTimer)*30*devicePixelRatio);
  gctx.restore(); gctx.globalAlpha=1;
}

// ---------- adereços de rua ----------
function drawProp(p){
  const u = devicePixelRatio;
  gctx.save(); gctx.translate(p.x,p.y);
  gctx.beginPath(); gctx.ellipse(0,10*u,14*u,4*u,0,0,Math.PI*2); gctx.fillStyle='rgba(20,10,5,0.3)'; gctx.fill();
  if(p.kind==='lamp'){
    gctx.fillStyle='#2b1c12'; gctx.fillRect(-2*u,-38*u,4*u,48*u);
    gctx.beginPath(); gctx.arc(0,-40*u,7*u,0,Math.PI*2); gctx.fillStyle='#F2B705'; gctx.fill();
    gctx.beginPath(); gctx.arc(0,-40*u,11*u,0,Math.PI*2); gctx.fillStyle='rgba(242,183,5,0.18)'; gctx.fill();
  } else if(p.kind==='plant'){
    gctx.fillStyle='#a15a3a'; gctx.beginPath();
    gctx.moveTo(-9*u,10*u); gctx.lineTo(-6*u,-4*u); gctx.lineTo(6*u,-4*u); gctx.lineTo(9*u,10*u); gctx.closePath(); gctx.fill();
    gctx.fillStyle='#3f7d4f';
    for(let i=0;i<5;i++){ const ang=-Math.PI/2+(i-2)*0.45; gctx.beginPath(); gctx.ellipse(Math.cos(ang)*8*u,-6*u+Math.sin(ang)*10*u,5*u,9*u,ang,0,Math.PI*2); gctx.fill(); }
  } else if(p.kind==='barrel'){
    gctx.fillStyle='#7a5334'; gctx.beginPath();
    gctx.moveTo(-10*u,10*u); gctx.quadraticCurveTo(-13*u,-8*u,-9*u,-20*u); gctx.lineTo(9*u,-20*u); gctx.quadraticCurveTo(13*u,-8*u,10*u,10*u); gctx.closePath(); gctx.fill();
    gctx.strokeStyle='rgba(40,20,10,0.5)'; gctx.lineWidth=2*u;
    gctx.beginPath(); gctx.moveTo(-11*u,-3*u); gctx.lineTo(10*u,-3*u); gctx.stroke();
    gctx.beginPath(); gctx.moveTo(-10*u,3*u); gctx.lineTo(10*u,3*u); gctx.stroke();
  } else if(p.kind==='stall'){
    const sc=p.stallColor||'#E8368F';
    gctx.strokeStyle='#3b2a1c'; gctx.lineWidth=3*u; gctx.lineCap='round';
    gctx.beginPath(); gctx.moveTo(-16*u,10*u); gctx.lineTo(-16*u,-22*u); gctx.stroke();
    gctx.beginPath(); gctx.moveTo(16*u,10*u); gctx.lineTo(16*u,-22*u); gctx.stroke();
    gctx.fillStyle='#5a4028'; gctx.fillRect(-19*u,-2*u,38*u,5*u);
    const teeth=6, tw=38*u/teeth;
    for(let i=0;i<teeth;i++){
      gctx.beginPath(); gctx.moveTo(-19*u+i*tw,-22*u); gctx.lineTo(-19*u+(i+1)*tw,-22*u); gctx.lineTo(-19*u+(i+0.5)*tw,-14*u); gctx.closePath();
      gctx.fillStyle = i%2===0?sc:'#F3ECDA'; gctx.fill();
    }
    gctx.fillStyle=shade(sc,-0.2); gctx.fillRect(-19*u,-26*u,38*u,5*u);
  } else {
    [-18*u,-8*u].forEach((cy,i) => {
      const cw=22*u-i*2*u;
      gctx.fillStyle='#a1703f'; gctx.fillRect(-cw/2,cy,cw,11*u);
      gctx.strokeStyle='rgba(50,25,10,0.5)'; gctx.lineWidth=1.2*u; gctx.strokeRect(-cw/2,cy,cw,11*u);
      gctx.beginPath(); gctx.moveTo(-cw/2,cy); gctx.lineTo(cw/2,cy+11*u); gctx.stroke();
      gctx.beginPath(); gctx.moveTo(cw/2,cy); gctx.lineTo(-cw/2,cy+11*u); gctx.stroke();
    });
    ['#C0392B','#F2B705','#0FA895'].forEach((c,i) => { gctx.beginPath(); gctx.arc(-6*u+i*6*u,-22*u,3.4*u,0,Math.PI*2); gctx.fillStyle=c; gctx.fill(); });
  }
  gctx.restore();
}

// ---------- figura humanoide (bloco, jogador e caçadores — mesmo sistema visual) ----------
// ---------- desenho do jogador com sprite animado (idle/walk/run/jump/action) ----------
const PLAYER_DRAW_H = 104;
function drawPlayerFigure(){
  const frames = ASSETS.playerReady ? (ASSETS.player[player.anim]||ASSETS.player.idle) : null;
  const img = frames && frames[player.animFrame] ? frames[player.animFrame] : (frames && frames[0]);
  if(!img){
    // fallback vetor
    drawFigure(player.x,player.y,'#F3ECDA', Math.sin(player.dancePhase)*(player.moving?0.5:0.12), true, player.ribbons, player.facing, player.dancePhase, player.skin, player.maskStyle, player.maskAccent, player.facePattern, player.hat, player.hatColor, player.hatAccent, player.hasMustache, null);
    return;
  }
  const h = PLAYER_DRAW_H*devicePixelRatio;
  const w = h*(img.width/img.height);
  // arco de pulo: eleva o personagem no meio da animação de pulo
  let lift = 0;
  if(player.anim==='jump'){
    const t = player.jumpTimer>0 ? 1-(player.jumpTimer/0.6) : 1;
    lift = Math.sin(t*Math.PI) * 34 * devicePixelRatio;
  }
  // sombra (encolhe quando pula)
  gctx.save();
  const shScale = 1 - (lift/(40*devicePixelRatio))*0.4;
  gctx.beginPath();
  gctx.ellipse(player.x, player.y+2*devicePixelRatio, w*0.30*shScale, h*0.06*shScale, 0, 0, Math.PI*2);
  gctx.fillStyle='rgba(20,10,5,0.34)'; gctx.fill();
  gctx.restore();

  gctx.save();
  gctx.translate(player.x, player.y - lift);
  gctx.scale(player.facing<0?-1:1, 1);
  gctx.drawImage(img, -w/2, -h, w, h);
  gctx.restore();
}


const CROWD_DRAW_H = 92; // altura-alvo em px lógicos
function drawCrowdSprite(img, x, y, phase, facing, isPlayer, tilt){
  const h = CROWD_DRAW_H*devicePixelRatio;
  const w = h*(img.width/img.height);
  const sway = Math.sin(phase)*0.14 + (tilt||0)*0.12;             // gingado mais amplo
  const bob = Math.abs(Math.sin(phase*1.3))*5*devicePixelRatio;   // sobe-desce da dança
  const stepX = Math.sin(phase*0.65)*4*devicePixelRatio;          // passo lateral
  const squash = 1 + Math.sin(phase*2.6)*0.035;                   // pulinho/respiração

  gctx.save();
  gctx.beginPath();
  gctx.ellipse(x+stepX, y+2*devicePixelRatio, w*0.30, h*0.07, 0, 0, Math.PI*2);
  gctx.fillStyle='rgba(20,10,5,0.32)'; gctx.fill();
  gctx.restore();

  gctx.save();
  gctx.translate(x+stepX, y - bob);
  gctx.rotate(sway*0.20);
  gctx.scale((facing<0?-1:1), squash);
  gctx.drawImage(img, -w/2, -h, w, h);
  gctx.restore();
}

function drawFigure(x,y,shirtColor,tilt,isPlayer,ribbons,facing,phase,skin,maskStyle,maskAccent,facePattern,hat,hatColor,hatAccent,hasMustache,ent){
  // caminho de arte: se houver sprite de multidão carregado, usa a imagem pintada
  if(ent && ASSETS.ready && typeof ent.crowdIndex==='number'){
    const art = ASSETS.crowd[ent.crowdIndex];
    if(art){ drawCrowdSprite(art, x, y, phase, facing, isPlayer, tilt); return; }
  }
  const R = 20*devicePixelRatio;
  ribbons = ribbons || ['#E8368F','#F2B705','#0FA895'];
  facing = facing || 1; phase = phase || 0; skin = skin || '#C68642';
  maskStyle = maskStyle || 0; maskAccent = maskAccent || '#1B1035'; facePattern = facePattern || 'split';
  hat = hat || 'none'; hatColor = hatColor || '#D9A15B'; hatAccent = hatAccent || '#8E44AD';
  const pants = '#E7DAB4', sandal = '#8a6a3f';
  const danceAmt = isPlayer ? (0.35+Math.abs(Math.sin(tilt))*0.9) : 1;
  const stepAmt = isPlayer ? danceAmt : 1;
  const hipY=R*0.28, shoulderY=-R*0.58, neckTopY=-R*0.86;

  gctx.save(); gctx.translate(x,y); gctx.rotate(tilt*0.35); gctx.scale(facing,1);

  gctx.beginPath(); gctx.ellipse(0,R*1.3,R*1.0,R*0.3,0,0,Math.PI*2); gctx.fillStyle='rgba(20,10,5,0.4)'; gctx.fill();

  for(let i=0;i<2;i++){
    const side=i===0?-1:1; const legPhase=phase+(i===0?0:Math.PI);
    const swing=Math.sin(legPhase)*R*0.30*stepAmt, lift=Math.max(0,Math.sin(legPhase))*R*0.14*stepAmt;
    const footX=side*R*0.18+swing*0.6, footY=hipY+R*0.95-lift;
    gctx.beginPath(); gctx.moveTo(side*R*0.22,hipY); gctx.quadraticCurveTo(side*R*0.22+swing*0.3,hipY+R*0.5,footX,footY);
    gctx.lineWidth=R*0.32; gctx.strokeStyle=pants; gctx.lineCap='round'; gctx.stroke();
    gctx.beginPath(); gctx.arc(footX,footY-R*0.06,R*0.15,0,Math.PI*2); gctx.fillStyle=shade(pants,-0.12); gctx.fill();
    gctx.beginPath(); gctx.ellipse(footX,footY+R*0.05,R*0.19,R*0.1,0,0,Math.PI*2); gctx.fillStyle=sandal; gctx.fill();
  }

  const raiseBase = -R*0.42*stepAmt;
  for(let i=0;i<2;i++){
    const side=i===0?-1:1; const armPhase=phase+Math.PI+(i===0?0:Math.PI);
    const swing=Math.sin(armPhase)*R*0.30*stepAmt;
    const shoulderX=side*R*0.42, handX=shoulderX+swing*0.7, handY=shoulderY+raiseBase+Math.cos(armPhase)*R*0.18*stepAmt;
    gctx.beginPath(); gctx.moveTo(shoulderX,shoulderY+R*0.08); gctx.quadraticCurveTo(shoulderX+swing*0.4,(shoulderY+handY)/2,handX,handY);
    gctx.lineWidth=R*0.24; gctx.strokeStyle=shade(shirtColor,-0.08); gctx.lineCap='round'; gctx.stroke();
    gctx.beginPath(); gctx.arc(handX,handY,R*0.13,0,Math.PI*2); gctx.fillStyle=skin; gctx.fill();
  }

  gctx.save(); gctx.translate(0,neckTopY);
  ribbons.forEach((rc,i) => {
    const spread=(i-(ribbons.length-1)/2)*0.34; const sway=Math.sin(phase*1.4+i*1.7)*0.5;
    gctx.beginPath(); gctx.moveTo(spread*R,0); gctx.quadraticCurveTo(spread*R+sway*R*0.8,R*0.85,spread*R+sway*R*1.3,R*1.75);
    gctx.lineWidth=R*0.13; gctx.strokeStyle=rc; gctx.lineCap='round'; gctx.stroke();
  });
  gctx.restore();

  // túnica ampla e estampada (em vez de camisa justa) — inspirada nas capas floridas de referência
  const shH=R*0.4, wH=R*0.72;
  gctx.beginPath(); gctx.moveTo(-shH,shoulderY); gctx.lineTo(shH,shoulderY);
  gctx.quadraticCurveTo(shH*1.3,(shoulderY+hipY)*0.5,wH,hipY); gctx.lineTo(-wH,hipY);
  gctx.quadraticCurveTo(-shH*1.3,(shoulderY+hipY)*0.5,-shH,shoulderY); gctx.closePath();
  const torsoGrad = gctx.createLinearGradient(-shH,shoulderY,shH,hipY);
  torsoGrad.addColorStop(0,shade(shirtColor,0.14)); torsoGrad.addColorStop(0.55,shirtColor); torsoGrad.addColorStop(1,shade(shirtColor,-0.14));
  gctx.fillStyle=torsoGrad; gctx.fill();
  gctx.lineWidth=2*devicePixelRatio; gctx.strokeStyle='rgba(0,0,0,0.3)'; gctx.stroke();
  gctx.save(); gctx.clip();
  gctx.fillStyle='rgba(255,255,255,0.2)';
  for(let dy=shoulderY+R*0.1; dy<hipY; dy+=R*0.3){ for(let dx=-wH*0.85; dx<wH*0.85; dx+=R*0.3){ gctx.beginPath(); gctx.arc(dx,dy,R*0.045,0,Math.PI*2); gctx.fill(); } }
  const printColor = shade(maskAccent, shirtColor===maskAccent?0.3:0.05);
  gctx.fillStyle = printColor; gctx.globalAlpha=0.4;
  for(let dy=shoulderY+R*0.32; dy<hipY; dy+=R*0.42){
    for(let dx=(Math.round(dy)%2===0?-wH*0.7:-wH*0.45); dx<wH*0.9; dx+=R*0.42){
      gctx.beginPath(); gctx.arc(dx,dy,R*0.065,0,Math.PI*2); gctx.fill();
    }
  }
  gctx.globalAlpha=1;
  gctx.restore();

  gctx.fillStyle=skin; gctx.fillRect(-R*0.13,neckTopY,R*0.26,shoulderY-neckTopY+2*devicePixelRatio);

  gctx.translate(0,neckTopY-R*0.62);
  if(hat!=='none') drawHat(gctx, R, hat, hatColor, hatAccent);
  drawProceduralMask(gctx, R, maskStyle, maskAccent, facePattern, isPlayer, hasMustache);
  gctx.restore();

  if(isPlayer){
    gctx.save(); gctx.beginPath(); gctx.arc(x,y,R*1.5,0,Math.PI*2);
    gctx.strokeStyle='rgba(242,183,5,0.28)'; gctx.lineWidth=1.5*devicePixelRatio;
    gctx.setLineDash([5*devicePixelRatio,5*devicePixelRatio]); gctx.stroke(); gctx.setLineDash([]); gctx.restore();
  }
}

// ---------- chapéus: cone com pompom, aba larga, boina e feltro ----------
function drawHat(ctx, R, type, color, accent){
  ctx.save();
  const topY = -R*0.95;
  if(type==='cone'){
    ctx.beginPath();
    ctx.moveTo(-R*0.46, topY+R*0.08); ctx.lineTo(R*0.46, topY+R*0.08); ctx.lineTo(0, topY-R*0.85);
    ctx.closePath();
    const g = ctx.createLinearGradient(0,topY-R*0.85,0,topY+R*0.08);
    g.addColorStop(0,shade(color,0.12)); g.addColorStop(1,shade(color,-0.1));
    ctx.fillStyle=g; ctx.fill();
    ctx.strokeStyle='rgba(50,25,10,0.4)'; ctx.lineWidth=R*0.035; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0,topY+R*0.08,R*0.48,R*0.09,0,0,Math.PI*2); ctx.fillStyle=shade(color,-0.15); ctx.fill();
    ctx.beginPath(); ctx.arc(0,topY-R*0.85,R*0.09,0,Math.PI*2); ctx.fillStyle=accent; ctx.fill();
  } else if(type==='brim'){
    ctx.beginPath(); ctx.ellipse(0,topY+R*0.1,R*0.75,R*0.17,0,0,Math.PI*2);
    ctx.fillStyle=shade(color,-0.08); ctx.fill();
    ctx.strokeStyle=accent; ctx.lineWidth=R*0.045; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0,topY-R*0.02,R*0.36,R*0.26,0,Math.PI,0); ctx.closePath();
    ctx.fillStyle=color; ctx.fill();
  } else if(type==='cap'){
    ctx.beginPath(); ctx.arc(0,topY+R*0.1,R*0.4,Math.PI,0); ctx.closePath();
    ctx.fillStyle=color; ctx.fill();
    ctx.strokeStyle='rgba(50,25,10,0.3)'; ctx.lineWidth=R*0.03; ctx.stroke();
    ctx.beginPath(); ctx.arc(R*0.26,topY+R*0.06,R*0.07,0,Math.PI*2); ctx.fillStyle=accent; ctx.fill();
  } else {
    ctx.beginPath(); ctx.ellipse(0,topY+R*0.16,R*0.58,R*0.12,0,0,Math.PI*2);
    ctx.fillStyle=shade(color,-0.18); ctx.fill();
    const rr = R*0.1;
    ctx.beginPath();
    ctx.moveTo(-R*0.3+rr,topY-R*0.24); ctx.lineTo(R*0.3-rr,topY-R*0.24); ctx.quadraticCurveTo(R*0.3,topY-R*0.24,R*0.3,topY-R*0.24+rr);
    ctx.lineTo(R*0.3,topY+R*0.1); ctx.lineTo(-R*0.3,topY+R*0.1); ctx.lineTo(-R*0.3,topY-R*0.24+rr);
    ctx.quadraticCurveTo(-R*0.3,topY-R*0.24,-R*0.3+rr,topY-R*0.24); ctx.closePath();
    ctx.fillStyle=color; ctx.fill();
    ctx.fillStyle=accent; ctx.fillRect(-R*0.3,topY+R*0.02,R*0.6,R*0.055);
  }
  ctx.restore();
}

function drawProceduralMask(ctx, R, style, accent, pattern, isPlayer, hasMustache){
  const baseCream = isPlayer ? '#F3ECDA' : '#EFE3C4';
  function silhouette(){
    ctx.beginPath();
    if(style===0){
      const w=R*0.58, h=R*0.72;
      ctx.moveTo(0,h); ctx.quadraticCurveTo(-w,h*0.75,-w,0); ctx.quadraticCurveTo(-w,-h*0.55,-w*0.55,-h*0.62);
      ctx.lineTo(-w*0.3,-h*0.95); ctx.lineTo(-w*0.05,-h*0.62); ctx.lineTo(w*0.05,-h*0.95); ctx.lineTo(w*0.3,-h*0.62);
      ctx.quadraticCurveTo(w,-h*0.55,w,0); ctx.quadraticCurveTo(w,h*0.75,0,h);
    } else if(style===1){
      const w=R*0.58, h=R*0.7;
      ctx.moveTo(-w*0.5,-h*0.55); ctx.lineTo(-w*0.75,-h*1.05); ctx.lineTo(-w*0.15,-h*0.72);
      ctx.quadraticCurveTo(0,-h*0.8,w*0.15,-h*0.72); ctx.lineTo(w*0.75,-h*1.05); ctx.lineTo(w*0.5,-h*0.55);
      ctx.quadraticCurveTo(w,-h*0.2,w,h*0.15); ctx.quadraticCurveTo(w,h*0.75,0,h); ctx.quadraticCurveTo(-w,h*0.75,-w,h*0.15);
      ctx.quadraticCurveTo(-w,-h*0.2,-w*0.5,-h*0.55);
    } else if(style===2){
      const w=R*0.56, h=R*0.72, rad=R*0.14;
      ctx.moveTo(-w+rad,-h); ctx.lineTo(w-rad,-h); ctx.quadraticCurveTo(w,-h,w,-h+rad); ctx.lineTo(w,h-rad);
      ctx.quadraticCurveTo(w,h,w-rad,h); ctx.lineTo(-w+rad,h); ctx.quadraticCurveTo(-w,h,-w,h-rad);
      ctx.lineTo(-w,-h+rad); ctx.quadraticCurveTo(-w,-h,-w+rad,-h);
    } else {
      ctx.ellipse(0,0,R*0.6,R*0.75,0,0,Math.PI*2);
    }
    ctx.closePath();
  }
  silhouette();
  const grad = ctx.createLinearGradient(-R*0.6,-R*0.75,R*0.6,R*0.75);
  grad.addColorStop(0,shade(baseCream,0.10)); grad.addColorStop(0.55,baseCream); grad.addColorStop(1,shade(baseCream,-0.12));
  ctx.fillStyle=grad; ctx.fill();
  ctx.lineWidth=2*devicePixelRatio; ctx.strokeStyle='rgba(60,30,10,0.55)'; ctx.stroke();

  ctx.save(); silhouette(); ctx.clip();
  if(pattern==='split'){ ctx.fillStyle=accent; ctx.fillRect(0,-R,R,R*2); }
  else if(pattern==='band'){ ctx.fillStyle=accent; ctx.fillRect(-R,-R*0.28,R*2,R*0.22); }
  else if(pattern==='dots'){ ctx.fillStyle=accent; [[-R*0.32,R*0.28],[R*0.32,R*0.28],[0,R*0.5]].forEach(([dx,dy])=>{ ctx.beginPath(); ctx.arc(dx,dy,R*0.08,0,Math.PI*2); ctx.fill(); }); }
  else if(pattern==='whiskers'){
    ctx.strokeStyle=accent; ctx.lineWidth=R*0.05; ctx.lineCap='round';
    for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(R*0.1,R*0.15+i*R*0.1); ctx.lineTo(R*0.55,R*0.05+i*R*0.14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R*0.1,R*0.15+i*R*0.1); ctx.lineTo(-R*0.55,R*0.05+i*R*0.14); ctx.stroke(); }
  }
  else if(pattern==='petals'){
    [[-R*0.32,-R*0.42],[R*0.32,-R*0.42],[-R*0.36,R*0.5],[R*0.36,R*0.5]].forEach(([dx,dy]) => {
      for(let k=0;k<5;k++){
        const a = k*(Math.PI*2/5);
        ctx.beginPath(); ctx.ellipse(dx+Math.cos(a)*R*0.085,dy+Math.sin(a)*R*0.085,R*0.065,R*0.04,a,0,Math.PI*2);
        ctx.fillStyle=accent; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(dx,dy,R*0.04,0,Math.PI*2); ctx.fillStyle=shade(accent,0.4); ctx.fill();
    });
  }
  ctx.restore();

  // sobrancelhas
  ctx.strokeStyle='rgba(55,32,15,0.7)'; ctx.lineWidth=R*0.045; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(-R*0.34,-R*0.15); ctx.quadraticCurveTo(-R*0.2,-R*0.24,-R*0.07,-R*0.16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(R*0.34,-R*0.15); ctx.quadraticCurveTo(R*0.2,-R*0.24,R*0.07,-R*0.16); ctx.stroke();

  ctx.beginPath(); ctx.moveTo(0,-R*0.5); ctx.lineTo(0,R*0.3); ctx.strokeStyle='rgba(60,30,10,0.3)'; ctx.lineWidth=R*0.07; ctx.stroke();

  // olhos com brilho
  ctx.beginPath(); ctx.arc(-R*0.2,0,R*0.085,0,Math.PI*2); ctx.arc(R*0.2,0,R*0.085,0,Math.PI*2); ctx.fillStyle='#1B1035'; ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(-R*0.17,-R*0.03,R*0.022,0,Math.PI*2); ctx.arc(R*0.23,-R*0.03,R*0.022,0,Math.PI*2); ctx.fill();

  // bochechas coradas
  ctx.fillStyle='rgba(196,88,68,0.32)';
  ctx.beginPath(); ctx.ellipse(-R*0.36,R*0.22,R*0.1,R*0.075,0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(R*0.36,R*0.22,R*0.1,R*0.075,0,0,Math.PI*2); ctx.fill();

  if(hasMustache){
    ctx.fillStyle='rgba(42,26,16,0.85)';
    ctx.beginPath();
    ctx.moveTo(0,R*0.3); ctx.quadraticCurveTo(R*0.04,R*0.26,R*0.24,R*0.32);
    ctx.quadraticCurveTo(R*0.1,R*0.39,0,R*0.34);
    ctx.quadraticCurveTo(-R*0.1,R*0.39,-R*0.24,R*0.32);
    ctx.quadraticCurveTo(-R*0.04,R*0.26,0,R*0.3);
    ctx.fill();
  }

  ctx.beginPath(); ctx.moveTo(-R*0.13,R*0.46); ctx.quadraticCurveTo(0,R*0.54,R*0.13,R*0.46);
  ctx.strokeStyle='rgba(48,20,15,0.55)'; ctx.lineWidth=R*0.04; ctx.lineCap='round'; ctx.stroke();
}

// ---------- fim de partida e tela de resultados ----------
function endMatch(reason){
  running = false;
  if(animFrame) cancelAnimationFrame(animFrame);
  stopBackgroundMusic();
  confirmed += boldnessAtRisk; boldnessAtRisk = 0; // cortesia: confirma o que sobrou ao final
  document.getElementById('pause-overlay').classList.remove('show');
  showScreen('end');

  let title, sub;
  if(reason==='discovered'){
    if(confirmed >= boldnessGoal){
      title = 'Você foi ousado, mas não conseguiu desaparecer.';
      sub = 'Duas acusações certas encerraram o disfarce — mas a ousadia valeu a pena.';
    } else {
      title = 'Foi descoberto antes da hora.';
      sub = 'Duas acusações certas, e a ousadia mínima nem chegou perto.';
    }
    sfx('lose');
  } else if(reason==='win'){
    title = 'Você escapou com o bloco inteiro!';
    sub = 'Disfarce intacto e ousadia de sobra até o fim da folia.';
    sfx('win');
  } else {
    title = 'Você se escondeu bem, mas faltou ousadia.';
    sub = 'Sobreviveu os 5 minutos inteiros — só faltou arriscar mais.';
    sfx('lose');
  }
  document.getElementById('end-title').textContent = title;
  document.getElementById('end-sub').textContent = sub;
  document.getElementById('end-score').textContent = confirmed;
  document.getElementById('end-mult').textContent = '×'+bestMultiplier.toFixed(1);
  document.getElementById('end-peraltagens').textContent = stats.peraltagensDone;
  document.getElementById('end-avoided').textContent = stats.wrongAccusations;
  document.getElementById('end-steptime').textContent = Math.round(stats.stepTime)+'s';
  document.getElementById('end-critical').textContent = stats.criticalSuspicionCount;

  const ratio = confirmed / boldnessGoal;
  let stars = 1;
  if(ratio >= 0.7) stars++;
  if(ratio >= 1.05 && stats.correctAccusations===0) stars++;
  stars = clamp(stars,1,3);
  document.querySelectorAll('#end-stars .star').forEach((el,i) => el.classList.toggle('lit', i<stars));
}
