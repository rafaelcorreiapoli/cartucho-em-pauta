import { buildingRole } from './catalogo.mjs';
import { campaignRecord, restoreCampaign } from './progresso.mjs';
import { BASE_X, BUILDINGS, FACTIONS, PHASES, buildingName, unitName, buildingUnlocked, constructionCost, productionInterval, placementBonuses, placementPreview, advance, build, buildingUpgradeCost, buyUpgrade, startPhase, step, upgradeBuilding } from './defesa.mjs';

import { createBattleAudio, createBattleEffects, unitY } from './batalha.mjs';
import { createUpgradeTree } from './arvore.mjs';
import { UNIT_SPRITES, RIGHT_SPRITES, BOSS_SPRITES, ELITE_SPRITES, unitSprite, spriteCell, attackAnchor, impactAnchor } from './sprites.mjs';

const byId = id => document.getElementById(id);
document.addEventListener('dragstart', event => event.preventDefault());
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const audio = createBattleAudio(byId('sound'), byId('music-volume'));
let titleOpen = true;
const effects = createBattleEffects(context, audio, BASE_X, {
  launch: unit => attackAnchor(unit, spriteHeightScale, usesLeftArt(unit)),
  impact: unit => impactAnchor(unit, spriteHeightScale, usesLeftArt(unit)),
  verticalScale: () => spriteHeightScale,
});
// Crop the unused ground behind the base so the wall starts at the canvas edge.
const fieldLeft = BASE_X - 34;
const fieldWidth = canvas.width - fieldLeft;
const fieldHeight = canvas.height;
let spriteHeightScale = 1;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function resizeCanvas() {
  const { width, height } = canvas.getBoundingClientRect();
  const density = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  const scaleX = canvas.width / fieldWidth;
  const scaleY = canvas.height / fieldHeight;
  context.setTransform(scaleX, 0, 0, scaleY, -fieldLeft * scaleX, 0);
  spriteHeightScale = scaleX / scaleY;
  context.imageSmoothingQuality = 'high';
}
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener('resize', resizeCanvas);
const labels = Object.fromEntries([
  'health', 'health-bar', 'gold', 'souls', 'phase', 'phase-clock', 'allies-count', 'enemies-count',
].map(id => [id, byId(id)]));
const saveKey = 'base-aliada-campanha-v1';
let canContinue = false;
let state = loadCampaign();
let savedCheckpoint;
let lastSavedAt = -Infinity;
let selected = null;
let touchPreviewSlot;
let pointer;
let errorTimer;
const preview = byId('construction-cursor');
const constructionError = byId('construction-error');
const battleCountdown = byId('battle-countdown');
let shownStatus;
let previousTime;
let accumulator = 0;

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

const basicArt = new Map([...Object.values(UNIT_SPRITES), ...Object.values(RIGHT_SPRITES), ...Object.values(BOSS_SPRITES), ...Object.values(ELITE_SPRITES)].map(sprite =>
  [sprite.file, image(sprite.file)]));


function showConstructionError(message) {
  clearTimeout(errorTimer);
  audio.play('error');
  constructionError.textContent = message;
  constructionError.hidden = false;
  errorTimer = setTimeout(() => { constructionError.hidden = true; }, 2400);
}

