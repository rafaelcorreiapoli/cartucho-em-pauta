import { BASE_X, BRANCHES, BUILDINGS, PHASES, UPGRADES, advance, build, buildingUpgradeCost, buyUpgrade, startPhase, step, upgradeBuilding } from './defesa.mjs';

import { createBattleAudio, createBattleEffects, unitY } from './batalha.mjs';

const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const audio = createBattleAudio(byId('sound'));
const effects = createBattleEffects(context, audio, BASE_X);
const fieldWidth = canvas.width;
const fieldHeight = canvas.height;
let spriteHeightScale = 1;

function resizeCanvas() {
  const { width, height } = canvas.getBoundingClientRect();
  const density = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  context.setTransform(canvas.width / fieldWidth, 0, 0, canvas.height / fieldHeight, 0, 0);
  spriteHeightScale = (canvas.width / fieldWidth) / (canvas.height / fieldHeight);
  context.imageSmoothingQuality = 'high';
}
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener('resize', resizeCanvas);
const labels = Object.fromEntries([
  'health', 'health-bar', 'gold', 'souls', 'phase', 'phase-clock', 'allies-count', 'enemies-count', 'wave', 'instructions',
].map(id => [id, byId(id)]));
const saveKey = 'base-aliada-campanha-v1';
let state = loadCampaign();
let savedCheckpoint;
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
    const changed = state.plots[slot] ? upgradeBuilding(state, slot) : build(state, slot, selected);
    if (changed) audio.play('build');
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

function reportAction(title, action) {
  const button = document.createElement('button');
  button.textContent = title;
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
  if (shownStatus === state.status) return;
  audio.play(state.status);
  shownStatus = state.status;
  byId('report').hidden = state.status === 'battle';
  byId('report-actions').replaceChildren();
  const title = byId('report-title');
  const body = byId('report-text');
  switch (state.status) {
    case 'ready':
      title.textContent = PHASES[state.phase].name;
      body.textContent = 'Suas tropas são recrutadas e lutam automaticamente. Ganhe ouro por abate e uma Alma por horda repelida. Concluir a fase rende uma Alma extra.';
      reportAction('Iniciar defesa', () => { state.status = 'battle'; });
      break;
    case 'intermission':
    case 'defeat': {
      const cleared = state.status === 'intermission';
      title.textContent = cleared ? 'Setor defendido' : 'A base caiu';
      body.textContent = 'Gaste Almas na árvore para fortalecer a defesa antes de voltar à batalha.';
      reportAction('Árvore de melhorias', openTree);
      reportAction(cleared ? 'Próxima fase' : 'Tentar de novo', () => {
        state = advance(state);
        state.status = 'battle';
      });
      break;
    }
    case 'victory':
      title.textContent = 'Base defendida';
      body.textContent = 'A última horda foi repelida. Você venceu a campanha.';
      reportAction('Jogar novamente', () => { state = startPhase(); });
      break;
  }
  if (state.status !== 'ready' && state.status !== 'battle') {
    byId('report-actions').querySelector('button:not(:disabled)').focus();
  }
}

const menu = byId('battle-menu');
byId('menu-trigger').addEventListener('click', () => menu.showModal());
const tree = byId('upgrade-tree');
const buyButton = byId('tree-buy');
let selectedUpgrade = BRANCHES[0].nodes[0].id;

function openTree() {
  syncTree();
  tree.showModal();
}

byId('tree-trigger').addEventListener('click', () => {
  menu.close();
  openTree();
});
buyButton.addEventListener('click', () => {
  if (!buyUpgrade(state, selectedUpgrade)) return;
  audio.unlock();
  audio.play('build');
  sync();
  syncTree();
  treeNodes.find(entry => entry.id === selectedUpgrade).node.focus();
});

const treeNodes = BRANCHES.flatMap(branch => {
  const section = document.createElement('section');
  section.className = 'tree-branch';
  const heading = document.createElement('h3');
  heading.textContent = branch.name;
  const list = document.createElement('ol');
  section.append(heading, list);
  byId('tree-branches').append(section);
  return branch.nodes.map(({ id }) => {
    const upgrade = UPGRADES[id];
    const item = document.createElement('li');
    const node = document.createElement('button');
    const caption = document.createElement('span');
    const badge = document.createElement('small');
    caption.textContent = upgrade.name;
    node.type = 'button';
    node.append(buildingArt(branch.art), caption, badge);
    node.addEventListener('click', () => {
      selectedUpgrade = id;
      syncTree();
    });
    item.append(node);
    list.append(item);
    return { id, art: branch.art, upgrade, item, node, badge };
  });
});

