import { UPGRADES, TALENT_CATEGORIES, missingPrerequisites, talentLevel, talentMaxLevel, nextTalentCost } from './defesa.mjs';

const scrollKey = 'base-aliada-tree-scroll';
const svgNamespace = 'http://www.w3.org/2000/svg';

export function talentIcon(key) {
  const { icon, talentArt } = UPGRADES[key];
  return (icon ?? 'talentos-a/' + (talentArt ?? key)) + '.webp';
}

export function branchLevels(category) {
  function level(key) {
    const parents = UPGRADES[key].requires.filter(parent => UPGRADES[parent].category === category);
    return parents.length ? Math.max(...parents.map(level)) + 1 : 0;
  }

  const levels = [];
  for (const [key, node] of Object.entries(UPGRADES)) {
    if (node.category === category) (levels[level(key)] ??= []).push(key);
  }
  return levels;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function drawConnections(graph, overlay, levels, cards) {
  const area = graph.getBoundingClientRect();
  const connections = [];
  for (const [index, keys] of levels.entries()) {
    for (const key of keys) {
      for (const prerequisite of UPGRADES[key].requires) {
        const source = cards.get(prerequisite).card;
        const from = source.getBoundingClientRect();
        const to = cards.get(key).card.getBoundingClientRect();
        const x1 = Math.round(from.left + from.width / 2 - area.left);
        const x2 = Math.round(to.left + to.width / 2 - area.left);
        const y1 = from.bottom - area.top;
        const y2 = to.top - area.top;
        const rowBottom = source.parentElement.getBoundingClientRect().bottom - area.top;
        const path = document.createElementNS(svgNamespace, 'path');
        if (levels[index - 1]?.includes(prerequisite)) {
          const mid = Math.round((rowBottom + y2) / 2);
          path.setAttribute('d', `M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`);
        } else {
          const start = rowBottom + 8;
          const end = y2 - 8;
          const side = x1 < x2 ? -5 : area.width + 5;
          path.setAttribute('d', `M ${x1} ${y1} V ${start} H ${side} V ${end} H ${x2} V ${y2}`);
        }
        connections.push(path);
      }
    }
  }
  overlay.replaceChildren(...connections);
}

export function createUpgradeTree(scroller, balance, purchase) {
  const cards = new Map();
  const dialog = scroller.closest('dialog');
  const branches = element('div', 'tree-branches');
  scroller.append(branches);
  let scroll = { left: 0, top: 0 };
  let active;
  let pointer;
  let closeTimer;

  function positionPopover() {
    if (!active) return;
    const { trigger, popover } = active;
    const anchor = trigger.getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    if (anchor.bottom <= viewport.top || anchor.top >= viewport.bottom ||
        anchor.right <= viewport.left || anchor.left >= viewport.right) {
      popover.hidePopover();
      return;
    }
    const { width, height } = popover.getBoundingClientRect();
    const below = pointer ? pointer.y + 12 : anchor.bottom + 6;
    const above = pointer ? pointer.y - 12 - height : anchor.top - 6 - height;
    const centered = anchor.left + (anchor.width - width) / 2;
    const right = pointer ? pointer.x + 12 : centered;
    const left = pointer && right + width > innerWidth - 8 ? pointer.x - width - 12 : right;
    popover.style.top = Math.max(8, below + height < innerHeight - 8 ? below : above) + 'px';
    popover.style.left = Math.max(8, Math.min(innerWidth - width - 8, left)) + 'px';
  }

  function showPopover(node, point) {
    clearTimeout(closeTimer);
    if (active !== node) {
      active?.popover.hidePopover();
      active = node;
      pointer = point;
      node.popover.showPopover();
    } else if (point) {
      pointer = point;
    }
    positionPopover();
  }

  function queueClose(node) {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (active === node && !node.card.matches(':hover') && !node.popover.querySelector(':focus-visible')) {
        node.popover.hidePopover();
      }
    }, 300);
  }

  window.addEventListener('resize', positionPopover);
  try {
    const saved = JSON.parse(localStorage.getItem(scrollKey));
    if (Number.isFinite(saved) && saved >= 0) scroll.top = saved;
    else if ([saved?.left, saved?.top].every(value => Number.isFinite(value) && value >= 0)) scroll = saved;
  } catch {
    // The last position can still be restored while this page is open.
  }

  function readScroll() {
    scroll = { left: scroller.scrollLeft, top: scroller.scrollTop };
  }
  scroller.addEventListener('scroll', () => {
    if (!dialog.open) return;
    readScroll();
    positionPopover();
  });
  function saveScroll() {
    if (dialog.open) readScroll();
    try {
      localStorage.setItem(scrollKey, JSON.stringify(scroll));
    } catch {
      // The in-memory position remains available.
    }
  }
  scroller.addEventListener('scrollend', saveScroll);
  dialog.addEventListener('close', () => {
    active?.popover.hidePopover();
    saveScroll();
  });
  window.addEventListener('pagehide', saveScroll);

  function createCard(key) {
    const upgrade = UPGRADES[key];
    const card = element('div', 'tree-card');
    const trigger = element('button', 'tree-talent');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', upgrade.name);
    trigger.setAttribute('aria-expanded', 'false');
    const art = element('img', 'tree-card-art');
    art.src = './arte/' + talentIcon(key);
    art.alt = '';
    art.width = 48;
    art.height = 48;
    trigger.append(art);
    const maxLevel = talentMaxLevel(key);
    const cost = element('span', 'tree-card-cost');
    const progress = element('span', 'tree-card-level');
    progress.id = 'talento-nivel-' + key;
    progress.hidden = maxLevel === 1;
    cost.id = 'talento-custo-' + key;

    const popover = element('section', 'tree-popover');
    popover.setAttribute('popover', 'auto');
    popover.id = 'talento-detalhes-' + key;
    const heading = element('h4', 'tree-card-title', upgrade.name);
    heading.id = 'talento-nome-' + key;
    popover.setAttribute('aria-labelledby', heading.id);
    trigger.setAttribute('aria-controls', popover.id);
    const effect = maxLevel > 1 ? upgrade.description + ' por nível' : upgrade.description;
    popover.append(heading, element('p', 'tree-card-effect', effect));
    card.append(trigger, cost, progress, popover);

    const status = element('p', 'tree-card-status');
    status.id = 'talento-status-' + key;
    trigger.setAttribute('aria-describedby', [cost.id, progress.id, status.id].join(' '));
    popover.append(status);
    const node = { card, trigger, popover, status, cost, progress, maxLevel };
    function followPointer(event) {
      if (event.pointerType === 'mouse') showPopover(node, { x: event.clientX, y: event.clientY });
    }
    trigger.addEventListener('pointerenter', followPointer);
    trigger.addEventListener('pointermove', followPointer);
    card.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') queueClose(node);
    });
    popover.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    popover.addEventListener('pointerleave', () => queueClose(node));
    trigger.addEventListener('click', () => {
      purchase(key);
      showPopover(node);
    });
    trigger.addEventListener('focus', () => {
      if (trigger.matches(':focus-visible')) showPopover(node);
    });
    card.addEventListener('focusout', event => {
      if (!card.contains(event.relatedTarget) && active === node && !card.matches(':hover')) {
        popover.hidePopover();
      }
    });
    popover.addEventListener('beforetoggle', event => {
      trigger.setAttribute('aria-expanded', String(event.newState === 'open'));
      if (event.newState === 'closed' && active === node) active = undefined;
    });
    card.id = 'talento-' + key;
    cards.set(key, node);
    return card;
  }

  for (const [category, { name, color }] of Object.entries(TALENT_CATEGORIES)) {
    const section = element('section', 'tree-branch');
    const title = element('h3', 'tree-branch-title', name);
    title.id = 'ramo-' + category;
    section.setAttribute('aria-labelledby', title.id);
    section.style.setProperty('--branch-color', color);
    const graph = element('div', 'tree-branch-graph');
    const overlay = document.createElementNS(svgNamespace, 'svg');
    overlay.setAttribute('aria-hidden', 'true');
    graph.append(overlay);
    const levels = branchLevels(category);
    for (const keys of levels) {
      const row = element('div', 'tree-level');
      row.append(...keys.map(createCard));
      graph.append(row);
    }
    section.append(title, graph);
    branches.append(section);
    new ResizeObserver(() => drawConnections(graph, overlay, levels, cards)).observe(graph);
  }

  return {
    restoreScroll() {
      scroller.scrollTo(scroll);
    },
    update(state, ignoreSoulCost = false) {
      balance.textContent = state.souls.toLocaleString('pt-BR') + ' Almas';
      for (const [key, { card, trigger, status, cost, progress, maxLevel }] of cards) {
        const level = talentLevel(state.upgrades, key);
        const price = nextTalentCost(key, level);
        const ranked = maxLevel > 1;
        const missing = missingPrerequisites(state, key);
        let reason = '';
        if (price === null) reason = ranked ? 'Nível máximo' : 'Adquirida';
        else if (state.status === 'battle') reason = 'Disponível entre batalhas';
        else if (missing.length) reason = 'Faltam pré-requisitos';
        else if (!ignoreSoulCost && state.souls < price) reason = 'Almas insuficientes';
        const displayedPrice = ranked ? price : UPGRADES[key].cost;
        const adminPurchase = !reason && ignoreSoulCost && state.souls < price;
        cost.textContent = adminPurchase ? 'Grátis (ADMIN)' :
          displayedPrice === null ? '' : displayedPrice.toLocaleString('pt-BR') + ' Almas';
        if (ranked) progress.textContent = `Nível ${level}/${maxLevel}`;
        status.textContent = reason;
        status.hidden = !reason;
        card.classList.toggle('is-bought', level > 0);
        card.classList.toggle('is-available', !reason);
        const name = UPGRADES[key].name;
        const action = level > 0 ? 'Aprimorar ' : 'Comprar ';
        trigger.setAttribute('aria-label', reason ? name : action + name);
      }
    },
  };
}