function syncPlacementPreview(current) {
  const keyboardSlot = document.activeElement?.matches('.plot:focus-visible')
    ? document.activeElement.dataset.slot : undefined;
  const slot = Number(touchPreviewSlot ?? keyboardSlot ?? pointer?.slot);
  const active = selected && !titleOpen && state.status === 'battle' && !menu.open && !tree.open &&
    state.plots[slot] === null && state.gold >= constructionCost(state, selected);
  const result = active ? placementPreview(state, slot, selected, current) : null;
  const changes = [];
  for (const [index, button] of plots.entries()) {
    const gain = result?.gains[index] ?? 0;
    button.classList.toggle('gains-recruits', gain > 0);
    button.classList.toggle('loses-recruits', gain < 0);
    const delta = gain > 0 ? '+' + gain : String(gain);
    const badge = gain ? '[' + delta + ']' : '';
    if (button.dataset.recruitDelta !== badge) button.dataset.recruitDelta = badge;
    if (gain) changes.push('Lote ' + (index + 1) + ', ' + delta + ' por ciclo.');
  }
  const announcement = byId('synergy-preview');
  const message = changes.join(' ');
  if (announcement.textContent !== message) announcement.textContent = message;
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
  const slot = event.target.closest('.plot')?.dataset.slot;
  const changedSlot = slot !== pointer?.slot;
  pointer = { x: event.clientX, y: event.clientY, slot, overChoice: Boolean(event.target.closest('#buildings')) };
  const leavingTouchPreview = event.pointerType === 'mouse' && touchPreviewSlot !== undefined;
  if (leavingTouchPreview) touchPreviewSlot = undefined;
  if (changedSlot || leavingTouchPreview) syncPlacementPreview();
  syncPreview();
});
document.documentElement.addEventListener('pointerleave', () => {
  pointer = undefined;
  syncPlacementPreview();
  syncPreview();
});
window.addEventListener('blur', () => {
  pointer = undefined;
  cancelConstruction();
  syncPreview();
});

function cancelConstruction() {
  if (!selected) return;
  touchPreviewSlot = undefined;
  selected = null;
  sync();
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') cancelConstruction();
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.('input, textarea, select, [contenteditable]') ||
      titleOpen || menu.open || tree.open || state.status !== 'battle') return;

  const key = event.key.toLowerCase();
  const control = speedButtons.find(button => button.dataset.speed === key) ??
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
  button.dataset.slot = slot;
  button.addEventListener('focus', () => syncPlacementPreview());
  button.addEventListener('blur', () => queueMicrotask(() => syncPlacementPreview()));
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
      if (event.pointerType === 'touch' && touchPreviewSlot !== slot) {
        touchPreviewSlot = slot;
        syncPlacementPreview();
        return;
      }
      touchPreviewSlot = undefined;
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
    touchPreviewSlot = undefined;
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

for (const resource of document.querySelectorAll('.resource')) {
  resource.addEventListener('click', () => resource.focus());
}

for (const button of document.querySelectorAll('[data-faction]')) {
  button.addEventListener('click', () => {
    if (state.status !== 'ready' || !state.canChooseFaction) return;
    state = startPhase(state.phase, state.upgrades, state.souls, button.dataset.faction, state.collisions);
    state.canChooseFaction = true;
    effects.reset();
    sync();
  });
}

function treeNextPhase() {
  if (state.status === 'defeat') return 1;
  if (state.status === 'intermission') return state.phase + 2;
  return null;
}

