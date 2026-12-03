export const BUILDINGS = {
  quartel: { name: 'Quartel', role: 'Infantaria', cost: 45, interval: 3.4 },
  vigia: { name: 'Posto de vigia', role: 'Tropa de longo alcance', cost: 75, interval: 5 },
  garagem: { name: 'Garagem', role: 'Blindados', cost: 115, interval: 7 },
};

export const BRANCHES = [
  {
    name: 'Fortificação', art: 'quartel', nodes: [
      { id: 'muralha', name: 'Muralha reforçada', description: '+80 de vida da base', cost: 2, health: 80 },
      { id: 'bastiao', name: 'Bastião', description: '+100 de vida da base', cost: 3, health: 100 },
      { id: 'cidadela', name: 'Cidadela', description: '+140 de vida da base', cost: 5, health: 140 },
    ],
  },
  {
    name: 'Tropas', art: 'vigia', nodes: [
      { id: 'treino', name: 'Tropas veteranas', description: '+30% de dano das tropas', cost: 2, damage: 0.3 },
      { id: 'vanguarda', name: 'Vanguarda', description: '+30% de vida das tropas', cost: 3, troopHealth: 0.3 },
      { id: 'elite', name: 'Guarda de elite', description: '+45% de dano das tropas', cost: 5, damage: 0.45 },
    ],
  },
  {
    name: 'Mobilização', art: 'garagem', nodes: [
      { id: 'logistica', name: 'Recrutamento rápido', description: 'Intervalo de recrutamento 20% menor', cost: 2, interval: 0.8 },
      { id: 'reserva', name: 'Reserva de guerra', description: '+30 de ouro no início da fase', cost: 3, gold: 30 },
      { id: 'convocacao', name: 'Convocação geral', description: 'Intervalo de recrutamento mais 25% menor', cost: 5, interval: 0.75 },
    ],
  },
];

export const UPGRADES = Object.fromEntries(BRANCHES.flatMap(({ nodes }) =>
  nodes.map((node, index) => [node.id, { ...node, requires: nodes[index - 1]?.id }])));

function campaignBonuses(upgrades) {
  const bonuses = { health: 120, damage: 1, troopHealth: 1, interval: 1, gold: 75 };
  for (const key of upgrades) {
    const upgrade = UPGRADES[key];
    bonuses.health += upgrade.health ?? 0;
    bonuses.damage += upgrade.damage ?? 0;
    bonuses.troopHealth += upgrade.troopHealth ?? 0;
    bonuses.interval *= upgrade.interval ?? 1;
    bonuses.gold += upgrade.gold ?? 0;
  }
  return bonuses;
}

export const PHASES = [
  { name: 'Primeiro contato', waves: [[8, 0], [13, 0], [17, 2]] },
  { name: 'Estrada sitiada', waves: [[16, 2], [20, 5], [28, 6]] },
  { name: 'Coluna blindada', waves: [[14, 8], [14, 16], [20, 19]] },
  { name: 'Cerco ao entardecer', waves: [[36, 4], [43, 7], [48, 12]] },
  { name: 'Linha de ruptura', waves: [[25, 19], [33, 22], [40, 26]] },
  { name: 'Última linha', waves: [[45, 18], [51, 23], [58, 30]] },
];

const ALLIES = {
  quartel: { hp: 30, damage: 11, range: 22, speed: 52 },
  vigia: { hp: 19, damage: 13, range: 136, speed: 45 },
  garagem: { hp: 88, damage: 24, range: 52, speed: 36 },
};
const RAIDERS = { hp: 24, damage: 8, range: 18, speed: 54 };
const HEAVY = { hp: 66, damage: 17, range: 24, speed: 39 };
export const BASE_X = 86;
export const FIELD_WIDTH = 960;

export function startPhase(phase = 0, upgrades = [], souls = 0) {
  const bonuses = campaignBonuses(upgrades);
  return {
    phase, upgrades: [...upgrades], souls, bonuses, status: 'ready',
    hp: bonuses.health, maxHp: bonuses.health, gold: bonuses.gold,
    plots: Array.from({ length: 12 }, (_, i) => i === 0 ? { kind: 'quartel', level: 1, timer: 0 } : null),
    wave: -1, clearedWaves: 0, nextWave: 4, queue: [], spawnTimer: 0,
    allies: [], enemies: [], elapsed: 0, nextId: 0,
  };
}

export function build(state, slot, kind) {
  const building = Object.hasOwn(BUILDINGS, kind) && BUILDINGS[kind];
  if (!building || !['ready', 'battle'].includes(state.status) ||
      !Number.isInteger(slot) || state.plots[slot] !== null || state.gold < building.cost) return false;
  state.gold -= building.cost;
  state.plots[slot] = { kind, level: 1, timer: 0 };
  return true;
}

export function buildingUpgradeCost(plot) {
  if (plot.level >= 3) return null;
  return Math.ceil(BUILDINGS[plot.kind].cost * (plot.level === 1 ? 0.75 : 1.25));
}

export function upgradeBuilding(state, slot) {
  if (state.status !== 'battle' || !Number.isInteger(slot)) return false;
  const plot = state.plots[slot];
  if (!plot) return false;
  const cost = buildingUpgradeCost(plot);
  if (cost === null || state.gold < cost) return false;
  state.gold -= cost;
  plot.level++;
  return true;
}

