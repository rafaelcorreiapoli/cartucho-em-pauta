import { UPGRADES, TALENT_CATEGORIES, missingPrerequisites } from './defesa.mjs';

const scrollKey = 'base-aliada-tree-scroll';
const svgNamespace = 'http://www.w3.org/2000/svg';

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
        if (!levels[index - 1]?.includes(prerequisite)) continue;
        const source = cards.get(prerequisite).card;
        const from = source.getBoundingClientRect();
        const to = cards.get(key).card.getBoundingClientRect();
        const x1 = Math.round(from.left + from.width / 2 - area.left);
        const x2 = Math.round(to.left + to.width / 2 - area.left);
        const y1 = from.bottom - area.top;
        const y2 = to.top - area.top;
        const rowBottom = source.parentElement.getBoundingClientRect().bottom - area.top;
        const mid = Math.round((rowBottom + y2) / 2);
        const path = document.createElementNS(svgNamespace, 'path');
        path.setAttribute('d', `M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`);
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

  function createCard(key, previousLevel) {
    const upgrade = UPGRADES[key];
    const card = element('div', 'tree-card');
    const trigger = element('button', 'tree-talent');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', upgrade.name);
    trigger.setAttribute('aria-expanded', 'false');
    const art = element('img', 'tree-card-art');
    art.src = './arte/talentos-a/' + key + '.webp';
    art.alt = '';
    art.width = 48;
    art.height = 48;
    trigger.append(art);
    const price = upgrade.cost.toLocaleString('pt-BR') + ' Almas';
    const cost = element('span', 'tree-card-cost', price);
    cost.id = 'talento-custo-' + key;
    trigger.setAttribute('aria-describedby', cost.id);

    const popover = element('section', 'tree-popover');
    popover.setAttribute('popover', 'auto');
    popover.id = 'talento-detalhes-' + key;
    const heading = element('h4', 'tree-card-title', upgrade.name);
    heading.id = 'talento-nome-' + key;
    popover.setAttribute('aria-labelledby', heading.id);
    trigger.setAttribute('aria-controls', popover.id);
    popover.append(heading, element('p', 'tree-card-effect', upgrade.description));
    card.append(trigger, cost, popover);

    const requirements = new Map();
    const unconnected = upgrade.requires.filter(parent => !previousLevel?.includes(parent));
    if (unconnected.length) {
      const list = element('ul', 'tree-requirements');
      list.setAttribute('aria-label', 'Pré-requisitos');
      for (const parent of unconnected) {
        const prerequisite = UPGRADES[parent];
        const text = prerequisite.name + (prerequisite.category === upgrade.category
          ? '' : ' · ' + TALENT_CATEGORIES[prerequisite.category].name);
        const item = element('li');
        const link = element('a', '', text);
        link.href = '#talento-' + parent;
        link.addEventListener('click', event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          const target = cards.get(parent);
          target.card.scrollIntoView({ block: 'center', inline: 'center' });
          target.trigger.focus({ preventScroll: true });
          showPopover(target);
        });
        item.append(link);
        list.append(item);
        requirements.set(parent, link);
      }
      card.append(list);
    }

    const footer = element('div', 'tree-card-footer');
    const status = element('span', 'tree-card-status');
    status.id = 'talento-status-' + key;
    const button = element('button', 'tree-buy', 'Comprar');
    button.type = 'button';
    button.setAttribute('aria-describedby', status.id);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'false') purchase(key);
    });
    footer.append(status, button);
    popover.append(footer);
    const node = { card, trigger, popover, status, button, requirements };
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
    trigger.addEventListener('click', () => showPopover(node));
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
    for (const [index, keys] of levels.entries()) {
      const row = element('div', 'tree-level');
      row.append(...keys.map(key => createCard(key, levels[index - 1])));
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
    update(state) {
      balance.textContent = state.souls.toLocaleString('pt-BR') + ' Almas';
      for (const [key, { card, trigger, status, button, requirements }] of cards) {
        const bought = state.upgrades.includes(key);
        const missing = new Set(missingPrerequisites(state, key));
        for (const [parent, link] of requirements) {
          const met = !missing.has(parent);
          link.classList.toggle('is-met', met);
          link.setAttribute('aria-label', link.textContent + (met ? ', adquirido' : ', necessário'));
        }
        const cost = UPGRADES[key].cost;
        let reason = '';
        if (bought) reason = 'Adquirida';
        else if (state.status === 'battle') reason = 'Disponível entre batalhas';
        else if (missing.size) reason = 'Faltam pré-requisitos';
        else if (state.souls < cost) reason = 'Almas insuficientes';
        status.textContent = reason;
        status.hidden = !reason;
        button.setAttribute('aria-disabled', String(Boolean(reason)));
        button.textContent = bought ? 'Adquirida' : 'Comprar';
        button.setAttribute('aria-label', bought ? UPGRADES[key].name + ' adquirida' : 'Comprar ' + UPGRADES[key].name);
        card.classList.toggle('is-bought', bought);
        trigger.setAttribute('aria-label', bought ? UPGRADES[key].name + ', adquirida' : UPGRADES[key].name);
      }
    },
  };
}
