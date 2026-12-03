import { BASE_X, BUILDINGS, PHASES, UPGRADES, UPGRADE_COST, advance, build, buyUpgrade, startPhase, step } from './defesa.mjs';

import { createBattleAudio, createBattleEffects, unitY } from './batalha.mjs';

const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const audio = createBattleAudio(byId('sound'));
const effects = createBattleEffects(context, audio, BASE_X);
const fieldWidth = canvas.width;
const fieldHeight = canvas.height;

function resizeCanvas() {
  const { width, height } = canvas.getBoundingClientRect();
  const density = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  context.setTransform(canvas.width / fieldWidth, 0, 0, canvas.height / fieldHeight, 0, 0);
  context.imageSmoothingQuality = 'high';
}
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener('resize', resizeCanvas);
const labels = Object.fromEntries([
  'health', 'health-bar', 'gold', 'souls', 'phase', 'phase-name', 'wave', 'instructions',
].map(id => [id, byId(id)]));
const saveKey = 'base-aliada-campanha-v1';
let state = loadCampaign();
let savedCheckpoint;
let shownReportSouls;
let selected = 'quartel';
let shownStatus;
let previousTime;
let accumulator = 0;
let shownWave = '';

function loadCampaign() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (Number.isInteger(saved?.phase) && PHASES[saved.phase] &&
        Number.isSafeInteger(saved.souls) && saved.souls >= 0 &&
        Array.isArray(saved.upgrades) && saved.upgrades.every(key => Object.hasOwn(UPGRADES, key))) {
      const phase = startPhase(saved.phase, saved.upgrades, saved.souls);
      if (['intermission', 'victory', 'defeat'].includes(saved.status)) {
        phase.status = saved.status;
        if (saved.status !== 'defeat') {
          phase.clearedWaves = PHASES[phase.phase].waves.length;
          phase.wave = phase.clearedWaves - 1;
        }
      }
      return phase;
    }
  } catch {
    // The current session is playable if the browser blocks storage.
  }
  return startPhase();
}

function saveCampaign() {
  const { phase, upgrades, souls, status } = state;
  const checkpoint = JSON.stringify({ phase, upgrades, souls, status: status === 'battle' ? 'ready' : status });
  if (checkpoint === savedCheckpoint) return;
  savedCheckpoint = checkpoint;
  try {
    localStorage.setItem(saveKey, checkpoint);
  } catch {
    // The current session keeps the campaign in memory.
  }
}

function image(file) {
  const result = new Image();
  result.src = './arte/' + file;
  return result;
}

const sprites = {
  ally: image('left-animation-packed.webp'),
  enemy: image('right-animation-packed.webp'),
};

const plots = state.plots.map((_, slot) => {
  const button = document.createElement('button');
  button.className = 'plot';
  button.addEventListener('click', () => {
    if (build(state, slot, selected)) audio.play('build');
    sync();
  });
  byId('plots').append(button);
  return button;
});

function buildingArt(kind) {
  const art = image(kind + '.webp');
  art.alt = '';
  art.className = 'building-art';
  return art;
}

const choices = Object.entries(BUILDINGS).map(([kind, building]) => {
  const button = document.createElement('button');
  button.title = building.role;
  button.append(buildingArt(kind), building.name);
  const price = document.createElement('small');
  price.textContent = building.cost + ' de ouro';
  button.append(price);
  button.addEventListener('click', () => {
    selected = kind;
    sync();
  });
  byId('buildings').append(button);
  return [kind, button];
});

function reportAction(title, description, action, disabled = false) {
  const button = document.createElement('button');
  button.textContent = title;
  button.disabled = disabled;
  if (description) {
    const detail = document.createElement('small');
    detail.textContent = description;
    button.append(detail);
  }
  button.addEventListener('click', () => {
    audio.unlock();
    effects.reset();
    action();
    sync();
    if (state.status === 'battle') choices[0][1].focus();
  });
  byId('report-actions').append(button);
}

function syncReport() {
  if (shownStatus === state.status && shownReportSouls === state.souls) return;
  if (shownStatus !== state.status) audio.play(state.status);
  shownStatus = state.status;
  shownReportSouls = state.souls;
  byId('report').hidden = state.status === 'battle';
  byId('report-actions').replaceChildren();
  const title = byId('report-title');
  const body = byId('report-text');
  switch (state.status) {
    case 'ready':
      title.textContent = PHASES[state.phase].name;
      body.textContent = 'Suas tropas são recrutadas e lutam automaticamente. Ganhe ouro por abate e uma Alma por horda repelida. Concluir a fase rende uma Alma extra.';
      reportAction('Iniciar defesa', '', () => { state.status = 'battle'; });
      break;
    case 'intermission':
    case 'defeat': {
      const cleared = state.status === 'intermission';
      title.textContent = cleared ? 'Setor defendido' : 'A base caiu';
      body.textContent = 'Almas disponíveis: ' + state.souls + '. As melhorias duram até o fim da campanha.';
      for (const [key, upgrade] of Object.entries(UPGRADES)) {
        reportAction(upgrade.name, upgrade.description + ' · ' + UPGRADE_COST + ' Almas',
          () => buyUpgrade(state, key), state.souls < UPGRADE_COST);
      }
      reportAction(cleared ? 'Próxima fase' : 'Tentar de novo', '', () => {
        state = advance(state);
        state.status = 'battle';
      });
      break;
    }
    case 'victory':
      title.textContent = 'Base defendida';
      body.textContent = 'A última horda foi repelida. Você venceu a campanha.';
      reportAction('Jogar novamente', '', () => { state = startPhase(); });
      break;
  }
  if (state.status !== 'ready' && state.status !== 'battle') {
    byId('report-actions').querySelector('button:not(:disabled)').focus();
  }
}

