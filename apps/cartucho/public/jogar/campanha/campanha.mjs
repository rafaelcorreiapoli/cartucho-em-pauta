import { campaignRecord, restoreCampaign } from './progresso.mjs';
import { BASE_X, BUILDINGS, FACTIONS, PHASES, UPGRADES, TALENT_CATEGORIES, buildingName, unitName, buildingUnlocked, constructionCost, advance, build, buildingUpgradeCost, buyUpgrade, missingPrerequisites, startPhase, step, upgradeBuilding } from './defesa.mjs';

import { createBattleAudio, createBattleEffects, unitY } from './batalha.mjs';
import { createUpgradeGraph } from './arvore.mjs';
import { UNIT_SPRITES, RIGHT_SPRITES, BOSS_SPRITES, unitSprite, spriteCell, attackAnchor, impactAnchor } from './sprites.mjs';

const byId = id => document.getElementById(id);
document.addEventListener('dragstart', event => event.preventDefault());
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const audio = createBattleAudio(byId('sound'), byId('music-volume'));
let titleOpen = true;
const effects = createBattleEffects(context, audio, BASE_X, {
  launch: unit => attackAnchor(unit, spriteHeightScale),
  impact: unit => impactAnchor(unit, spriteHeightScale),
  verticalScale: () => spriteHeightScale,
});
const fieldWidth = canvas.width;
const fieldHeight = canvas.height;
let spriteHeightScale = 1;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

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
  'health', 'health-bar', 'gold', 'souls', 'phase', 'phase-clock', 'allies-count', 'enemies-count', 'wave',
].map(id => [id, byId(id)]));
const saveKey = 'base-aliada-campanha-v1';
let canContinue = false;
let state = loadCampaign();
let savedCheckpoint;
let lastSavedAt = -Infinity;
let selected = null;
let pointer;
let errorTimer;
const preview = byId('construction-cursor');
const constructionError = byId('construction-error');
let shownStatus;
let previousTime;
let accumulator = 0;
let shownWave = '';

function loadCampaign() {
  try {
    const saved = restoreCampaign(JSON.parse(localStorage.getItem(saveKey)));
    if (saved) { canContinue = true; return saved; }
  } catch { /* A blocked or invalid save starts a fresh campaign. */ }
  return startPhase();
}

function saveCampaign(force = false) {
  if (titleOpen) return;
  const now = performance.now();
  if (!force && state.status === 'battle' && now - lastSavedAt < 3000) return;
  const checkpoint = JSON.stringify(campaignRecord(state));
  if (checkpoint === savedCheckpoint) return;
  try {
    localStorage.setItem(saveKey, checkpoint);
    savedCheckpoint = checkpoint;
    lastSavedAt = now;
  } catch { /* The running campaign remains playable if storage is unavailable. */ }
}
window.addEventListener('pagehide', () => saveCampaign(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCampaign(true); });

function image(file) {
  const result = new Image();
  result.draggable = false;
  result.src = './arte/' + file;
  return result;
}

const basicArt = new Map([...Object.values(UNIT_SPRITES), ...Object.values(RIGHT_SPRITES), ...Object.values(BOSS_SPRITES)].map(sprite =>
  [sprite.file, image(sprite.file)]));


function showConstructionError(message) {
  clearTimeout(errorTimer);
  audio.play('error');
  constructionError.textContent = message;
  constructionError.hidden = false;
  errorTimer = setTimeout(() => { constructionError.hidden = true; }, 2400);
}

function syncPreview() {
  const active = selected && state.status === 'battle' && pointer &&
    !byId('battle-menu').open && !byId('upgrade-tree').open && !pointer.overChoice;
  preview.hidden = !active;
  if (!active) return;
  const src = './arte/' + BUILDINGS[selected].art + '.webp';
  if (preview.getAttribute('src') !== src) preview.src = src;
  preview.style.left = pointer.x + 'px';
  preview.style.top = pointer.y + 'px';
}

