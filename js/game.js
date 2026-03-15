/* ══════════════════════════════════════════
   Toy Sprint — Game Logic
   ══════════════════════════════════════════ */

// ── Config ──
const TOYS = [
  { emoji: '🧸', name: 'bear', value: 3 },
  { emoji: '🚗', name: 'car', value: 5 },
  { emoji: '🚀', name: 'rocket', value: 8 },
  { emoji: '🦆', name: 'duck', value: 2 },
  { emoji: '🤖', name: 'robot', value: 10 },
];

const SPARKLE_COLORS = ['#FFD23F','#FF6B9D','#3A86FF','#2EC4B6','#9B5DE5','#FF8C42','#fff'];

// ── 5 Levels ──
const LEVELS = [
  { level: 1, name: 'Very Slow', color: 'var(--green)',   spawnInterval: 3200, beltSpeed: 1.8,  jitter: 800, bombChance: 0.05, goldenChance: 0.06, scoreToNext: 80   },
  { level: 2, name: 'Slow',      color: 'var(--blue)',    spawnInterval: 2400, beltSpeed: 2.8,  jitter: 600, bombChance: 0.08, goldenChance: 0.07, scoreToNext: 200  },
  { level: 3, name: 'Medium',    color: 'var(--yellow)',  spawnInterval: 1600, beltSpeed: 4.0,  jitter: 500, bombChance: 0.10, goldenChance: 0.08, scoreToNext: 400  },
  { level: 4, name: 'Fast',      color: 'var(--orange)',  spawnInterval: 1000, beltSpeed: 5.5,  jitter: 400, bombChance: 0.13, goldenChance: 0.09, scoreToNext: 700  },
  { level: 5, name: 'Very Fast', color: 'var(--red)',     spawnInterval: 600,  beltSpeed: 7.5,  jitter: 300, bombChance: 0.15, goldenChance: 0.10, scoreToNext: null  },
];

// ── State ──
let game = {};
let spawnTimer = null;
let activeToys = [];

function getLevelConfig() {
  return LEVELS[game.level - 1];
}

function resetState() {
  game = {
    money: 0,
    score: 0,
    lives: 5,
    combo: 0,
    comboTimer: null,
    level: 1,
    running: false,
  };
}

// ── Init cosmetics ──
(function() {
  const stars = document.getElementById('stars');
  if (stars) {
    for (let i = 0; i < 50; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.style.left = Math.random()*100+'%';
      s.style.top = Math.random()*100+'%';
      s.style.animationDelay = Math.random()*3+'s';
      s.style.width = s.style.height = (1+Math.random()*2.5)+'px';
      stars.appendChild(s);
    }
  }
  const belt = document.getElementById('beltStripes');
  if (belt) {
    for (let i = 0; i < 80; i++) {
      const s = document.createElement('div');
      s.className = 'belt-stripe';
      belt.appendChild(s);
    }
  }
})();

// ── UI update ──
function updateHUD() {
  const cfg = getLevelConfig();
  document.getElementById('moneyVal').textContent = game.money + ' pts';
  document.getElementById('scoreVal').textContent = game.score;
  document.getElementById('livesVal').textContent = game.lives;
  document.getElementById('levelVal').textContent = game.level;
  document.getElementById('levelName').textContent = cfg.name;
  document.getElementById('levelName').style.color = cfg.color;

  const comboMult = Math.min(1 + Math.floor(game.combo / 3), 10);
  document.getElementById('comboLabel').textContent = 'Combo x' + comboMult;
  document.getElementById('comboBar').style.width = Math.min((game.combo % 3) / 3 * 100, 100) + '%';

  if (cfg.scoreToNext !== null) {
    const prevThreshold = game.level > 1 ? LEVELS[game.level - 2].scoreToNext : 0;
    const needed = cfg.scoreToNext - prevThreshold;
    const progress = game.score - prevThreshold;
    const pct = Math.min(Math.max(progress / needed * 100, 0), 100);
    document.getElementById('levelProgressBar').style.width = pct + '%';
    document.getElementById('levelProgressText').textContent = game.score + ' / ' + cfg.scoreToNext + ' pts';
    document.getElementById('levelProgressWrap').style.display = '';
  } else {
    document.getElementById('levelProgressBar').style.width = '100%';
    document.getElementById('levelProgressText').textContent = 'MAX LEVEL!';
  }

  const beltDur = Math.max(0.6, 3.5 - (cfg.beltSpeed - 1.8) * 0.4);
  document.getElementById('beltStripes').style.animationDuration = beltDur + 's';
}