function sync() {
  const phase = PHASES[state.phase];
  const playing = state.status === 'battle';
  const gold = Math.floor(state.gold);
  labels.health.textContent = state.hp + ' / ' + state.maxHp;
  labels['health-bar'].max = state.maxHp;
  labels['health-bar'].value = state.hp;
  labels.gold.textContent = gold;
  labels.souls.textContent = state.souls;
  labels.phase.textContent = 'Fase ' + (state.phase + 1) + ' / ' + PHASES.length;
  labels['phase-name'].textContent = phase.name;
  const waiting = playing && !state.queue.length && !state.enemies.length;
  const waveLabel = waiting
    ? 'Horda ' + (state.wave + 2) + ' em ' + Math.ceil(state.nextWave) + ' s'
    : state.wave < 0 ? phase.waves.length + ' hordas' : 'Horda ' + (state.wave + 1) + ' / ' + phase.waves.length;
  if (labels.wave.textContent !== waveLabel) labels.wave.textContent = waveLabel;
  const waveState = state.phase + '/' + state.status + '/' + state.wave + '/' + waiting;
  if (shownWave !== waveState) {
    shownWave = waveState;
    const segments = phase.waves.map((_, index) => {
      const segment = document.createElement('span');
      const cleared = index < state.clearedWaves;
      segment.className = cleared ? 'cleared' : index === state.wave ? 'current' : '';
      return segment;
    });
    byId('wave-track').replaceChildren(...segments);
  }
  labels.instructions.textContent = playing
    ? gold < BUILDINGS[selected].cost
      ? 'Ouro insuficiente para ' + BUILDINGS[selected].name + '.'
      : 'Escolha um lote livre para ' + BUILDINGS[selected].name + '.'
    : 'Escolha um prédio e depois um lote livre.';

  for (const [kind, button] of choices) {
    button.disabled = !playing;
    button.setAttribute('aria-pressed', String(kind === selected));
  }
  for (const [slot, button] of plots.entries()) {
    const kind = state.plots[slot]?.kind;
    if (button.dataset.kind !== (kind ?? '')) {
      button.dataset.kind = kind ?? '';
      const name = kind ? BUILDINGS[kind].name : 'Livre';
      const caption = document.createElement('span');
      caption.className = 'plot-caption';
      caption.textContent = name;
      if (kind) {
        button.replaceChildren(buildingArt(kind), caption);
      } else {
        const plus = document.createElement('span');
        plus.className = 'plot-plus';
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';
        button.replaceChildren(plus, caption);
      }
      button.setAttribute('aria-label', 'Lote ' + (slot + 1) + ': ' + name);
      button.classList.toggle('is-built', Boolean(kind));
    }
    button.disabled = !playing || Boolean(kind) || gold < BUILDINGS[selected].cost;
    if (kind) {
      const interval = BUILDINGS[kind].interval * 0.8 ** state.upgrades.filter(upgrade => upgrade === 'logistica').length;
      const progress = 1 - Math.min(1, Math.max(0, state.plots[slot].timer / interval));
      button.style.setProperty('--recruitment', Math.round(progress * 100) + '%');
    }
  }
  byId('occupancy').textContent = state.plots.filter(Boolean).length + ' / ' + state.plots.length;
  syncReport();
  saveCampaign();
}

function drawUnit(unit, enemy, y, deathAge) {
  const atlas = enemy ? sprites.enemy : sprites.ally;
  let frame = Math.floor(state.elapsed * 7 + unit.id) % 4;
  if (unit.swing) frame = 4 + Number(unit.swing < 0.12);
  if (deathAge !== undefined) frame = 6 + Number(deathAge > 0.18);
  context.save();
  if (deathAge !== undefined) context.globalAlpha = Math.min(1, (1.1 - deathAge) * 2);
  const row = unit.kind === 'vigia' ? 1 : ['garagem', 'heavy'].includes(unit.kind) ? 2 : 0;
  const size = row === 2 ? 66 : 55;
  context.fillStyle = enemy ? '#723d32aa' : '#3d633fbb';
  context.beginPath();
  context.ellipse(unit.x, y - 4, size / 4, 5, 0, 0, Math.PI * 2);
  context.fill();
  if (atlas.complete && atlas.naturalWidth) {
    context.save();
    context.translate(unit.x, y);
    context.scale(unit.direction ?? (enemy ? -1 : 1), 1);
    context.drawImage(atlas, frame * 240, row * 256, 240, 256, -size / 2, -size, size, size);
    context.restore();
  }
  context.restore();
}

function draw() {
  context.clearRect(0, 0, fieldWidth, fieldHeight);
  context.fillStyle = '#d1d0a44a';
  context.fillRect(BASE_X - 15, 147, 12, 195);
  context.fillStyle = '#e7dab3';
  for (let y = 151; y < 342; y += 16) context.fillRect(BASE_X - 16, y, 16, 5);
  effects.ground(drawUnit);
  const visible = [
    ...state.allies.map(unit => ({ unit, enemy: false })),
    ...state.enemies.map(unit => ({ unit, enemy: true })),
  ];
  for (const entry of visible) entry.y = unitY(entry.unit);
  visible.sort((first, second) => first.y - second.y);
  for (const { unit, enemy, y } of visible) drawUnit(unit, enemy, y);
  effects.foreground();
}

function frame(now) {
  const dt = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.15);
  accumulator += dt;
  effects.tick(dt);
  previousTime = now;
  if (accumulator >= 0.05) {
    do {
      step(state, 0.05, effects.emit);
      accumulator -= 0.05;
    } while (accumulator >= 0.05);
    sync();
  }
  draw();
  requestAnimationFrame(frame);
}

resizeCanvas();
sync();
requestAnimationFrame(frame);