function syncTree() {
  const available = ['ready', 'intermission', 'defeat'].includes(state.status);
  byId('tree-rules').textContent = available
    ? 'Gaste Almas para melhorar sua defesa entre batalhas.'
    : 'As compras ficam disponíveis entre batalhas.';
  byId('tree-souls').textContent = state.souls + ' Almas';
  for (const { id, upgrade, item, node, badge } of treeNodes) {
    const purchased = state.upgrades.includes(id);
    const locked = upgrade.requires && !state.upgrades.includes(upgrade.requires);
    item.dataset.status = purchased ? 'purchased' : locked ? 'locked' : 'available';
    node.setAttribute('aria-pressed', String(id === selectedUpgrade));
    badge.textContent = purchased ? 'Adquirida' : locked ? 'Bloqueada' : upgrade.cost + ' Almas';
  }
  const { upgrade, art, item } = treeNodes.find(entry => entry.id === selectedUpgrade);
  const purchased = item.dataset.status === 'purchased';
  const locked = item.dataset.status === 'locked';
  byId('tree-art').src = './arte/' + art + '.webp';
  byId('tree-node-name').textContent = upgrade.name;
  byId('tree-node-effect').textContent = upgrade.description;
  byId('tree-node-requirement').textContent = locked
    ? 'Requer ' + UPGRADES[upgrade.requires].name
    : !purchased && state.souls < upgrade.cost ? 'Almas insuficientes' : '';
  buyButton.disabled = !available || purchased || locked || state.souls < upgrade.cost;
  buyButton.textContent = purchased ? 'Melhoria adquirida' : 'Comprar por ' + upgrade.cost + ' Almas';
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
  labels.phase.title = phase.name;
  const elapsed = Math.floor(state.elapsed);
  labels['phase-clock'].textContent = Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0');
  labels['allies-count'].textContent = state.allies.length;
  labels['enemies-count'].textContent = state.enemies.length;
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
      ? 'Ouro insuficiente para construir: ' + BUILDINGS[selected].name + '.'
      : 'Escolha um lote livre para ' + BUILDINGS[selected].name + '.'
    : 'Escolha um prédio e depois um lote livre.';

  for (const [kind, button] of choices) {
    button.disabled = !playing;
    button.setAttribute('aria-pressed', String(kind === selected));
  }
  for (const [slot, button] of plots.entries()) {
    const plot = state.plots[slot];
    const kind = plot?.kind;
    if (button.dataset.kind !== (kind ?? '')) {
      button.dataset.kind = kind ?? '';
      button.classList.toggle('is-built', Boolean(plot));
      if (plot) {
        const level = document.createElement('span');
        level.className = 'plot-level';
        const production = document.createElement('span');
        production.className = 'plot-production';
        const price = document.createElement('span');
        price.className = 'plot-price gold-label';
        button.replaceChildren(level, production, buildingArt(kind), price);
      } else {
        const plus = document.createElement('span');
        plus.className = 'plot-plus';
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';
        const caption = document.createElement('span');
        caption.className = 'plot-caption';
        caption.textContent = 'Livre';
        button.replaceChildren(plus, caption);
      }
    }
    if (!plot) {
      button.setAttribute('aria-label', 'Lote ' + (slot + 1) + ': Livre');
      button.disabled = !playing || gold < BUILDINGS[selected].cost;
      continue;
    }
    const cost = buildingUpgradeCost(plot);
    const affordable = cost !== null && gold >= cost;
    const building = BUILDINGS[kind];
    button.classList.toggle('can-upgrade', playing && affordable);
    button.disabled = !playing || !affordable;
    button.querySelector('.plot-level').textContent = 'Nv. ' + plot.level;
    button.querySelector('.plot-production').textContent = '+' + plot.level;
    const badge = button.querySelector('.plot-price');
    badge.classList.toggle('max', cost === null);
    badge.textContent = cost === null ? 'Máx.' : cost;
    const detail = cost === null ? 'Nível máximo' : 'Evoluir por ' + cost + ' de ouro';
    button.setAttribute('aria-label', 'Lote ' + (slot + 1) + ': ' + building.name + ', nível ' + plot.level +
      ', ' + plot.level + ' por ciclo. ' + detail);
    const interval = building.interval * state.bonuses.interval;
    const progress = 1 - Math.min(1, Math.max(0, plot.timer / interval));
    button.style.setProperty('--recruitment', Math.round(progress * 100) + '%');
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
    context.scale(unit.direction ?? (enemy ? -1 : 1), spriteHeightScale);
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
      if (!tree.open && !menu.open) step(state, 0.05, effects.emit);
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