document.addEventListener('pointermove', event => {
  pointer = { x: event.clientX, y: event.clientY, overChoice: Boolean(event.target.closest('#buildings')) };
  syncPreview();
});
document.documentElement.addEventListener('pointerleave', () => {
  pointer = undefined;
  syncPreview();
});
window.addEventListener('blur', () => {
  pointer = undefined;
  cancelConstruction();
  syncPreview();
});

function cancelConstruction() {
  if (!selected) return;
  selected = null;
  sync();
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') cancelConstruction();
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.('input, textarea, select, [contenteditable]') ||
      titleOpen || menu.open || tree.open || state.status !== 'battle') return;

  const key = event.key.toLowerCase();
  const control = /^[1-3]$/.test(key) ? speedButtons[Number(key) - 1] :
    availableChoices.find(([, button]) => button.dataset.shortcut === key)?.[1];
  if (!control || control.disabled) return;
  event.preventDefault();
  control.click();
});
document.addEventListener('keyup', event => {
  if (event.key === 'Shift') cancelConstruction();
});
document.addEventListener('contextmenu', event => {
  if (!selected) return;
  event.preventDefault();
  cancelConstruction();
});

const plots = state.plots.map((_, slot) => {
  const button = document.createElement('button');
  button.className = 'plot';
  button.addEventListener('click', event => {
    if (state.status !== 'battle') return;
    let placed = false;
    let upgraded = false;
    if (selected) {
      if (state.plots[slot]) {
        showConstructionError('Este lote já está ocupado.');
        return;
      }
      if (state.gold < constructionCost(state, selected)) {
        showConstructionError('Ouro insuficiente.');
        return;
      }
      if (build(state, slot, selected)) {
        placed = true;
        audio.play('build');
        if (!event.shiftKey) selected = null;
      }
    } else if (upgradeBuilding(state, slot)) {
      upgraded = true;
      audio.play('levelup');
    }
    sync();
    if ((placed || upgraded) && !reducedMotion.matches) {
      button.querySelector('.building-art').animate(upgraded ? [
        { transform: 'scale(1)' },
        { transform: 'scale(1.12, .88)', offset: .22 },
        { transform: 'scale(.94, 1.1)', offset: .5 },
        { transform: 'scale(1.04, .97)', offset: .75 },
        { transform: 'scale(1)' },
      ] : [
        { transform: 'translateY(-52px) rotate(-9deg) scale(.8)', opacity: .3 },
        { transform: 'translateY(4px) rotate(2deg) scale(1.12, .82)', opacity: 1, offset: .4 },
        { transform: 'translateY(-12px) rotate(-2deg) scale(.96, 1.06)', offset: .65 },
        { transform: 'translateY(2px) scale(1.04, .96)', offset: .83 },
        { transform: 'translateY(0) rotate(0) scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
      if (upgraded) {
        for (const indicator of button.querySelectorAll('.plot-level, .plot-production, .plot-price')) {
          indicator.animate([
            { transform: 'scale(1)', color: '#fff4ca' },
            { transform: 'scale(1.35)', color: '#ffe18b', offset: .35 },
            { transform: 'scale(1)', color: '#fff4ca' },
          ], { duration: 420, easing: 'ease-out' });
        }
      }
    }
  });
  byId('plots').append(button);
  return button;
});

function buildingArt(kind) {
  const art = image(BUILDINGS[kind].art + '.webp');
  art.alt = '';
  art.className = 'building-art';
  return art;
}

const buildingKeys = {
  esquerda: { quartel: 'd', vigia: 'c', garagem: 'p', escudo: 's', movimento: 'a', rede: 'o', gabinete: 'h' },
  direita: { quartel: 'c', vigia: 'n', garagem: 't', escudo: 'a', movimento: 'p', rede: 'g', gabinete: 'b' },
};

const choices = Object.entries(BUILDINGS).map(([kind, building]) => {
  const button = document.createElement('button');
  button.title = building.role + ' · ' + building.cost + ' de ouro';
  button.setAttribute('aria-label', building.name + ', ' + building.cost + ' de ouro');
  const name = document.createElement('span');
  name.className = 'building-name';
  name.textContent = building.name;
  button.append(buildingArt(kind), name);
  const price = document.createElement('small');
  price.textContent = building.cost;
  button.append(price);
  button.addEventListener('click', () => {
    selected = kind;
    audio.play('select');
    sync();
  });
  return [kind, button];
});

let availableChoices = [];

function reportAction(title, action) {
  const button = document.createElement('button');
  button.textContent = title;
  button.addEventListener('click', () => {
    audio.unlock();
    effects.reset();
    selected = null;
    action();
    sync();
    if (state.status === 'battle') choices[0][1].focus();
  });
  byId('report-actions').append(button);
}

for (const button of document.querySelectorAll('[data-faction]')) {
  button.addEventListener('click', () => {
    if (state.status !== 'ready') return;
    state = startPhase(state.phase, state.upgrades, state.souls, button.dataset.faction, state.collisions);
    effects.reset();
    sync();
  });
}

function syncReport() {
  byId('faction-choice').hidden = state.status !== 'ready';
  for (const button of document.querySelectorAll('[data-faction]')) {
    button.setAttribute('aria-pressed', String(button.dataset.faction === state.faction));
  }
  if (shownStatus === state.status) return;
  audio.play(state.status);
  shownStatus = state.status;
  byId('report').dataset.outcome = state.status;
  const summary = byId('report-summary');
  summary.replaceChildren();
  if (['defeat', 'intermission', 'victory'].includes(state.status)) {
    for (const text of [state.clearedWaves + ' / ' + PHASES[state.phase].waves.length + ' hordas repelidas', state.souls + ' Almas']) {
      const badge = document.createElement('span');
      badge.textContent = text;
      summary.append(badge);
    }
  }
  byId('report').hidden = state.status === 'battle';
  byId('report-actions').replaceChildren();
  const title = byId('report-title');
  const body = byId('report-text');
  switch (state.status) {
    case 'ready':
      title.textContent = PHASES[state.phase].name;
      body.textContent = 'Suas tropas são recrutadas e lutam automaticamente. Cada inimigo derrotado rende ouro e uma Alma.';
      reportAction('Iniciar defesa', () => { state.status = 'battle'; });
      break;
    case 'intermission':
    case 'defeat': {
      const cleared = state.status === 'intermission';
      title.textContent = cleared ? 'Setor defendido' : 'A base caiu';
      body.textContent = cleared ? 'Mais um setor protegido! Reforce a defesa para a próxima batalha.' : 'Reúna suas tropas e prepare a revanche!';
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
      reportAction('Árvore de melhorias', openTree);
      reportAction('Jogar novamente', () => { state = startPhase(0, state.upgrades, state.souls, state.faction, state.collisions); });
      break;
  }
  if (state.status !== 'ready' && state.status !== 'battle' && !titleOpen) {
    byId('report-actions').querySelector('button:not(:disabled)').focus();
  }
}

const menu = byId('battle-menu');
function showCampaign() {
  titleOpen = false;
  byId('title-screen').hidden = true;
  document.querySelector('.operation').inert = false;
  audio.unlock();
  sync();
  byId('report-actions').querySelector('button')?.focus();
}
function syncTitle() {
  byId('title-continue').hidden = !canContinue;
  byId('title-continue').classList.toggle('is-primary', canContinue);
  byId('title-play').classList.toggle('is-primary', !canContinue);
}
byId('title-play').addEventListener('click', () => {
  state = startPhase(0, [], 0, state.faction, state.collisions);
  effects.reset();
  cancelConstruction();
  shownStatus = null;
  savedCheckpoint = undefined;
  lastSavedAt = -Infinity;
  canContinue = true;
  syncTitle();
  showCampaign();
});
byId('title-continue').addEventListener('click', showCampaign);
byId('main-menu').addEventListener('click', () => {
  if (!titleOpen) { saveCampaign(true); canContinue = true; }
  menu.close();
  titleOpen = true;
  document.querySelector('.operation').inert = true;
  byId('title-screen').hidden = false;
  syncTitle();
  byId('title-continue').focus();
});
syncTitle();
byId('title-settings').addEventListener('click', () => menu.showModal());
byId('collisions').addEventListener('click', () => {
  state.collisions = !state.collisions;
  sync();
});
byId('menu-trigger').addEventListener('click', () => menu.showModal());
byId('change-faction').addEventListener('click', () => {
  state = startPhase(state.phase, state.upgrades, state.souls, state.faction, state.collisions);
  effects.reset();
  selected = null;
  shownStatus = null;
  menu.close();
  sync();
});
const tree = byId('upgrade-tree');
const tooltip = byId('tree-tooltip');
let inspectedNode;
let tooltipPoint;
const graph = createUpgradeGraph(byId('upgrade-graph'), {
  inspect(key, x, y) {
    inspectedNode = key;
    tooltipPoint = { x, y };
    syncTooltip();
  },
  purchase: purchaseUpgrade,
});

function purchaseUpgrade(key) {
  if (!buyUpgrade(state, key)) return;
  audio.unlock();
  audio.play('talent');
  sync();
  syncTree();
}

function openTree() {
  tree.showModal();
  syncTree();
}

byId('tree-trigger').addEventListener('click', () => {
  menu.close();
  openTree();
});
tree.addEventListener('close', () => {
  inspectedNode = null;
  syncTooltip();
});

for (const category of Object.values(TALENT_CATEGORIES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = category.name;
  button.style.setProperty('--category-color', category.color);
  button.addEventListener('click', () => graph.focusNode(category.root));
  byId('tree-categories').append(button);
}
byId('tree-fit').addEventListener('click', () => graph.fitAll());
byId('tree-zoom-in').addEventListener('click', () => graph.zoomBy(1.25));
byId('tree-zoom-out').addEventListener('click', () => graph.zoomBy(0.8));

for (const [key, upgrade] of Object.entries(UPGRADES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = upgrade.name;
  button.setAttribute('aria-describedby', 'tree-tooltip');
  button.addEventListener('focus', () => graph.focusNode(key));
  button.addEventListener('click', () => purchaseUpgrade(key));
  button.addEventListener('blur', () => {
    inspectedNode = null;
    syncTooltip();
  });
  byId('tree-keyboard-nodes').append(button);
}

function syncTooltip() {
  tooltip.hidden = !inspectedNode || !tree.open;
  if (tooltip.hidden) return;
  const upgrade = UPGRADES[inspectedNode];
  const purchased = state.upgrades.includes(inspectedNode);
  const missing = new Set(missingPrerequisites(state, inspectedNode));
  byId('tree-node-name').textContent = upgrade.name;
  byId('tree-node-effect').textContent = upgrade.description;
  const requirements = upgrade.requires.map(id => {
    const item = document.createElement('li');
    item.textContent = (missing.has(id) ? 'Falta: ' : 'Adquirida: ') + UPGRADES[id].name;
    item.classList.toggle('is-met', !missing.has(id));
    return item;
  });
  byId('tree-node-requirement').replaceChildren(...requirements);
  let status = 'Clique para comprar · ' + upgrade.cost + ' Almas';
  if (purchased) status = 'Melhoria adquirida';
  else if (state.status === 'battle') status = 'Compras disponíveis entre batalhas · ' + upgrade.cost + ' Almas';
  else if (missing.size) status = 'Requer todas as melhorias acima · ' + upgrade.cost + ' Almas';
  else if (state.souls < upgrade.cost) status = 'Almas insuficientes · Custo ' + upgrade.cost;
  byId('tree-node-status').textContent = status;
  const { width, height } = tooltip.getBoundingClientRect();
  let left = tooltipPoint.x + 20;
  let top = tooltipPoint.y + 20;
  if (left + width > innerWidth - 12) left = tooltipPoint.x - width - 20;
  if (top + height > innerHeight - 12) top = tooltipPoint.y - height - 20;
  tooltip.style.left = Math.max(12, left) + 'px';
  tooltip.style.top = Math.max(12, top) + 'px';
}

function syncTree() {
  byId('tree-rules').textContent = 'Arraste para explorar. Use a roda do mouse para zoom.';
  byId('tree-souls').textContent = state.souls + ' Almas';
  graph.update(state);
  syncTooltip();
}

let displayedPhase;
let battleSpeed = 1;
const speedButtons = [...document.querySelectorAll('[data-speed]')];
for (const button of speedButtons) {
  button.addEventListener('click', () => {
    battleSpeed = Number(button.dataset.speed);
    for (const option of speedButtons) option.setAttribute('aria-pressed', String(option === button));
  });
}

function syncPhaseTrack() {
  if (displayedPhase === state.phase) return;
  displayedPhase = state.phase;
  const first = Math.max(0, Math.min(state.phase - 2, PHASES.length - 5));
  const markers = PHASES.slice(first, first + 5).map((phase, offset) => {
    const index = first + offset;
    const marker = document.createElement('li');
    marker.textContent = index + 1;
    const label = 'Fase ' + (index + 1) + ' · ' + phase.name + (phase.boss ? ' · Chefe' : '');
    marker.title = label;
    marker.setAttribute('aria-label', label);
    if (index === state.phase) marker.setAttribute('aria-current', 'step');
    if (index < state.phase) marker.classList.add('past');
    if (phase.boss) {
      const icon = document.createElement('span');
      icon.className = 'phase-boss';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '☠︎';
      marker.append(icon);
    }
    return marker;
  });
  byId('phase-track').replaceChildren(...markers);
}

function sync() {
  syncPhaseTrack();
  const phase = PHASES[state.phase];
  const boss = state.enemies.find(unit => unit.boss && unit.hp > 0);
  byId('boss-hud').hidden = !boss;
  if (boss) {
    byId('boss-name').textContent = boss.name;
    byId('boss-health').max = boss.maxHp;
    byId('boss-health').value = boss.hp;
    byId('boss-health-label').textContent = Math.ceil(boss.hp) + ' / ' + boss.maxHp;
  }
  byId('collisions').textContent = state.collisions ? 'Colisão de tropas ligada' : 'Colisão de tropas desligada';
  byId('collisions').setAttribute('aria-pressed', String(state.collisions));
  const playing = state.status === 'battle';
  const gold = Math.floor(state.gold);
  labels.health.textContent = Math.ceil(state.hp) + ' / ' + state.maxHp;
  labels['health-bar'].max = state.maxHp;
  labels['health-bar'].value = state.hp;
  labels['health-bar'].parentElement.dataset.condition = state.hp / state.maxHp < 0.3 ? 'danger'
    : state.hp / state.maxHp < 0.6 ? 'warning' : 'healthy';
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

  const unlockedChoices = choices.filter(([kind]) => buildingUnlocked(state, kind));
  if (unlockedChoices.length !== availableChoices.length ||
      unlockedChoices.some((choice, index) => choice !== availableChoices[index])) {
    availableChoices = unlockedChoices;
    byId('buildings').replaceChildren(...availableChoices.map(([, button]) => button));

  }

  for (const [kind, button] of availableChoices) {
    const cost = constructionCost(state, kind);
    const name = buildingName(state.faction, kind);
    button.disabled = !playing || gold < cost;
    button.setAttribute('aria-pressed', String(kind === selected));
    button.setAttribute('aria-label', name + ', ' + cost + ' de ouro');
    const key = buildingKeys[state.faction][kind];
    const label = button.querySelector('.building-name');
    if (button.dataset.shortcut !== key || label.textContent !== name) {
      const index = name.toLowerCase().indexOf(key);
      const highlight = document.createElement('span');
      highlight.className = 'building-key';
      highlight.textContent = name[index];
      label.replaceChildren(name.slice(0, index), highlight, name.slice(index + 1));
      button.dataset.shortcut = key;
      button.setAttribute('aria-keyshortcuts', key.toUpperCase());
    }
    button.querySelector('small').textContent = cost;
    button.title = name + ' · ' + unitName(state.faction, kind) + ' · ' + BUILDINGS[kind].role +
      ' · ' + cost + ' de ouro';
    button.classList.toggle('is-affordable', gold >= cost);
    button.classList.toggle('is-unaffordable', gold < cost);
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
      button.disabled = !playing || !selected;
      button.classList.toggle('is-build-target', playing && Boolean(selected));
      continue;
    }
    const cost = buildingUpgradeCost(plot);
    const affordable = cost !== null && gold >= cost;
    const building = BUILDINGS[kind];
    button.classList.toggle('can-upgrade', playing && affordable);
    button.disabled = !playing || (!selected && !affordable);
    button.querySelector('.plot-level').textContent = 'Nv. ' + plot.level;
    button.querySelector('.plot-production').textContent = '+' + plot.level;
    button.querySelector('.plot-production').title = plot.level + ' soldados por ciclo';
    const badge = button.querySelector('.plot-price');
    badge.classList.toggle('max', cost === null);
    badge.textContent = cost === null ? 'Máx.' : cost;
    const detail = cost === null ? 'Nível máximo' : 'Evoluir por ' + cost + ' de ouro';
    button.setAttribute('aria-label', 'Lote ' + (slot + 1) + ': ' + buildingName(state.faction, kind) + ', nível ' + plot.level +
      ', ' + plot.level + ' por ciclo. ' + detail);
    const interval = building.interval * state.bonuses.interval;
    button.title = buildingName(state.faction, kind) + ' · ' + unitName(state.faction, kind) + ' · ' + plot.level + ' soldados a cada ' +
      interval.toFixed(1).replace('.', ',') + ' s · ' + detail;
    const progress = 1 - Math.min(1, Math.max(0, plot.timer / interval));
    button.style.setProperty('--recruitment', Math.round(progress * 100) + '%');
  }
  byId('occupancy').textContent = state.plots.filter(Boolean).length + ' / ' + state.plots.length;
  if (!playing) selected = null;
  syncPreview();
  syncReport();
  const reportSummary = byId('report-summary');
  if (reportSummary.children.length === 2) {
    reportSummary.lastElementChild.textContent = state.souls + ' Almas';
  }
  saveCampaign();
}

function drawUnit(unit, enemy, y, deathAge) {
  const useLeft = (state.faction === 'esquerda') !== enemy;
  const sheet = unitSprite(unit.kind, useLeft);
  const atlas = basicArt.get(sheet.file);
  context.save();
  if (deathAge !== undefined) context.globalAlpha = Math.min(1, (1.1 - deathAge) * 2);
  const size = sheet.size;
  context.fillStyle = 'rgba(25, 20, 14, 0.28)';
  context.beginPath();
  context.ellipse(unit.x, y + 1, size * 0.2, 1.8 * spriteHeightScale, 0, 0, Math.PI * 2);
  context.fill();
  if (atlas.complete && atlas.naturalWidth) {
    context.save();
    context.translate(unit.x, y);
    context.scale(unit.direction ?? (enemy ? -1 : 1), spriteHeightScale);
    if (unit.moving && !unit.swing && deathAge === undefined &&
        !reducedMotion.matches) {
      const walkPhase = state.elapsed * Math.PI * 2 / .64 + unit.id * 1.7;
      context.translate(0, -Math.abs(Math.sin(walkPhase)) * 1.1);
      context.rotate(Math.sin(walkPhase) * 0.025);
    }
    const cell = spriteCell(sheet, unit, state.elapsed, deathAge);
    const width = atlas.naturalWidth / sheet.columns;
    const height = atlas.naturalHeight / sheet.rows;
    context.drawImage(atlas, cell.column * width, cell.row * height, width, height,
      -size / 2, -size * (sheet.factionRows ? .95 : .9375), size, size);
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
  previousTime = now;
  if (!titleOpen && !tree.open && !menu.open) {
    accumulator += dt * (state.status === 'battle' ? battleSpeed : 1);
    if (accumulator >= .05) {
      while (accumulator >= .05) {
        const wasBattling = state.status === 'battle';
        effects.tick(.05);
        step(state, .05, effects.emit);
        accumulator -= .05;
        if (wasBattling && state.status !== 'battle') {
          accumulator = 0;
          break;
        }
      }
      sync();
    }
  }
  draw();
  requestAnimationFrame(frame);
}

resizeCanvas();
sync();
requestAnimationFrame(frame);
