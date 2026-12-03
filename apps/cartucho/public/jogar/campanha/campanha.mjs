import { BASE_X, BUILDINGS, FACTIONS, UNITS, PHASES, UPGRADES, TALENT_CATEGORIES, buildingName, unitName, buildingUnlocked, constructionCost, advance, build, buildingUpgradeCost, buyUpgrade, missingPrerequisites, startPhase, step, upgradeBuilding } from './defesa.mjs';

import { createBattleAudio, createBattleEffects, unitY } from './batalha.mjs';
import { createUpgradeGraph } from './arvore.mjs';
import { BASIC_SPRITES, EXPANDED_MELEE, spriteCell, attackAnchor, impactAnchor } from './sprites.mjs';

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
let state = loadCampaign();
let savedCheckpoint;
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
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (Number.isInteger(saved?.phase) && PHASES[saved.phase] &&
        Number.isSafeInteger(saved.souls) && saved.souls >= 0 &&
        Array.isArray(saved.upgrades) && saved.upgrades.every(key => Object.hasOwn(UPGRADES, key))) {
      const phase = startPhase(saved.phase, saved.upgrades, saved.souls, saved.faction, saved.collisions !== false);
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
  const { phase, upgrades, souls, status, faction, collisions } = state;
  const checkpoint = JSON.stringify({ phase, upgrades, souls, faction, collisions, status: status === 'battle' ? 'ready' : status });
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
  result.draggable = false;
  result.src = './arte/' + file;
  return result;
}

let expandedAnimation = false;
try {
  expandedAnimation = localStorage.getItem('base-aliada-animation-test') === 'true';
} catch {
  // A blocked storage area leaves the test disabled for this session.
}
const basicArt = new Map([...Object.values(BASIC_SPRITES), EXPANDED_MELEE].map(sprite =>
  [sprite.file, image(sprite.file)]));
const sprites = {
  ally: image('left-animation-packed.webp'),
  enemy: image('right-animation-packed.webp'),
};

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
  byId('buildings').append(button);
  return [kind, button];
});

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
      body.textContent = 'Suas tropas são recrutadas e lutam automaticamente. Ganhe ouro por abate e uma Alma por horda repelida. Concluir a fase rende uma Alma extra.';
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
byId('title-play').addEventListener('click', () => {
  titleOpen = false;
  byId('title-screen').hidden = true;
  document.querySelector('.operation').inert = false;
  audio.unlock();
  byId('report-actions').querySelector('button')?.focus();
});
byId('title-settings').addEventListener('click', () => menu.showModal());
byId('animation-test').addEventListener('click', () => {
  expandedAnimation = !expandedAnimation;
  try {
    localStorage.setItem('base-aliada-animation-test', String(expandedAnimation));
  } catch {
    // The toggle remains usable for this session.
  }
  sync();
});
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

function sync() {
  const phase = PHASES[state.phase];
  byId('animation-test').setAttribute('aria-pressed', String(expandedAnimation));
  byId('animation-test').textContent = expandedAnimation
    ? 'Animação ampliada ligada (teste)' : 'Animação ampliada desligada (teste)';
  byId('collisions').textContent = state.collisions ? 'Colisão de tropas ligada' : 'Colisão de tropas desligada';
  byId('collisions').setAttribute('aria-pressed', String(state.collisions));
  const playing = state.status === 'battle';
  const gold = Math.floor(state.gold);
  labels.health.textContent = state.hp + ' / ' + state.maxHp;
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

  for (const [kind, button] of choices) {
    const cost = constructionCost(state, kind);
    const unlocked = buildingUnlocked(state, kind);
    const name = buildingName(state.faction, kind);
    const requires = BUILDINGS[kind].requires;
    button.disabled = !playing || !unlocked || gold < cost;
    button.setAttribute('aria-pressed', String(kind === selected));
    button.setAttribute('aria-label', name + ', ' + cost + ' de ouro');
    button.querySelector('.building-name').textContent = name;
    button.querySelector('small').textContent = unlocked ? cost : 'Bloqueado';
    button.title = name + ' · ' + unitName(state.faction, kind) + ' · ' + BUILDINGS[kind].role +
      (unlocked ? ' · ' + cost + ' de ouro' : ' · Requer ' + UPGRADES[requires].name);
    button.classList.toggle('is-affordable', unlocked && gold >= cost);
    button.classList.toggle('is-unaffordable', !unlocked || gold < cost);
    button.classList.toggle('is-locked', !unlocked);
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
  const kind = unit.kind === 'raider' ? 'quartel' : unit.kind;
  let sheet = BASIC_SPRITES[kind];
  if (expandedAnimation && kind === 'quartel') sheet = EXPANDED_MELEE;
  const atlas = sheet ? basicArt.get(sheet.file) : useLeft ? sprites.ally : sprites.enemy;
  let frame = Math.floor(state.elapsed * 7 + unit.id) % 4;
  if (unit.swing) frame = 4 + Number(unit.swing < 0.12);
  if (deathAge !== undefined) frame = 6 + Number(deathAge > 0.18);
  context.save();
  if (deathAge !== undefined) context.globalAlpha = Math.min(1, (1.1 - deathAge) * 2);
  const row = UNITS[unit.kind]?.row ?? (unit.kind === 'heavy' ? 2 : 0);
  const size = sheet?.size ?? (row === 2 ? 42 : 38);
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
      const walkPhase = state.elapsed * Math.PI * 2 / 0.6 + unit.id * 1.7;
      context.translate(0, -Math.abs(Math.sin(walkPhase)) * 1.1);
      context.rotate(Math.sin(walkPhase) * 0.025);
    }
    if (sheet) {
      const cell = spriteCell(sheet, unit, state.elapsed, useLeft, deathAge);
      const width = atlas.naturalWidth / sheet.columns;
      const height = atlas.naturalHeight / 4;
      context.drawImage(atlas, cell.column * width, cell.row * height, width, height,
        -size / 2, -size * 0.95, size, size);
    } else {
      context.drawImage(atlas, frame * 240, row * 256, 240, 256, -size / 2, -size, size, size);
    }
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
  if (!titleOpen && !tree.open && !menu.open) effects.tick(dt);
  previousTime = now;
  if (accumulator >= 0.05) {
    do {
      if (!titleOpen && !tree.open && !menu.open) step(state, 0.05, effects.emit);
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