// ── Level check ──
function checkLevelUp() {
  if (game.level >= 5) return;
  const cfg = getLevelConfig();
  if (cfg.scoreToNext !== null && game.score >= cfg.scoreToNext) {
    game.level++;
    showLevelUpBanner();
    sfx.levelUp();
    updateHUD();
  }
}

function showLevelUpBanner() {
  const cfg = getLevelConfig();
  const banner = document.createElement('div');
  banner.className = 'level-up-banner';
  banner.innerHTML = `
    <div class="lu-title" style="color:${cfg.color}">⚡ LEVEL ${game.level} ⚡</div>
    <div class="lu-sub">${cfg.name}</div>
  `;
  document.getElementById('factory').appendChild(banner);
  banner.addEventListener('animationend', () => banner.remove());
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  createSparkles(cx, cy, 20);
}

// ── Start ──
function startGame() {
  resetState();
  game.running = true;
  activeToys.forEach(t => t.el && t.el.remove());
  activeToys = [];

  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('gameOverOverlay').classList.remove('active');
  updateHUD();
  scheduleSpawn();
}

// ── Spawn ──
function scheduleSpawn() {
  if (!game.running) return;
  const cfg = getLevelConfig();
  const jitter = (Math.random() - 0.5) * cfg.jitter;
  spawnTimer = setTimeout(() => {
    spawnToy();
    scheduleSpawn();
  }, cfg.spawnInterval + jitter);
}

function spawnToy() {
  if (!game.running) return;
  const cfg = getLevelConfig();

  const isGolden = Math.random() < cfg.goldenChance;
  const isBomb = !isGolden && Math.random() < cfg.bombChance;

  let toyData;
  if (isBomb) {
    toyData = { emoji: '💣', name: 'bomb', value: 0, isBomb: true, isGolden: false };
  } else {
    const base = TOYS[Math.floor(Math.random() * TOYS.length)];
    toyData = { ...base, isBomb: false, isGolden };
  }

  const el = document.createElement('div');
  el.className = 'toy';
  el.textContent = toyData.emoji;
  if (toyData.isGolden) el.classList.add('golden');
  if (toyData.isBomb) el.classList.add('bomb');

  const area = document.getElementById('conveyorArea');
  area.appendChild(el);

  if (!toyData.isBomb) {
    const mach = document.getElementById('mach-' + toyData.name);
    if (mach) {
      mach.classList.remove('dropping');
      void mach.offsetWidth;
      mach.classList.add('dropping');
      setTimeout(() => mach.classList.remove('dropping'), 500);
    }
  }

  const toyObj = {
    el,
    data: toyData,
    x: -60,
    speed: cfg.beltSpeed + Math.random() * 1.0,
    alive: true,
  };

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    captureToy(toyObj, e.clientX, e.clientY);
  });

  el.style.left = toyObj.x + 'px';
  activeToys.push(toyObj);
}

