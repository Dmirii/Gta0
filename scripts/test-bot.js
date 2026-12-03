'use strict';

// Тестовый бот для VAULT RUNNER // PROTOCOL ARGON
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const dom = new JSDOM(html, {
  url: 'https://dmirii.github.io/Gta0/',
  pretendToBeVisual: true,
  resources: 'usable',
  runScripts: 'dangerously',
  storageQuota: 10_000_000,
});

// ==================== МОК CanvasRenderingContext2D ====================
function createMockContext() {
  return {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
    globalCompositeOperation: 'source-over', imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high', font: '16px sans-serif', textAlign: 'start',
    textBaseline: 'alphabetic', direction: 'ltr', shadowColor: '#000',
    shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
    fillRect: () => {}, strokeRect: () => {}, clearRect: () => {},
    beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, arc: () => {},
    ellipse: () => {}, rect: () => {}, closePath: () => {}, fill: () => {},
    stroke: () => {}, clip: () => {}, createPattern: () => ({}), drawImage: () => {},
    fillText: () => {}, strokeText: () => {}, measureText: () => ({ width: 0 }),
    save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {},
    scale: () => {}, transform: () => {}, setTransform: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    setLineDash: () => {}, getLineDash: () => [], lineDashOffset: 0,
    rect: () => {}, isPointInPath: () => false,
  };
}

const mockCtx = createMockContext();
dom.window.HTMLCanvasElement.prototype.getContext = function () { return mockCtx; };
dom.window.HTMLCanvasElement.prototype.toDataURL = function () { return 'data:image/png;base64,mock'; };

// ==================== МОК AudioContext ====================
function createMockBuffer() {
  return {
    getChannelData: () => new Float32Array(1024),
    copyToChannel: () => {},
    duration: 1, length: 1024, numberOfChannels: 1, sampleRate: 44100,
  };
}

function makeAudioParam() {
  return {
    setValueAtTime: () => {}, value: 0,
    linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {},
    setTargetAtTime: () => {}, setValueCurveAtTime: () => {},
    cancelScheduledValues: () => {}, cancelAndHoldAtTime: () => {},
  };
}

const AudioContextStub = function () {
  this.state = 'running';
  this.currentTime = 0;
  this.createOscillator = () => ({
    connect: () => {}, start: () => {}, stop: () => {},
    frequency: makeAudioParam(), type: 'sine',
    detune: makeAudioParam(),
  });
  this.createGain = () => ({ connect: () => {}, gain: makeAudioParam() });
  this.createAnalyser = () => ({
    connect: () => {}, getFloatTimeDomainData: () => {}, fftSize: 2048,
  });
  this.createBufferSource = () => ({
    connect: () => {}, start: () => {}, stop: () => {}, buffer: null,
  });
  this.createBuffer = () => createMockBuffer();
  this.createDynamicsCompressor = () => ({
    connect: () => {},
    threshold: makeAudioParam(), knee: makeAudioParam(), ratio: makeAudioParam(),
    attack: makeAudioParam(), release: makeAudioParam(),
  });
  this.createBiquadFilter = () => ({ connect: () => {}, frequency: makeAudioParam(), Q: makeAudioParam(), gain: makeAudioParam(), type: 'lowpass' });
  this.createChannelMerger = () => ({ connect: () => {} });
  this.createChannelSplitter = () => ({ connect: () => {} });
  this.createConvolver = () => ({ connect: () => {}, buffer: null });
  this.createDelay = () => ({ connect: () => {}, delayTime: makeAudioParam() });
  this.createWaveShaper = () => ({ connect: () => {}, curve: null });
  this.createPanner = () => ({ connect: () => {}, positionX: makeAudioParam(), positionY: makeAudioParam(), positionZ: makeAudioParam() });
  this.createStereoPanner = () => ({ connect: () => {}, pan: makeAudioParam() });
  this.decodeAudioData = () => Promise.resolve(createMockBuffer());
  this.resume = () => Promise.resolve();
  this.suspend = () => Promise.resolve();
  this.close = () => Promise.resolve();
};
dom.window.AudioContext = AudioContextStub;
dom.window.webkitAudioContext = AudioContextStub;
dom.window.HTMLAudioElement.prototype.play = function () { return Promise.resolve(); };

// ==================== МОК performance.now и requestAnimationFrame ====================
let mockNow = 0;
Object.defineProperty(dom.window, 'performance', {
  configurable: true,
  value: {
    now: () => { mockNow += 16; return mockNow; },
    timeOrigin: Date.now(),
  },
});

let rafId = 0;
const rafCallbacks = new Map();
dom.window.requestAnimationFrame = (cb) => {
  rafId++;
  rafCallbacks.set(rafId, cb);
  return rafId;
};
dom.window.cancelAnimationFrame = (id) => rafCallbacks.delete(id);

// ==================== Загрузка скриптов ====================
const win = dom.window;
const audioJs = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
const worldJs = fs.readFileSync(path.join(__dirname, '..', 'js', 'world.js'), 'utf8');
const gameJs = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');

try { win.eval(audioJs); console.log('OK: audio.js'); } catch (e) { console.log('ERROR audio.js: ' + e.message); process.exit(1); }
try { win.eval(worldJs); console.log('OK: world.js'); } catch (e) { console.log('ERROR world.js: ' + e.message); process.exit(1); }

// Экспонируем внутренние переменные игры для тестирования
const testExposedGameJs = gameJs.replace(
  /requestAnimationFrame\(frame\);\n\}\)\(\);/,
  `requestAnimationFrame(frame);\nwindow.__test_expose = {\n  keys, player, mission, enemies, world, currentSector, sectorContracts, deadendTriggered, setOverlayState, completeMission, damagePlayer, pickNextMission, advanceToNextSector, depotService, saveProgress, resetRun, update,\n  get gameState() { return gameState; },\n};\n})();`
);
try { win.eval(testExposedGameJs); console.log('OK: game.js'); } catch (e) { console.log('ERROR game.js: ' + e.message); process.exit(1); }

