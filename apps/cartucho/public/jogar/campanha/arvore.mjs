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
        const x1 = from.left + from.width / 2 - area.left;
        const x2 = to.left + to.width / 2 - area.left;
        const y1 = from.bottom - area.top;
        const y2 = to.top - area.top;
        const rowBottom = source.parentElement.getBoundingClientRect().bottom - area.top;
        const mid = (rowBottom + y2) / 2;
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
  let scrollTop = 0;
  try {
    const saved = Number(localStorage.getItem(scrollKey));
    if (Number.isFinite(saved) && saved >= 0) scrollTop = saved;
  } catch {
    // The last position can still be restored while this page is open.
  }

  scroller.addEventListener('scroll', () => {
    if (!dialog.open) return;
    scrollTop = scroller.scrollTop;
  });
  function saveScroll() {
    try {
      localStorage.setItem(scrollKey, String(scrollTop));
    } catch {
      // The in-memory position remains available.
    }
  }
  scroller.addEventListener('scrollend', saveScroll);
  dialog.addEventListener('close', saveScroll);
  window.addEventListener('pagehide', saveScroll);

  function createCard(key) {
    const upgrade = UPGRADES[key];
    const card = element('article', 'tree-card');
    const heading = element('h4', 'tree-card-title', upgrade.name);
    heading.tabIndex = -1;
    const art = element('img', 'tree-card-art');
    art.src = './arte/talentos-a/' + key + '.webp';
    art.alt = '';
    art.width = 48;
    art.height = 48;
    heading.prepend(art);
    card.append(heading, element('p', 'tree-card-effect', upgrade.description));

    const requirements = new Map();
    if (upgrade.requires.length) {
      const list = element('ul', 'tree-requirements');
      list.setAttribute('aria-label', 'Pré-requisitos');
      for (const parent of upgrade.requires) {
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
          target.heading.focus({ preventScroll: true });
          target.card.scrollIntoView({ block: 'start' });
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
    card.append(footer);
    card.id = 'talento-' + key;
    cards.set(key, { card, heading, status, button, requirements });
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
    scroller.append(section);
    new ResizeObserver(() => drawConnections(graph, overlay, levels, cards)).observe(graph);
  }

  return {
    restoreScroll() {
      scroller.scrollTop = scrollTop;
    },
    update(state) {
      balance.textContent = state.souls.toLocaleString('pt-BR') + ' Almas';
      for (const [key, { card, status, button, requirements }] of cards) {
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
        const price = cost.toLocaleString('pt-BR') + ' Almas';
        status.textContent = bought ? reason : [price, reason].filter(Boolean).join(' · ');
        button.setAttribute('aria-disabled', String(Boolean(reason)));
        button.textContent = bought ? 'Adquirida' : 'Comprar';
        button.setAttribute('aria-label', bought ? UPGRADES[key].name + ' adquirida' : 'Comprar ' + UPGRADES[key].name);
        card.classList.toggle('is-bought', bought);
      }
    },
  };
}
