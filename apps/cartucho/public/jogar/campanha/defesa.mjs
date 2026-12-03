import { separateTroops } from './colisao.mjs';
import { BUILDINGS, FACTIONS, UNITS, buildingUnlocked } from './catalogo.mjs';
export { BUILDINGS, FACTIONS, UNITS, buildingName, unitName, buildingUnlocked } from './catalogo.mjs';

export const TALENT_CATEGORIES = {
  gerais: { name: 'Gerais', color: '#d7bc7d', root: 'muralha', x: 0, y: -820 },
  melee: { name: 'Corpo a corpo', color: '#e3a278', root: 'organizacao', x: -710, y: -410 },
  ranged: { name: 'Distância', color: '#a3cf8d', root: 'auditorio', x: 710, y: -410 },
  magic: { name: 'Magia', color: '#9cdce3', root: 'volume', x: 710, y: 410 },
  mobilizacao: { name: 'Mobilização', color: '#e6ce72', root: 'logistica', x: 0, y: 820 },
  suporte: { name: 'Suporte', color: '#a7c6f0', root: 'saude', x: -710, y: 410 },
};

export const UPGRADES = {
  muralha: { name: 'Blindagem do palanque', description: '+80 de vida da base', cost: 2, health: 80, art: 'quartel', category: 'gerais', x: -280, y: -1150, requires: [] },
  bastiao: { name: 'Cercadinho reforçado', description: '+100 de vida da base', cost: 3, health: 100, art: 'quartel', category: 'gerais', x: -560, y: -1510, requires: ['muralha'] },
  cidadela: { name: 'Base blindada', description: '+140 de vida da base', cost: 5, health: 140, art: 'quartel', category: 'gerais', x: -560, y: -1870, requires: ['bastiao'] },
  abrigo: { name: 'Tenda do cafezinho', description: '+20% de vida das tropas', cost: 3, troopHealth: 0.2, art: 'quartel', category: 'gerais', x: 0, y: -1510, requires: ['muralha'] },
  perimetro: { name: 'Palanque fechado', description: '+160 de vida da base e +15% de vida das tropas', cost: 6, health: 160, troopHealth: 0.15, art: 'quartel', category: 'gerais', x: -280, y: -2230, requires: ['cidadela', 'abrigo'] },

  treino: { name: 'Militância calejada', description: '+30% de dano das tropas', cost: 2, damage: 0.3, art: 'vigia', category: 'gerais', x: 280, y: -1150, requires: [] },
  vanguarda: { name: 'Casca grossa', description: '+30% de vida das tropas', cost: 3, troopHealth: 0.3, art: 'vigia', category: 'gerais', x: 280, y: -1510, requires: ['treino'] },
  elite: { name: 'Tropa do gabinete', description: '+45% de dano das tropas', cost: 5, damage: 0.45, art: 'vigia', category: 'gerais', x: 280, y: -1870, requires: ['vanguarda'] },
  preciso: { name: 'Na ponta da língua', description: '+20% de dano das tropas', cost: 3, damage: 0.2, art: 'vigia', category: 'gerais', x: 840, y: -1510, requires: ['treino'] },
  companhia: { name: 'Fechados com a base', description: '+35% de vida e +25% de dano das tropas', cost: 6, troopHealth: 0.35, damage: 0.25, art: 'vigia', category: 'gerais', x: 560, y: -2230, requires: ['elite', 'preciso'] },

  logistica: { name: 'Chama no grupo', description: 'Intervalo de recrutamento 20% menor', cost: 2, interval: 0.8, art: 'garagem', category: 'mobilizacao', x: 0, y: 1150, requires: [] },
  reserva: { name: 'Fundo do cafezinho', description: '+30 de ouro no início da fase', cost: 3, gold: 30, art: 'garagem', category: 'mobilizacao', x: 280, y: 1510, requires: ['logistica'] },
  convocacao: { name: 'Todo mundo na rua', description: 'Intervalo de recrutamento mais 25% menor', cost: 5, interval: 0.75, art: 'garagem', category: 'mobilizacao', x: 280, y: 1870, requires: ['reserva'] },
  depositos: { name: 'Vaquinha da base', description: '+25 de ouro no início da fase', cost: 3, gold: 25, art: 'garagem', category: 'mobilizacao', x: -280, y: 1510, requires: ['logistica'] },
  corredores: { name: 'Excursão para Brasília', description: 'Intervalo de recrutamento 15% menor e +40 de ouro inicial', cost: 6, interval: 0.85, gold: 40, art: 'garagem', category: 'mobilizacao', x: 0, y: 2230, requires: ['convocacao', 'rua'] },

  comando: { name: 'Acordão de emergência', description: '+80 de vida da base e +30% de dano das tropas', cost: 7, health: 80, damage: 0.3, art: 'vigia', category: 'gerais', x: 0, y: -2590, requires: ['perimetro', 'companhia'] },
  retaguarda: { name: 'Apoio nos bastidores', description: '+25% de vida das tropas e +45 de ouro inicial', cost: 7, troopHealth: 0.25, gold: 45, art: 'garagem', category: 'mobilizacao', x: 0, y: 2950, requires: ['buzina', 'mutirao'] },
  coalizao: { name: 'Grande coalizão', description: '+150 de vida da base e intervalo de recrutamento 20% menor', cost: 9, health: 150, interval: 0.8, art: 'quartel', category: 'gerais', x: 280, y: -2950, requires: ['comando', 'disciplina'] },
  organizacao: { name: 'Carteirinha carimbada', description: 'Libera a construção de organização e sua tropa de escudo', cost: 2, unlock: 'escudo', art: 'quartel', category: 'melee', x: -996, y: -575, requires: [] },
  saude: { name: 'Plantão da base', description: 'Libera o posto de saúde, que recruta curandeiros', cost: 3, unlock: 'saude', art: 'vigia', category: 'suporte', x: -996, y: 575, requires: [] },
  rede: { name: 'Gabinete do textão', description: 'Libera a central digital, com ataques em área', cost: 3, unlock: 'rede', art: 'vigia', category: 'ranged', x: 1308, y: -755, requires: ['auditorio'] },
  rua: { name: 'Bora pra rua', description: 'Libera mobilização de rua e tropas de investida', cost: 2, unlock: 'movimento', art: 'garagem', category: 'mobilizacao', x: -280, y: 1870, requires: ['depositos'] },
  gabinete: { name: 'Cargo de confiança', description: 'Libera o gabinete e sua tropa de elite', cost: 6, unlock: 'gabinete', art: 'quartel', category: 'magic', x: 1308, y: 755, requires: ['volume'] },
  faixa: { name: 'Faixa de respeito', description: '+35% de dano da infantaria dos comitês', cost: 2, unitKind: 'quartel', unitDamage: 0.35, art: 'quartel', category: 'melee', x: -1448, y: -513, requires: ['organizacao'] },
  auditorio: { name: 'Microfone aberto', description: '+30% de dano das tropas de comunicação', cost: 3, unitKind: 'vigia', unitDamage: 0.3, art: 'vigia', category: 'ranged', x: 996, y: -575, requires: [] },
  volume: { name: 'Discurso incendiário', description: '+35% de dano das tropas de magia', cost: 3, unitKind: 'garagem', unitDamage: 0.35, art: 'garagem', category: 'magic', x: 996, y: 575, requires: [] },
  colete: { name: 'Colete da organização', description: '+45% de vida das tropas de escudo', cost: 3, unitKind: 'escudo', unitHealth: 0.45, art: 'quartel', category: 'melee', x: -1168, y: -997, requires: ['organizacao'] },
  receita: { name: 'Receita de cafezinho', description: '+50% de cura do posto de saúde', cost: 4, unitKind: 'saude', unitHeal: 0.5, art: 'vigia', category: 'suporte', x: -1308, y: 755, requires: ['saude'] },
  viral: { name: 'Foi de corrente', description: '+30% de dano das tropas digitais', cost: 4, unitKind: 'rede', unitDamage: 0.3, art: 'vigia', category: 'ranged', x: 1619, y: -935, requires: ['rede'] },
  buzina: { name: 'Buzinaço', description: '+40% de dano das tropas de mobilização de rua', cost: 3, unitKind: 'movimento', unitDamage: 0.4, art: 'garagem', category: 'mobilizacao', x: 280, y: 2590, requires: ['corredores'] },
  emenda: { name: 'Emenda do relator', description: '+35% de vida das tropas do gabinete', cost: 5, unitKind: 'gabinete', unitHealth: 0.35, art: 'quartel', category: 'magic', x: 1619, y: 935, requires: ['gabinete'] },
  disciplina: { name: 'Questão de ordem', description: 'Ataques de todas as tropas 15% mais rápidos', cost: 5, attackSpeed: 0.15, art: 'vigia', category: 'gerais', x: 560, y: -2590, requires: ['companhia'] },
  mutirao: { name: 'Mutirão de domingo', description: 'Construções custam 15% menos ouro', cost: 4, constructionDiscount: 0.15, art: 'garagem', category: 'mobilizacao', x: -280, y: 2590, requires: ['corredores'] },

};