// ==================== Симуляция ====================
setImmediate(() => {
  const g = win;
  const doc = g.document;
  console.log('OK: init, начинаем симуляцию');

  const exp = g.__test_expose;
  if (!exp) {
    console.log('ERROR: __test_expose не найден');
    dom.window.close();
    process.exit(1);
  }
  console.log('OK: __test_expose найден');

  // === Прямое управление клавишами ===
  function keyDown(code) { exp.keys[code] = true; }
  function keyUp(code) { exp.keys[code] = false; }

  // Начинаем заезд — имитируем Enter как в реальной игре
  const enterEv = new g.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
  g.dispatchEvent(enterEv);
  console.log('START: Enter нажат');

  let ticks = 0;
  const maxTicks = 1200;
  let sectorVisited = new Set();
  let fuelWarnings = 0;
  let deadendReached = false;
  let cargoDelivered = false;
  let bossKilled = false;
  let minFuel = 100;
  let missionsCompleted = 0;

  // Находим игровой цикл frame
  let frameCb = null;
  for (const [id, cb] of rafCallbacks) {
    frameCb = cb;
  }

  if (!frameCb) {
    console.log('ERROR: не найден игровой цикл frame');
    dom.window.close();
    process.exit(1);
  }
  console.log('OK: найден игровой цикл frame');

  function tick() {
    ticks++;

    // Управление: каждые 15 тиков меняем направление
    if (ticks % 15 === 0) {
      keyUp('KeyW'); keyUp('KeyS'); keyUp('KeyA'); keyUp('KeyD');
      const r = Math.random();
      if (r < 0.45) keyDown('KeyW');
      else if (r < 0.7) keyDown('KeyS');
      else if (r < 0.85) keyDown('KeyA');
      else keyDown('KeyD');
    }

    // Матрица каждые 40 тиков
    if (ticks % 40 === 0) {
      keyDown('ShiftLeft');
      setImmediate(() => keyUp('ShiftLeft'));
    }

    // Запускаем один кадр игры
    try {
      exp.update(1 / 60);
    } catch (e) {
      console.log(`ERROR в кадре ${ticks}: ${e.message}`);
    }

    // Читаем состояние через expose
    const p = exp.player;
    const m = exp.mission;
    const gs = exp.gameState;

    // Лог каждые 100 тиков
    if (ticks % 100 === 0) {
      const fuelPct = p ? Math.round(p.fuel / p.maxFuel * 100) : 'N/A';
      console.log(`Тик ${ticks}: состояние=${gs}, топливо=${fuelPct}%, HP=${p ? Math.round(p.hp) : 'N/A'}, coords=${p ? `X:${Math.round(p.x)} Y:${Math.round(p.y)}` : 'N/A'}, сектор=${exp.world && exp.world.sector ? exp.world.sector.id : '?'}, миссия=${m ? m.type : 'none'}`);
    }

    // Топливо
    if (p && p.fuel !== undefined) {
      if (p.fuel < minFuel) minFuel = p.fuel;
      if (p.fuel <= 0 && ticks > 60) fuelWarnings++;
    }

    // Секторы
    if (exp.world && exp.world.sector) sectorVisited.add(exp.world.sector.id);

    // Deadend
    if (gs === 'deadend') {
      deadendReached = true;
      console.log('DEADEND_REACHED');
    }

    // Доставка
    if (m && m.type === 'deliver' && m.stage === 'transit' && m.currentCp >= m.checkpoints.length) {
      cargoDelivered = true;
      console.log('CARGO_DELIVERED');
    }

    // Рестарт при смерти (Enter)
    if (gs === 'dead' && ticks % 20 === 0) {
      const enterEv = new g.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
      g.dispatchEvent(enterEv);
    }

    // Босс
    if (exp.enemies) {
      const boss = exp.enemies.find(e => e.kind === 'boss');
      if (boss && !bossKilled) { boss.hp = 0; bossKilled = true; console.log('BOSS_KILLED'); }
    }

    if (ticks >= maxTicks) { stop(); return; }
  }

  function stop() {
    const p = exp.player;
    const m = exp.mission;
    console.log(`\n=== ТЕСТ ЗАВЕРШЕН (${ticks} тиков) ===`);
    console.log(`Состояние: ${exp.gameState}`);
    console.log(`Секторы: ${[...sectorVisited].join(', ') || 'нет'}`);
    console.log(`Топливо: ${p ? Math.round(p.fuel / p.maxFuel * 100) : 'N/A'}% (min: ${Math.round(minFuel / 100 * 100)}%)`);
    console.log(`HP: ${p ? Math.round(p.hp) : 'N/A'} / ${p ? p.maxHp : 'N/A'}`);
    console.log(`Координаты: ${p ? `X:${Math.round(p.x)} Y:${Math.round(p.y)}` : 'N/A'}`);
    console.log(`Контрактов завершено: ${missionsCompleted}`);
    console.log(`Топливо предупреждений: ${fuelWarnings}`);
    console.log(`Тупик: ${deadendReached}`);
    console.log(`Груз доставлен: ${cargoDelivered}`);
    console.log(`Босс убит: ${bossKilled}`);
    console.log(`Миссия: ${m ? m.type + '/' + m.stage : 'нет'}`);
    console.log(`Счет: ${p ? Math.floor(p.score) : 0}`);
    console.log(`Крышки: ${p ? Math.floor(p.caps) : 0}`);
    dom.window.close();
    process.exit(0);
  }

  const interval = setInterval(tick, 16);
});