// ── Capture ──
function captureToy(toyObj, cx, cy) {
  if (!toyObj.alive || !game.running) return;
  toyObj.alive = false;

  if (toyObj.data.isBomb) {
    game.lives--;
    game.combo = 0;
    createPop(cx, cy, '-1 ❤️', 'var(--red)', 1.6);
    flashMiss();
    sfx.bomb();
    toyObj.el.style.transition = 'transform 0.2s, opacity 0.2s';
    toyObj.el.style.transform = 'scale(2)';
    toyObj.el.style.opacity = '0';
    setTimeout(() => toyObj.el.remove(), 300);
    updateHUD();
    if (game.lives <= 0) endGame();
    return;
  }

  game.combo++;
  const comboMult = Math.min(1 + Math.floor(game.combo / 3), 10);
  let baseVal = toyObj.data.value;
  if (toyObj.data.isGolden) baseVal = 25 + Math.floor(Math.random() * 15);
  const earned = baseVal * comboMult;
  game.money += earned;
  game.score += earned;

  checkLevelUp();

  createPop(cx, cy, '+' + earned + ' pts', toyObj.data.isGolden ? 'var(--yellow)' : 'var(--green)', toyObj.data.isGolden ? 2 : 1.3);
  if (toyObj.data.isGolden) sfx.golden(); else sfx.capture();
  if (comboMult >= 3) createPop(cx, cy - 30, 'x' + comboMult + '!', 'var(--pink)', 1.1);
  createSparkles(cx, cy, toyObj.data.isGolden ? 16 : 8);

  toyObj.el.style.transition = 'transform 0.15s, opacity 0.15s';
  toyObj.el.style.transform = 'scale(1.8)';
  toyObj.el.style.opacity = '0';
  setTimeout(() => toyObj.el.remove(), 200);

  clearTimeout(game.comboTimer);
  game.comboTimer = setTimeout(() => { game.combo = 0; updateHUD(); }, 2500);

  updateHUD();
}

// ── Game loop ──
let lastTime = 0;
function gameLoop(timestamp) {
  if (!game.running) { lastTime = 0; requestAnimationFrame(gameLoop); return; }
  const dt = lastTime ? (timestamp - lastTime) / 16.67 : 1;
  lastTime = timestamp;

  const vw = window.innerWidth;
  for (let i = activeToys.length - 1; i >= 0; i--) {
    const t = activeToys[i];
    if (!t.alive && !t.el.parentNode) { activeToys.splice(i, 1); continue; }
    if (!t.alive) continue;

    const cfg = getLevelConfig();
    t.speed = cfg.beltSpeed + (t.speed - Math.floor(t.speed));
    t.x += t.speed * dt;
    t.el.style.left = t.x + 'px';

    if (t.x > vw + 60) {
      t.alive = false;
      t.el.remove();
      activeToys.splice(i, 1);

      if (!t.data.isBomb) {
        game.lives--;
        game.combo = 0;
        flashMiss();
        updateHUD();
        if (game.lives <= 0) endGame();
      }
    }
  }
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);

// ── End game ──
function endGame() {
  game.running = false;
  clearTimeout(spawnTimer);
  stopMusic();
  initAudio();
  if (audioCtx && audioCtx.state !== 'suspended') {
    const t = audioCtx.currentTime;
    const sad = [NOTE.E4, NOTE.D4, NOTE.C4, NOTE.B3];
    sad.forEach((f, i) => {
      playNote(f, t + i * 0.2, 0.35, 0.12, 'triangle', audioCtx.destination);
    });
  }
  document.getElementById('finalScore').textContent = 'Score: ' + game.score;
  document.getElementById('finalMoney').textContent = 'Points Earned: ' + game.money + '  •  Reached Level ' + game.level + ' (' + getLevelConfig().name + ')';
  document.getElementById('gameOverOverlay').classList.add('active');
}

// ── Effects ──
function createPop(x, y, text, color, size) {
  const el = document.createElement('div');
  el.className = 'capture-pop';
  el.textContent = text;
  el.style.left = x - 30 + 'px';
  el.style.top = y - 20 + 'px';
  el.style.color = color;
  el.style.fontSize = size + 'rem';
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function createSparkles(cx, cy, count) {
  for (let i = 0; i < count; i++) {
    const s = document.createElement('div');
    s.className = 'sparkle';
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
    const dist = 30 + Math.random() * 50;
    s.style.left = cx + 'px';
    s.style.top = cy + 'px';
    s.style.background = SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)];
    s.style.setProperty('--sx', Math.cos(angle) * dist + 'px');
    s.style.setProperty('--sy', Math.sin(angle) * dist + 'px');
    s.style.width = s.style.height = (3 + Math.random() * 6) + 'px';
    document.body.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
  }
}

function flashMiss() {
  const f = document.createElement('div');
  f.className = 'miss-flash';
  document.getElementById('factory').appendChild(f);
  f.addEventListener('animationend', () => f.remove());
  sfx.miss();
}