export function missingPrerequisites(state, key) {
  return UPGRADES[key].requires.filter(required => !state.upgrades.includes(required));
}

function campaignBonuses(upgrades) {
  const bonuses = { health: 120, damage: 1, troopHealth: 1, interval: 1, gold: 75, attackSpeed: 1, constructionDiscount: 0, units: {} };
  for (const key of upgrades) {
    const upgrade = UPGRADES[key];
    bonuses.health += upgrade.health ?? 0;
    bonuses.damage += upgrade.damage ?? 0;
    bonuses.troopHealth += upgrade.troopHealth ?? 0;
    bonuses.interval *= upgrade.interval ?? 1;
    bonuses.gold += upgrade.gold ?? 0;
    bonuses.attackSpeed += upgrade.attackSpeed ?? 0;
    bonuses.constructionDiscount += upgrade.constructionDiscount ?? 0;
    if (upgrade.unitKind) {
      const specific = bonuses.units[upgrade.unitKind] ??= { damage: 1, health: 1, heal: 1 };
      specific.damage += upgrade.unitDamage ?? 0;
      specific.health += upgrade.unitHealth ?? 0;
      specific.heal += upgrade.unitHeal ?? 0;
    }
  }
  return bonuses;
}

export const PHASES = [
  { name: 'A praça é nossa', waves: [[8, 0], [13, 0], [17, 2]] },
  { name: 'Cerco ao palanque', waves: [[16, 2], [20, 5], [28, 6]] },
  { name: 'Caravana na estrada', waves: [[14, 8], [14, 16], [20, 19]] },
  { name: 'A batalha dos grupos', waves: [[36, 4], [43, 7], [48, 12]] },
  { name: 'Votação decisiva', waves: [[25, 19], [33, 22], [40, 26]] },
  { name: 'Último ato em Brasília', waves: [[45, 18], [51, 23], [58, 30]] },
];