function syncReport() {
  const nextPhase = treeNextPhase();
  byId('faction-choice').hidden = state.status !== 'ready' || !state.canChooseFaction;
  for (const button of document.querySelectorAll('[data-faction]')) {
    button.setAttribute('aria-pressed', String(button.dataset.faction === state.faction));
  }
  if (nextPhase !== null && !titleOpen && !tree.open) openTree();
  if (shownStatus === state.status) return;
  if (!soulReward.open) audio.play(state.status);
  shownStatus = state.status;
  byId('report').dataset.outcome = state.status;
  const summary = byId('report-summary');
  summary.replaceChildren();
  if (state.status === 'victory') {
    for (const text of [state.defeatedEnemies + ' inimigos derrotados', state.souls + ' Almas']) {
      const badge = document.createElement('span');
      badge.textContent = text;
      summary.append(badge);
    }
  }
  byId('report').hidden = state.status === 'battle' || nextPhase !== null;
  byId('report-actions').replaceChildren();
  const title = byId('report-title');
  const body = byId('report-text');
  switch (state.status) {
    case 'ready':
      title.textContent = PHASES[state.phase].name;
      body.textContent = 'Suas tropas são recrutadas e lutam automaticamente. Cada inimigo derrotado rende ouro e uma Alma.';
      reportAction('Iniciar defesa', () => {
        state.canChooseFaction = false;
        state.status = 'battle';
      });
      break;
    case 'victory':
      title.textContent = 'Base defendida';
      body.textContent = 'O ataque final foi repelido. Você venceu a campanha.';
      reportAction('Árvore de melhorias', openTree);
      reportAction('Jogar novamente', () => { state = startPhase(0, state.upgrades, state.souls, state.faction, state.collisions); });
      break;
  }
  if (!titleOpen && state.status === 'victory') {
    byId('report-actions').querySelector('button').focus();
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
  state.canChooseFaction = true;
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
const tree = byId('upgrade-tree');
const treeExit = byId('tree-exit');
const treeAdmin = byId('tree-admin');
const soulReward = byId('soul-reward');
const soulNumbers = new Intl.NumberFormat('pt-BR');
let soulCountFrame;

soulReward.addEventListener('close', () => {
  cancelAnimationFrame(soulCountFrame);
  if (tree.open) treeExit.focus();
});

function celebrateSouls() {
  if (!['intermission', 'victory'].includes(state.status) || state.soulRewardShown || !state.defeatedEnemies) return;

  const total = state.souls;
  const gained = Math.min(state.defeatedEnemies, total);
  const previous = total - gained;
  const formattedGain = soulNumbers.format(gained);
  const formattedTotal = soulNumbers.format(total);
  const balance = byId('soul-reward-total');
  byId('soul-reward-title').textContent = state.status === 'victory' ? 'Campanha vencida!' : 'Setor defendido!';
  byId('soul-reward-gain').textContent = '+' + formattedGain;
  byId('soul-reward-summary').textContent = formattedGain + (gained === 1 ? ' alma obtida. ' : ' almas obtidas. ') +
    'Total de almas: ' + formattedTotal + '.';
  balance.textContent = reducedMotion.matches ? formattedTotal : soulNumbers.format(previous);
  soulReward.showModal();
  state.soulRewardShown = true;
  saveCampaign(true);
  audio.play('wave');

  if (!reducedMotion.matches) {
    const start = performance.now();
    function count(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / 1150));
      const counted = previous + Math.floor(gained * (1 - (1 - progress) ** 3));
      balance.textContent = soulNumbers.format(counted);
      if (progress < 1) soulCountFrame = requestAnimationFrame(count);
      else audio.play('levelup');
    }
    soulCountFrame = requestAnimationFrame(count);
  }
}

const upgrades = createUpgradeTree(byId('tree-scroll'), byId('tree-souls'), key => {
  if (!buyUpgrade(state, key, treeAdmin.checked)) return;
  audio.unlock();
  audio.play('talent');
  sync();
  upgrades.update(state, treeAdmin.checked);
});

treeAdmin.addEventListener('change', () => upgrades.update(state, treeAdmin.checked));

function openTree() {
  upgrades.update(state, treeAdmin.checked);
  const nextPhase = treeNextPhase();
  treeExit.textContent = nextPhase === null ? 'Voltar à campanha' : 'Fase ' + nextPhase;
  tree.showModal();
  upgrades.restoreScroll();
  celebrateSouls();
}

tree.addEventListener('cancel', event => {
  if (treeNextPhase() !== null) event.preventDefault();
});

treeExit.form.addEventListener('submit', event => {
  if (treeNextPhase() === null) return;
  event.preventDefault();
  const advancing = state.status === 'intermission';
  state = advance(state);
  if (advancing) state.status = 'battle';
  tree.close();
  effects.reset();
  selected = null;
  sync();
  if (advancing) choices[0][1].focus();
  else byId('report-actions').querySelector('button').focus();
});