export function buyUpgrade(state, key) {
  if (!['ready', 'intermission', 'defeat'].includes(state.status) || !Object.hasOwn(UPGRADES, key)) return false;
  const upgrade = UPGRADES[key];
  if (state.upgrades.includes(key) || (upgrade.requires && !state.upgrades.includes(upgrade.requires)) ||
      state.souls < upgrade.cost) return false;
  state.souls -= upgrade.cost;
  state.upgrades.push(key);
  const bonuses = campaignBonuses(state.upgrades);
  if (state.status === 'ready') {
    state.hp += bonuses.health - state.maxHp;
    state.maxHp = bonuses.health;
    state.gold += bonuses.gold - state.bonuses.gold;
  }
  state.bonuses = bonuses;
  return true;
}

export function advance(state) {
  if (state.status === 'intermission') return startPhase(state.phase + 1, state.upgrades, state.souls);
  if (state.status === 'defeat') return startPhase(state.phase, state.upgrades, state.souls);
  return state;
}

function unit(state, stats, kind, x) {
  return { ...stats, kind, x, cooldown: 0, swing: 0, id: state.nextId++ };
}

function updateWave(state, dt) {
  if (state.queue.length) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const kind = state.queue.shift();
      state.enemies.push(unit(state, kind === 'heavy' ? HEAVY : RAIDERS, kind, FIELD_WIDTH - 16));
      state.spawnTimer += state.phase < 3 ? 0.42 : 0.3 - (state.phase - 3) * 0.03;
    }
    return;
  }
  if (state.enemies.length) return;
  const waves = PHASES[state.phase].waves;
  state.nextWave -= dt;
  if (state.nextWave > 0) return;
  const [regular, heavy] = waves[++state.wave];
  state.queue = Array.from({ length: regular + heavy }, (_, index) =>
    Math.floor((index + 1) * heavy / (regular + heavy)) > Math.floor(index * heavy / (regular + heavy))
      ? 'heavy' : 'raider');
  state.spawnTimer = 0;
  state.nextWave = 5;
}

function fight(state, units, opponents, boundary, direction, dt, emit, hitBase) {
  for (const fighter of units) {
    if (fighter.hp <= 0) continue;
    fighter.cooldown -= dt;
    fighter.swing = Math.max(0, fighter.swing - dt);
    let target;
    let distance = Infinity;
    for (const opponent of opponents) {
      const gap = Math.abs(opponent.x - fighter.x);
      if (opponent.hp <= 0 || gap >= distance) continue;
      target = opponent;
      distance = gap;
    }
    const destination = target?.x ?? boundary;
    const gap = destination - fighter.x;
    const range = target || hitBase ? fighter.range : 0;
    if (Math.abs(gap) > range) {
      fighter.direction = Math.sign(gap);
      fighter.x += fighter.direction * Math.min(fighter.speed * dt, Math.abs(gap) - range);
    } else if (fighter.cooldown <= 0 && (target || hitBase)) {
      fighter.cooldown = 0.9;
      fighter.swing = 0.28;
      fighter.direction = Math.sign(gap) || direction;
      if (!target) {
        hitBase(fighter.damage);
        emit?.({ type: 'base', fighter });
        continue;
      }
      target.hp -= fighter.damage;
      emit?.({ type: 'hit', fighter, target });
      if (target.hp <= 0) {
        const enemy = direction === 1;
        const gold = enemy ? (target.kind === 'heavy' ? 14 : 8) : 0;
        state.gold += gold;
        emit?.({ type: 'death', target, enemy, gold });
      }
    }
  }
}

export function step(state, dt, emit) {
  if (state.status !== 'battle') return;
  state.elapsed += dt;
  updateWave(state, dt);
  if (state.status !== 'battle') return;
  const { bonuses } = state;
  for (const plot of state.plots) {
    if (!plot) continue;
    plot.timer -= dt;
    if (plot.timer > 0 || state.allies.length >= 100) continue;
    plot.timer = BUILDINGS[plot.kind].interval * bonuses.interval;
    const recruits = Math.min(plot.level, 100 - state.allies.length);
    for (let index = 0; index < recruits; index++) {
      const ally = unit(state, ALLIES[plot.kind], plot.kind, BASE_X + 18);
      ally.damage *= bonuses.damage;
      ally.hp *= bonuses.troopHealth;
      state.allies.push(ally);
    }
  }
  fight(state, state.allies, state.enemies, 674, 1, dt, emit);
  fight(state, state.enemies, state.allies, BASE_X, -1, dt, emit, damage => {
    state.hp = Math.max(0, state.hp - damage);
  });
  state.enemies = state.enemies.filter(enemy => enemy.hp > 0);
  state.allies = state.allies.filter(ally => ally.hp > 0);
  if (state.hp === 0) {
    state.status = 'defeat';
  } else if (state.wave === state.clearedWaves && !state.queue.length && !state.enemies.length) {
    state.clearedWaves++;
    state.souls++;
    if (state.clearedWaves === PHASES[state.phase].waves.length) {
      state.souls++;
      state.status = state.phase === PHASES.length - 1 ? 'victory' : 'intermission';
    }
  }
}