const RAIDERS = { hp: 24, damage: 8, range: 18, speed: 54 };
const HEAVY = { hp: 66, damage: 17, range: 24, speed: 39 };
export const BASE_X = 86;
export const FIELD_WIDTH = 960;
export const ATTACK_DURATION = 0.28;
export const ATTACK_CONTACT = ATTACK_DURATION / 2;

export function startPhase(phase = 0, upgrades = [], souls = 0, faction = 'esquerda', collisions = true) {
  const bonuses = campaignBonuses(upgrades);
  return {
    phase, collisions, faction: Object.hasOwn(FACTIONS, faction) ? faction : 'esquerda', upgrades: [...upgrades], souls, bonuses, status: 'ready',
    hp: bonuses.health, maxHp: bonuses.health, gold: bonuses.gold,
    plots: Array.from({ length: 15 }, (_, i) => i === 0 ? { kind: 'quartel', level: 1, timer: 0 } : null),
    wave: -1, clearedWaves: 0, nextWave: 4, queue: [], spawnTimer: 0,
    allies: [], enemies: [], projectiles: [], elapsed: 0, nextId: 0, nextShot: 0,
  };
}

export function constructionCost(state, kind) {
  return Math.ceil(BUILDINGS[kind].cost * (1 - Math.min(0.5, state.bonuses.constructionDiscount)));
}