byId('tree-trigger').addEventListener('click', () => {
  menu.close();
  openTree();
});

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
  const cycle = productionInterval(state);
  byId('production-bar').max = cycle;
  byId('production-bar').value = state.productionElapsed;
  byId('production-label').textContent = 'Produção · ' +
    Math.max(0, cycle - state.productionElapsed).toFixed(1).replace('.', ',') + ' s';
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
  const showCountdown = playing && !state.assaultStarted && state.nextWave > 0;
  battleCountdown.hidden = !showCountdown;
  if (showCountdown) {
    const warning = 'Inimigos chegando em ' + Math.ceil(state.nextWave) + ' s';
    if (battleCountdown.textContent !== warning) battleCountdown.textContent = warning;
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
    const priceLabel = cost === 0 ? 'grátis' : cost + ' de ouro';
    button.setAttribute('aria-label', name + ', ' + priceLabel);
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
    button.querySelector('small').textContent = cost === 0 ? 'Grátis' : cost;
    button.title = name + ' · ' + unitName(state.faction, kind) + ' · ' + buildingRole(state.faction, kind) +
      ' · ' + priceLabel;
    button.classList.toggle('is-affordable', gold >= cost);
    button.classList.toggle('is-unaffordable', gold < cost);
  }
  const extra = placementBonuses(state.plots, state.upgrades);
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
    button.classList.toggle('can-upgrade', playing && affordable);
    button.disabled = !playing || (!selected && !affordable);
    button.querySelector('.plot-level').textContent = 'Nv. ' + plot.level;
    const recruits = plot.level + extra[slot];
    button.querySelector('.plot-production').textContent = '+' + recruits;
    button.querySelector('.plot-production').title = recruits + ' soldados por ciclo';
    const badge = button.querySelector('.plot-price');
    badge.classList.toggle('max', cost === null);
    badge.textContent = cost === null ? 'Máx.' : cost;
    const detail = cost === null ? 'Nível máximo' : 'Evoluir por ' + cost + ' de ouro';
    button.setAttribute('aria-label', 'Lote ' + (slot + 1) + ': ' + buildingName(state.faction, kind) + ', nível ' + plot.level +
      ', ' + recruits + ' por ciclo. ' + detail);
    button.title = buildingName(state.faction, kind) + ' · ' + unitName(state.faction, kind) +
      ' · ' + recruits + ' por ciclo global · ' + detail;
  }
  if (!playing) {
    selected = null;
    touchPreviewSlot = undefined;
  }
  syncPreview();
  syncPlacementPreview(extra);
  syncReport();
  const reportSummary = byId('report-summary');
  if (reportSummary.children.length === 2) {
    reportSummary.lastElementChild.textContent = state.souls + ' Almas';
  }
  saveCampaign();
}

function usesLeftArt(unit) {
  return (state.faction === 'esquerda') === Object.hasOwn(UNIT_SPRITES, unit.kind);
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

function drawWall() {
  const parapet = BASE_X - 12;
  const stonePitch = 18 * spriteHeightScale;

  // The cast shadow and darker outer face give the capstones height.
  context.fillStyle = '#282c2260';
  context.fillRect(BASE_X, 0, 8, fieldHeight);
  context.fillStyle = '#282c2228';
  context.fillRect(BASE_X + 8, 0, 4, fieldHeight);
  context.fillStyle = '#30342d';
  context.fillRect(fieldLeft, 0, BASE_X - fieldLeft, fieldHeight);
  context.fillStyle = '#6a6c5b';
  context.fillRect(parapet, 0, 9, fieldHeight);
  context.fillStyle = '#b4ad96';
  context.fillRect(fieldLeft, 0, parapet - fieldLeft, fieldHeight);
  context.fillStyle = '#887e62';
  context.fillRect(fieldLeft + 3, 0, 2, fieldHeight);

  for (let y = 0; y < fieldHeight; y += stonePitch) {
    context.fillStyle = '#827a65';
    context.fillRect(fieldLeft + 5, y, parapet - fieldLeft - 5, spriteHeightScale);
    context.fillRect(parapet, y + stonePitch / 2, 9, spriteHeightScale);

    // Each raised block exposes both its pale top and its shaded side.
    context.fillStyle = '#414539';
    context.fillRect(parapet - 5, y, 17, stonePitch * .62);
    context.fillStyle = '#8e8d78';
    context.fillRect(parapet - 4, y, 13, stonePitch * .52);
    context.fillStyle = '#d9d1b6';
    context.fillRect(parapet - 4, y, 9, stonePitch * .39);
    context.fillStyle = '#eee3c5';
    context.fillRect(parapet - 4, y, 9, spriteHeightScale);
  }
}

function draw() {
  context.clearRect(fieldLeft, 0, fieldWidth, fieldHeight);
  drawWall();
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