export function build(state, slot, kind) {
  const building = Object.hasOwn(BUILDINGS, kind) && BUILDINGS[kind];
  if (!building || !['ready', 'battle'].includes(state.status) ||
      !Number.isInteger(slot) || state.plots[slot] !== null || !buildingUnlocked(state, kind) || state.gold < constructionCost(state, kind)) return false;
  state.gold -= constructionCost(state, kind);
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
  if (!['ready', 'intermission', 'defeat', 'victory'].includes(state.status) || !Object.hasOwn(UPGRADES, key)) return false;
  const upgrade = UPGRADES[key];
  if (state.upgrades.includes(key) || missingPrerequisites(state, key).length > 0 ||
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
  if (state.status === 'intermission') return startPhase(state.phase + 1, state.upgrades, state.souls, state.faction, state.collisions);
  if (state.status === 'defeat') return startPhase(state.phase, state.upgrades, state.souls, state.faction, state.collisions);
  return state;
}

function unit(state, stats, kind, x) {
  return { ...stats, y: 213 + (state.nextId * 61) % 102, maxHp: stats.hp, charged: false, kind, x, cooldown: 0, swing: 0, id: state.nextId++ };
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
  if (state.enemies.length || state.projectiles.length) return;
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

function applyHit(state, attack, emit) {
  const { fighter, target, direction, damage, shot } = attack;
  if (!target || target.hp <= 0) return;
  const opponents = direction === 1 ? state.enemies : state.allies;
  const targets = fighter.radius ? opponents.filter(opponent =>
    opponent.hp > 0 && Math.hypot(opponent.x - target.x, state.collisions ? opponent.y - target.y : 0) <= fighter.radius) : [target];
  for (const victim of targets) {
    victim.hp -= damage;
    emit?.({ type: 'hit', fighter, target: victim, shot });
    if (victim.hp > 0) continue;
    const enemy = direction === 1;
    const gold = enemy ? (victim.kind === 'heavy' ? 14 : 8) : 0;
    state.gold += gold;
    emit?.({ type: 'death', target: victim, enemy, gold });
  }
}

function releaseAttack(state, fighter, attack, direction, emit, hitBase) {
  const { target } = attack;
  if (target && target.hp <= 0) return;
  const ranged = fighter.range >= 50 && target;
  const duration = ranged ? Math.max(0.08, Math.hypot(target.x - fighter.x, target.y - fighter.y) / 420) : 0;
  const shot = state.nextShot++;
  const damage = fighter.damage * (fighter.charged ? 1 : (fighter.charge ?? 1));
  fighter.charged = true;
  emit?.({ type: 'attack', fighter, target, duration, shot });
  if (!target) {
    hitBase(damage);
    emit?.({ type: 'base', fighter });
  } else if (ranged) {
    state.projectiles.push({ fighter, target, direction, damage, remaining: duration, shot });
  } else {
    applyHit(state, { fighter, target, direction, damage, shot }, emit);
  }
}

function updateProjectiles(state, dt, emit) {
  state.projectiles = state.projectiles.filter(projectile => {
    projectile.remaining -= dt;
    if (projectile.remaining > 0) return true;
    applyHit(state, projectile, emit);
    emit?.({ type: 'impact', shot: projectile.shot });
    return false;
  });
}

function fight(state, units, opponents, boundary, direction, dt, emit, hitBase) {
  for (const fighter of units) {
    if (fighter.hp <= 0) continue;
    fighter.cooldown -= dt;
    fighter.swing = Math.max(0, fighter.swing - dt);
    if (fighter.pendingAttack) {
      fighter.moving = false;
      fighter.pendingAttack.remaining -= dt;
      if (fighter.pendingAttack.remaining <= 0) {
        releaseAttack(state, fighter, fighter.pendingAttack, direction, emit, hitBase);
        fighter.pendingAttack = null;
      }
      continue;
    }
    if (fighter.swing > 0) {
      fighter.moving = false;
      continue;
    }
    let target;
    let distance = Infinity;
    for (const opponent of opponents) {
      const gap = state.collisions ? Math.hypot(opponent.x - fighter.x, opponent.y - fighter.y) : Math.abs(opponent.x - fighter.x);
      if (opponent.hp <= 0 || gap >= distance) continue;
      target = opponent;
      distance = gap;
    }
    const destination = target?.x ?? boundary;
    const gap = destination - fighter.x;
    const vertical = state.collisions && target ? target.y - fighter.y : 0;
    const travel = Math.hypot(gap, vertical);
    const range = target || hitBase ? fighter.range : 0;
    fighter.moving = travel > range;
    if (fighter.moving) {
      fighter.direction = Math.sign(gap);
      const movement = Math.min(fighter.speed * dt, travel - range);
      fighter.x += gap / travel * movement;
      fighter.y += vertical / travel * movement;
    } else if (fighter.cooldown <= 0 && (target || hitBase)) {
      fighter.cooldown = fighter.attackInterval ?? 0.9;
      fighter.swing = ATTACK_DURATION;
      fighter.direction = Math.sign(gap) || direction;
      fighter.pendingAttack = { target, remaining: ATTACK_CONTACT };
    }
  }
}

export function step(state, dt, emit) {
  if (state.status !== 'battle') return;
  state.elapsed += dt;
  updateWave(state, dt);
  if (state.status !== 'battle') return;
  updateProjectiles(state, dt, emit);
  const { bonuses } = state;
  for (const plot of state.plots) {
    if (!plot) continue;
    plot.timer -= dt;
    if (plot.timer > 0 || state.allies.length >= 100) continue;
    plot.timer = BUILDINGS[plot.kind].interval * bonuses.interval;
    const recruits = Math.min(plot.level, 100 - state.allies.length);
    for (let index = 0; index < recruits; index++) {
      const ally = unit(state, UNITS[plot.kind], plot.kind, BASE_X + 18);
      const specific = bonuses.units[plot.kind] ?? { damage: 1, health: 1, heal: 1 };
      ally.damage *= bonuses.damage * specific.damage;
      ally.hp *= bonuses.troopHealth * specific.health;
      ally.maxHp = ally.hp;
      ally.attackInterval /= bonuses.attackSpeed;
      if (ally.heal) ally.heal *= specific.heal;
      state.allies.push(ally);
    }
  }
  for (const healer of state.allies) {
    if (!healer.heal || healer.hp <= 0 || healer.cooldown > 0) continue;
    const wounded = state.allies.find(ally => ally.hp > 0 && ally.hp < ally.maxHp &&
      Math.hypot(ally.x - healer.x, state.collisions ? ally.y - healer.y : 0) <= healer.range);
    if (!wounded) continue;
    wounded.hp = Math.min(wounded.maxHp, wounded.hp + healer.heal);
    healer.cooldown = healer.attackInterval;
    healer.swing = ATTACK_DURATION;
    emit?.({ type: 'heal', fighter: healer, target: wounded });
  }
  fight(state, state.allies, state.enemies, 674, 1, dt, emit);
  fight(state, state.enemies, state.allies, BASE_X, -1, dt, emit, damage => {
    state.hp = Math.max(0, state.hp - damage);
  });
  if (state.collisions) separateTroops([...state.allies, ...state.enemies], BASE_X, FIELD_WIDTH - 16);
  state.enemies = state.enemies.filter(enemy => enemy.hp > 0);
  state.allies = state.allies.filter(ally => ally.hp > 0);
  if (state.hp === 0) {
    state.status = 'defeat';
  } else if (state.wave === state.clearedWaves && !state.queue.length && !state.enemies.length && !state.projectiles.length) {
    state.clearedWaves++;
    state.souls++;
    emit?.({ type: 'wave-cleared', last: state.clearedWaves === PHASES[state.phase].waves.length });
    if (state.clearedWaves === PHASES[state.phase].waves.length) {
      state.souls++;
      state.status = state.phase === PHASES.length - 1 ? 'victory' : 'intermission';
    }
  }
}
