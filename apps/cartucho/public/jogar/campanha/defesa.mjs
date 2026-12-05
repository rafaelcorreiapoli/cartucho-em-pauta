import { PHASES, BOSSES, ENEMY_ELITES } from './fases.mjs';
export { PHASES, BOSSES, ENEMY_ELITES } from './fases.mjs';
import { separateTroops } from './colisao.mjs';
import { BUILDINGS, FACTIONS, UNITS, buildingUnlocked, troopStats } from './catalogo.mjs';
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
  primeiroLote: { name: 'Primeira construção grátis', description: 'A primeira construção de cada fase não custa ouro', cost: 10, freeFirstBuilding: true, icon: 'construcoes/diretorio', category: 'gerais', requires: [] },
  partidaRapida: { name: 'Recrutamento adiantado', description: 'O primeiro ciclo de recrutamento de cada fase começa com 3 segundos adiantados', cost: 12, productionHeadStart: 3, icon: 'unidades/estudante-icone', category: 'mobilizacao', requires: [] },
  muralha: { name: 'Blindagem do palanque', description: '+80 de vida da base', cost: 15, health: 80, art: 'quartel', category: 'gerais', x: -280, y: -1150, requires: [] },
  bastiao: { name: 'Cercadinho reforçado', description: '+100 de vida da base', cost: 50, health: 100, art: 'quartel', category: 'gerais', x: -560, y: -1510, requires: ['muralha'] },
  cidadela: { name: 'Base blindada', description: '+140 de vida da base', cost: 1000, health: 140, art: 'quartel', category: 'gerais', x: -560, y: -1870, requires: ['bastiao'] },
  abrigo: { name: 'Tenda do cafezinho', description: '+20% de vida das tropas', cost: 35, troopHealth: 0.2, art: 'quartel', category: 'gerais', x: 0, y: -1510, requires: ['muralha'] },
  perimetro: { name: 'Palanque fechado', description: '+160 de vida da base e +15% de vida das tropas', cost: 2500, health: 160, troopHealth: 0.15, art: 'quartel', category: 'gerais', x: -280, y: -2230, requires: ['cidadela', 'abrigo'] },

  treino: { name: 'Militância calejada', description: '+20% de dano das tropas', cost: 20, damage: 0.2, art: 'vigia', category: 'gerais', x: 280, y: -1150, requires: [] },
  vanguarda: { name: 'Casca grossa', description: '+30% de vida das tropas', cost: 40, troopHealth: 0.3, art: 'vigia', category: 'gerais', x: 280, y: -1510, requires: ['treino'] },
  elite: { name: 'Tropa do gabinete', description: '+25% de dano das tropas', cost: 180, damage: 0.25, art: 'vigia', category: 'gerais', x: 280, y: -1870, requires: ['vanguarda'] },
  preciso: { name: 'Na ponta da língua', description: '+20% de dano das tropas', cost: 80, damage: 0.2, art: 'vigia', category: 'gerais', x: 840, y: -1510, requires: ['treino'] },
  companhia: { name: 'Fechados com a base', description: '+25% de vida e +15% de dano das tropas', cost: 2200, troopHealth: 0.25, damage: 0.15, art: 'vigia', category: 'gerais', x: 560, y: -2230, requires: ['elite', 'preciso'] },

  logistica: { name: 'Chama no grupo', description: 'Ciclo global de produção 10% mais curto', cost: 25, interval: 0.9, art: 'garagem', category: 'mobilizacao', x: 0, y: 1150, requires: [] },
  reserva: { name: 'Fundo do cafezinho', description: '+30 de ouro no início da fase', cost: 60, gold: 30, art: 'garagem', category: 'mobilizacao', x: 280, y: 1510, requires: ['logistica'] },
  convocacao: { name: 'Todo mundo na rua', description: 'Ciclo global de produção 15% mais curto', cost: 1200, interval: 0.85, art: 'garagem', category: 'mobilizacao', x: 280, y: 1870, requires: ['reserva'] },
  depositos: { name: 'Vaquinha da base', description: '+25 de ouro no início da fase', cost: 65, gold: 25, art: 'garagem', category: 'mobilizacao', x: -280, y: 1510, requires: ['logistica'] },
  corredores: { name: 'Excursão para Brasília', description: 'Ciclo global de produção 10% mais curto e +40 de ouro inicial', cost: 2200, interval: 0.9, gold: 40, art: 'garagem', category: 'mobilizacao', x: 0, y: 2230, requires: ['convocacao'] },

  comando: { name: 'Acordão de emergência', description: '+80 de vida da base e +30% de dano das tropas', cost: 3500, health: 80, damage: 0.3, art: 'vigia', category: 'gerais', x: 0, y: -2590, requires: ['perimetro', 'companhia'] },
  retaguarda: { name: 'Apoio nos bastidores', description: '+25% de vida das tropas e +45 de ouro inicial', cost: 3500, troopHealth: 0.25, gold: 45, art: 'garagem', category: 'mobilizacao', x: 0, y: 2950, requires: ['mutirao'] },
  coalizao: { name: 'Grande coalizão', description: '+150 de vida da base e ciclo global de produção 10% mais curto', cost: 5000, health: 150, interval: 0.9, art: 'quartel', category: 'gerais', x: 280, y: -2950, requires: ['comando', 'disciplina'] },
  organizacao: { name: 'Carteirinha carimbada', description: 'Libera a Sede do Sindicato e os sindicalistas', cost: 25, unlock: 'escudo', art: 'quartel', category: 'melee', x: -996, y: -575, requires: [] },
  saude: { name: 'Cuidado da comunidade', description: '+30% de cura dos pastores', cost: 60, unitKind: 'garagem', unitHeal: .3, art: 'vigia', category: 'suporte', x: -996, y: 575, requires: [] },
  rede: { name: 'Autodefesa da ocupação', description: 'Libera a Ocupação Urbana e o Black Bloc', cost: 110, unlock: 'rede', art: 'vigia', category: 'ranged', x: 1308, y: -755, requires: ['auditorio'] },
  rua: { name: 'Terra e resistência', description: 'Libera o Acampamento do MST e seus brigadistas', cost: 50, unlock: 'movimento', art: 'garagem', category: 'melee', x: -280, y: 1870, requires: ['organizacao'] },
  gabinete: { name: 'Cátedra de resistência', description: 'Libera o Departamento de Humanas e seus professores', cost: 200, unlock: 'gabinete', art: 'quartel', category: 'magic', x: 1308, y: 755, requires: ['volume'] },
  faixa: { name: 'Faixa de respeito', description: '+35% de dano da infantaria dos comitês', cost: 45, unitKind: 'quartel', unitDamage: 0.35, art: 'quartel', category: 'melee', x: -1448, y: -513, requires: ['organizacao'] },
  auditorio: { name: 'Arquearia', description: 'Libera a Casa de Cultura Indígena e os arqueiros', cost: 75, unlock: 'vigia', art: 'vigia', category: 'ranged', x: 996, y: -575, requires: [] },
  volume: { name: 'Bênção da comunidade', description: 'Libera a Paróquia Popular e dá +25% de cura aos pastores', cost: 150, unlock: 'garagem', unitKind: 'garagem', unitHeal: 0.25, art: 'garagem', category: 'magic', x: 996, y: 575, requires: [] },
  colete: { name: 'Colete da organização', description: '+45% de vida das tropas de escudo', cost: 100, unitKind: 'escudo', unitHealth: 0.45, art: 'quartel', category: 'melee', x: -1168, y: -997, requires: ['organizacao'] },
  receita: { name: 'Mãos que acolhem', description: '+40% de cura dos pastores', cost: 120, unitKind: 'garagem', unitHeal: 0.4, art: 'vigia', category: 'suporte', x: -1308, y: 755, requires: ['saude'] },
  viral: { name: 'Pedrada certeira', description: '+25% de dano do Black Bloc', cost: 145, unitKind: 'rede', unitDamage: 0.25, art: 'vigia', category: 'ranged', x: 1619, y: -935, requires: ['rede'] },
  buzina: { name: 'Força do mutirão', description: '+25% de dano dos brigadistas', cost: 90, unitKind: 'movimento', unitDamage: 0.25, art: 'garagem', category: 'melee', x: 280, y: 2590, requires: ['rua'] },
  emenda: { name: 'Tese bem defendida', description: '+35% de vida dos professores', cost: 240, unitKind: 'gabinete', unitHealth: 0.35, art: 'quartel', category: 'magic', x: 1619, y: 935, requires: ['gabinete'] },
  disciplina: { name: 'Questão de ordem', description: 'Ataques de todas as tropas 15% mais rápidos', cost: 3000, attackSpeed: 0.15, art: 'vigia', category: 'gerais', x: 560, y: -2590, requires: ['companhia'] },
  mutirao: { name: 'Mutirão de domingo', description: 'Construções custam 15% menos ouro', cost: 2000, constructionDiscount: 0.15, art: 'garagem', category: 'mobilizacao', x: -280, y: 2590, requires: ['corredores'] },
  diretoriosVizinhos: { name: 'Diretórios em rede', description: 'Cada Diretório com outro Diretório em um dos quatro lados recruta +1 por ciclo. Limite de +1 por Diretório.', cost: 25, talentArt: 'faixa', category: 'mobilizacao', requires: [] },
  arqueirosProtegidos: { name: 'Linha de cobertura', description: 'A Casa de Cultura recruta +1 arqueiro por ciclo com uma construção de corpo a corpo no lote à direita.', cost: 100, talentArt: 'preciso', category: 'ranged', requires: ['auditorio'] },
  sindicatosAlinhados: { name: 'Fileira sindical', description: 'Cada Sede do Sindicato com outra Sede imediatamente acima ou abaixo recruta +1 por ciclo. Limite de +1 por Sede.', cost: 75, talentArt: 'colete', category: 'melee', requires: ['organizacao'] },
  humanasDiversas: { name: 'Troca de saberes', description: 'O Departamento de Humanas recruta +1 professor por ciclo quando seus quatro lados incluem vizinhos de pelo menos dois tipos diferentes.', cost: 250, talentArt: 'emenda', category: 'magic', requires: ['gabinete'] },


  prontidao: { name: 'Prontidão', description: '+10% de velocidade de ataque das tropas', cost: 50, attackSpeed: .10, talentArt: 'disciplina', category: 'gerais', requires: ['treino'] },
  marcha: { name: 'Marcha organizada', description: '+10% de velocidade de movimento das tropas', cost: 45, moveSpeed: .10, talentArt: 'corredores', category: 'mobilizacao', requires: ['logistica'] },
  passoFirme: { name: 'Passo firme', description: '+15% de velocidade de movimento da infantaria inicial', cost: 40, maxLevel: 3, unitKind: 'quartel', unitMoveSpeed: .15, talentArt: 'faixa', category: 'melee', requires: ['organizacao'] },
  miraTreinada: { name: 'Mira treinada', description: '+15% de dano dos arqueiros', cost: 80, maxLevel: 3, unitKind: 'vigia', unitDamage: .15, talentArt: 'preciso', category: 'ranged', requires: ['auditorio'] },
  abrigoDosArqueiros: { name: 'Abrigo dos arqueiros', description: '+20% de vida dos arqueiros', cost: 85, unitKind: 'vigia', unitHealth: .20, talentArt: 'abrigo', category: 'ranged', requires: ['auditorio'] },
  tiroRapido: { name: 'Tiro rápido', description: '+12% de velocidade de ataque dos arqueiros', cost: 105, unitKind: 'vigia', unitAttackSpeed: .12, talentArt: 'viral', category: 'ranged', requires: ['auditorio'] },
  poderArcano: { name: 'Poder arcano', description: '+20% de dano das tropas de magia ofensiva', cost: 150, maxLevel: 3, unitKind: 'gabinete', unitDamage: .20, talentArt: 'emenda', category: 'magic', requires: ['gabinete'] },
  conjuracaoAgil: { name: 'Conjuração ágil', description: '+12% de velocidade de ataque das tropas de magia ofensiva', cost: 175, unitKind: 'gabinete', unitAttackSpeed: .12, talentArt: 'companhia', category: 'magic', requires: ['gabinete'] },
  equipeResistente: { name: 'Equipe resistente', description: '+20% de vida das tropas de cura', cost: 75, maxLevel: 3, unitKind: 'garagem', unitHealth: .20, talentArt: 'colete', category: 'suporte', requires: ['saude'] },
  atendimentoRapido: { name: 'Atendimento rápido', description: '+15% de frequência de cura', cost: 95, unitKind: 'garagem', unitAttackSpeed: .15, talentArt: 'receita', category: 'suporte', requires: ['saude'] },


};

export function talentMaxLevel(key) {
  return UPGRADES[key].maxLevel ?? 1;
}

export function talentLevel(upgrades, key) {
  return upgrades.reduce((level, acquired) => level + Number(acquired === key), 0);
}

export function nextTalentCost(key, level) {
  return level < talentMaxLevel(key) ? UPGRADES[key].cost * (level + 1) : null;
}

export function missingPrerequisites(state, key) {
  return UPGRADES[key].requires.filter(required => !state.upgrades.includes(required));
}

const BASE_UNIT_BONUSES = { damage: 1, health: 1, heal: 1, moveSpeed: 1, attackSpeed: 1 };

function campaignBonuses(upgrades) {
  const bonuses = { health: 160, damage: 1, troopHealth: 1, interval: 1, gold: 75 + BUILDINGS.quartel.cost, attackSpeed: 1, moveSpeed: 1, constructionDiscount: 0, freeFirstBuilding: false, productionHeadStart: 0, units: {} };
  for (const key of upgrades) {
    const upgrade = UPGRADES[key];
    bonuses.health += upgrade.health ?? 0;
    bonuses.damage += upgrade.damage ?? 0;
    bonuses.troopHealth += upgrade.troopHealth ?? 0;
    bonuses.interval *= upgrade.interval ?? 1;
    bonuses.gold += upgrade.gold ?? 0;
    bonuses.attackSpeed += upgrade.attackSpeed ?? 0;
    bonuses.moveSpeed += upgrade.moveSpeed ?? 0;
    bonuses.constructionDiscount += upgrade.constructionDiscount ?? 0;
    bonuses.freeFirstBuilding ||= upgrade.freeFirstBuilding === true;
    bonuses.productionHeadStart += upgrade.productionHeadStart ?? 0;
    if (upgrade.unitKind) {
      const specific = bonuses.units[upgrade.unitKind] ??= { ...BASE_UNIT_BONUSES };
      specific.damage += upgrade.unitDamage ?? 0;
      specific.health += upgrade.unitHealth ?? 0;
      specific.heal += upgrade.unitHeal ?? 0;
      specific.moveSpeed += upgrade.unitMoveSpeed ?? 0;
      specific.attackSpeed += upgrade.unitAttackSpeed ?? 0;
    }
  }
  return bonuses;
}



const RAIDERS = { hp: 24, damage: 8, range: 18, speed: 54 };
const HEAVY = { hp: 85, damage: 14, range: 24, radius: 20, speed: 36, attackInterval: 1.5 };
const SHOOTERS = { hp: 24, damage: 9, range: 145, speed: 43, attackInterval: 1.4 };
export const KILL_GOLD = { raider: 4, heavy: 9, shooter: 6 };
export const BASE_X = 86;
export const BASE_PRODUCTION_CYCLE = 10;

export function productionInterval(state) {
  return BASE_PRODUCTION_CYCLE * state.bonuses.interval;
}
export const FIELD_WIDTH = 960;
export const ATTACK_DURATION = 0.28;
export const ATTACK_CONTACT = ATTACK_DURATION / 2;

export function startPhase(phase = 0, upgrades = [], souls = 0, faction = 'esquerda', collisions = true) {
  const bonuses = campaignBonuses(upgrades);
  return {
    phase, collisions, faction: Object.hasOwn(FACTIONS, faction) ? faction : 'esquerda', upgrades: [...upgrades], souls, bonuses, status: 'ready',
    hp: bonuses.health, maxHp: bonuses.health, gold: bonuses.gold + phase * 35,
    productionElapsed: bonuses.productionHeadStart,
    plots: Array(15).fill(null),
    assaultStarted: false, defeatedEnemies: 0, nextWave: 12, queue: [], spawnTimer: 0,
    allies: [], enemies: [], projectiles: [], elapsed: 0, nextId: 0, nextShot: 0,
  };
}

export function constructionCost(state, kind) {
  if (state.bonuses.freeFirstBuilding && state.plots.every(plot => plot === null)) return 0;
  return Math.ceil(BUILDINGS[kind].cost * (1 - Math.min(0.5, state.bonuses.constructionDiscount)));
}

export function build(state, slot, kind) {
  const building = Object.hasOwn(BUILDINGS, kind) && BUILDINGS[kind];
  if (!building || !['ready', 'battle'].includes(state.status) ||
      !Number.isInteger(slot) || state.plots[slot] !== null || !buildingUnlocked(state, kind) || state.gold < constructionCost(state, kind)) return false;
  state.gold -= constructionCost(state, kind);
  state.plots[slot] = { kind, level: 1 };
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

export function buyUpgrade(state, key, ignoreSoulCost = false) {
  if (!['ready', 'intermission', 'defeat', 'victory'].includes(state.status) || !Object.hasOwn(UPGRADES, key)) return false;
  const cost = nextTalentCost(key, talentLevel(state.upgrades, key));
  if (cost === null || missingPrerequisites(state, key).length > 0) return false;
  const canPay = state.souls >= cost;
  if (!canPay && !ignoreSoulCost) return false;
  if (canPay) state.souls -= cost;
  state.upgrades.push(key);
  const bonuses = campaignBonuses(state.upgrades);
  if (state.status === 'ready') {
    state.hp += bonuses.health - state.maxHp;
    state.maxHp = bonuses.health;
    state.gold += bonuses.gold - state.bonuses.gold;
    state.productionElapsed += bonuses.productionHeadStart - state.bonuses.productionHeadStart;
  }
  state.bonuses = bonuses;
  return true;
}

export function advance(state) {
  if (state.status === 'intermission') return startPhase(state.phase + 1, state.upgrades, state.souls, state.faction, state.collisions);
  if (state.status === 'defeat') return startPhase(0, state.upgrades, state.souls, state.faction, state.collisions);
  return state;
}

function unit(state, stats, kind, x) {
  return { ...stats, y: 213 + (state.nextId * 61) % 102, maxHp: stats.hp, charged: false, kind, x, cooldown: 0, swing: 0, id: state.nextId++ };
}

export function assaultQueue(phaseIndex, fromGroup = 0) {
  const phase = PHASES[phaseIndex];
  const queue = phase.reinforcements.slice(fromGroup).flatMap(([regular, heavy, shooters]) =>
    [['raider', regular], ['heavy', heavy], ['shooter', shooters]]
      .flatMap(([kind, count]) => Array.from({ length: count }, (_, index) =>
        ({ kind, order: (index + .5) / count })))
      .sort((a, b) => a.order - b.order).map(entry => entry.kind));
  const elites = Object.entries(ENEMY_ELITES).filter(([, elite]) => elite.phase > 1 && elite.phase <= phaseIndex + 1);
  if (elites.length) {
    const spacing = phaseIndex < 5 ? 22 - (phaseIndex - 2) * 3 : 12 - elites.length;
    for (let index = spacing; index < queue.length; index += spacing) {
      const [kind] = elites[Math.floor(index / spacing - 1) % elites.length];
      queue[index] = kind;
    }
  }
  let raiders = 0;
  for (const [index, kind] of queue.entries()) {
    if (kind === 'raider' && raiders++ % 2 === 0) queue[index] = 'relator';
  }
  if (phase.boss) queue.splice(Math.floor(queue.length * .78), 0, phase.boss);
  return queue;
}

function updateAssault(state, dt, emit) {
  if (!state.assaultStarted && !state.queue.length && !state.enemies.length && !state.projectiles.length) {
    state.nextWave -= dt;
    if (state.nextWave > 0) return;
    state.assaultStarted = true;
    state.queue = assaultQueue(state.phase);
    state.assaultSize = state.queue.length;
  }
  if (state.queue.length) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const kind = state.queue.shift();
      const boss = BOSSES[kind];
      const stats = boss ?? ENEMY_ELITES[kind] ?? (kind === 'heavy' ? HEAVY : kind === 'shooter' ? SHOOTERS : RAIDERS);
      const phase = PHASES[state.phase];
      const remaining = Math.min(1, state.queue.length / (state.assaultSize || 1));
      const pressure = phase.healthScale + (1 - remaining) * .08;
      const enemy = unit(state, boss ? stats : { ...stats, hp: Math.round(stats.hp * pressure), damage: Math.round(stats.damage * phase.damageScale) }, kind, boss ? FIELD_WIDTH - 110 : FIELD_WIDTH - 16);
      if (boss) enemy.summonTimer = boss.summonInterval;
      state.enemies.push(enemy);
      if (boss) emit?.({ type: 'titan-arrival', x: enemy.x, y: enemy.y, radius: enemy.bodyRadius });
      state.spawnTimer += phase.spawnInterval + remaining * .85;
    }
  }
}

function applyHit(state, attack, emit) {
  const { fighter, target, direction, damage, shot } = attack;
  if (!target || target.hp <= 0 || (fighter.kind === 'garagem' || fighter.support)) return;
  if (fighter.boss) emit?.({ type: 'titan-impact', x: target.x, y: target.y, radius: fighter.radius });
  const professorBlast = fighter.kind === 'gabinete';
  const radius = fighter.radius ?? (professorBlast ? UNITS.gabinete.radius : 0);
  if (professorBlast) emit?.({ type: 'professor-impact', x: target.x, y: target.y, radius });
  const opponents = direction === 1 ? state.enemies : state.allies;
  const targets = radius ? opponents.filter(opponent =>
    opponent.hp > 0 && Math.hypot(opponent.x - target.x, state.collisions || professorBlast ? opponent.y - target.y : 0) <= radius) : [target];
  for (const victim of targets) {
    victim.hp -= damage;
    if (fighter.slow) { victim.slowRemaining = 1.4; victim.slowFactor = fighter.slow; }
    emit?.({ type: 'hit', fighter, target: victim, shot });
    if (victim.hp > 0) continue;
    const enemy = direction === 1;
    const gold = enemy ? BOSSES[victim.kind]?.gold ?? ENEMY_ELITES[victim.kind]?.gold ?? KILL_GOLD[victim.kind] ?? 4 : 0;
    if (enemy) {
      state.souls++;
      state.defeatedEnemies++;
    }
    state.gold += gold;
    emit?.({ type: 'death', target: victim, enemy, gold });
  }
}

function releaseAttack(state, fighter, attack, direction, emit, hitBase) {
  const { target } = attack;
  if (target && target.hp <= 0) return;
  if (attack.healing) {
    target.hp = Math.min(target.maxHp, target.hp + fighter.heal);
    emit?.({ type: 'heal', fighter, target });
    return;
  }
  const tire = fighter.projectile === 'tire';
  const destination = target ?? (tire && hitBase ? { x: BASE_X, y: fighter.y } : null);
  const duration = fighter.range >= 50 && destination
    ? Math.max(0.08, Math.hypot(destination.x - fighter.x, destination.y - fighter.y) / (tire ? 260 : 420))
    : 0;
  const shot = state.nextShot++;
  const damage = fighter.damage * (fighter.charged ? 1 : (fighter.charge ?? 1));
  fighter.charged = true;
  emit?.({ type: 'attack', fighter, target: destination, duration, shot });
  if (duration) {
    state.projectiles.push({ fighter, target, direction, damage, remaining: duration, shot });
  } else if (!target) {
    hitBase(damage);
    if (fighter.boss) emit?.({ type: 'titan-impact', x: BASE_X, y: fighter.y, radius: fighter.radius });
    emit?.({ type: 'base', fighter });
  } else {
    applyHit(state, { fighter, target, direction, damage, shot }, emit);
  }
}

function updateProjectiles(state, dt, emit, hitBase) {
  state.projectiles = state.projectiles.filter(projectile => {
    projectile.remaining -= dt;
    if (projectile.remaining > 0) return true;
    if (projectile.target) {
      applyHit(state, projectile, emit);
    } else {
      hitBase(projectile.damage);
      emit?.({ type: 'base', fighter: projectile.fighter });
    }
    emit?.({ type: 'impact', shot: projectile.shot });
    return false;
  });
}

function fight(state, units, opponents, boundary, direction, dt, emit, hitBase) {
  for (const fighter of units) {
    if (fighter.hp <= 0) continue;
    if (fighter.boss) fighter.direction = direction;
    fighter.cooldown -= dt;
    fighter.slowRemaining = Math.max(0, (fighter.slowRemaining ?? 0) - dt);
    fighter.swing = Math.max(0, fighter.swing - dt);
    if ((fighter.kind === 'garagem' || fighter.support) && !fighter.pendingAttack?.healing) fighter.pendingAttack = null;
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
    if (fighter.heal && fighter.cooldown <= 0) {
      const wounded = units.find(ally => ally.hp > 0 && ally.hp < ally.maxHp &&
        Math.hypot(ally.x - fighter.x, state.collisions ? ally.y - fighter.y : 0) <= fighter.range);
      if (wounded) {
        fighter.cooldown = fighter.attackInterval;
        fighter.swing = fighter.attackDuration ?? ATTACK_DURATION;
        fighter.pendingAttack = { target: wounded, healing: true, remaining: (fighter.attackDuration ?? ATTACK_DURATION) / 2 };
        fighter.moving = false;
        continue;
      }
    }
    let target;
    let distance = Infinity;
    for (const opponent of opponents) {
      if (fighter.boss && (opponent.x - fighter.x) * direction < 0) continue;
      const gap = state.collisions ? Math.hypot(opponent.x - fighter.x, opponent.y - fighter.y) : Math.abs(opponent.x - fighter.x);
      if (opponent.hp <= 0 || gap >= distance) continue;
      target = opponent;
      distance = gap;
    }
    const destination = target?.x ?? (hitBase ? boundary : Math.max(fighter.x, boundary));
    if (!target && !hitBase) fighter.direction = direction;
    const gap = destination - fighter.x;
    const vertical = state.collisions && target ? target.y - fighter.y : 0;
    const travel = Math.hypot(gap, vertical);
    const range = target || hitBase ? fighter.range + Math.max(0, (target?.bodyRadius ?? 9) - 9) + Math.max(0, (fighter.bodyRadius ?? 9) - 9) : 0;
    fighter.moving = travel > range;
    if (fighter.moving) {
      if (!fighter.boss) fighter.direction = Math.sign(gap);
      const movement = Math.min(fighter.speed * (fighter.slowRemaining > 0 ? fighter.slowFactor : 1) * dt, travel - range);
      fighter.x += gap / travel * movement;
      fighter.y += vertical / travel * movement;
    } else if (fighter.kind !== 'garagem' && !fighter.support && fighter.cooldown <= 0 && (target || hitBase)) {
      fighter.cooldown = fighter.attackInterval ?? 0.9;
      fighter.swing = fighter.attackDuration ?? ATTACK_DURATION;
      if (!fighter.boss) fighter.direction = Math.sign(gap) || direction;
      fighter.pendingAttack = { target, remaining: (fighter.attackDuration ?? ATTACK_DURATION) / 2 };
    }
  }
}

export function placementBonuses(plots, upgrades) {
  return plots.map((plot, slot) => {
    const column = slot % 3;
    const above = plots[slot - 3]?.kind;
    const below = plots[slot + 3]?.kind;
    const left = column > 0 ? plots[slot - 1]?.kind : undefined;
    const right = column < 2 ? plots[slot + 1]?.kind : undefined;
    const neighbors = [above, below, left, right];

    switch (plot?.kind) {
      case 'quartel':
        return Number(upgrades.includes('diretoriosVizinhos') && neighbors.includes('quartel'));
      case 'vigia':
        return Number(upgrades.includes('arqueirosProtegidos') && UNITS[right]?.lineage === 'melee');
      case 'escudo':
        return Number(upgrades.includes('sindicatosAlinhados') && (above === 'escudo' || below === 'escudo'));
      case 'gabinete':
        return Number(upgrades.includes('humanasDiversas') && new Set(neighbors.filter(Boolean)).size >= 2);
      default:
        return 0;
    }
  });
}

export function placementPreview(state, slot, kind, current = placementBonuses(state.plots, state.upgrades)) {
  const plots = state.plots.with(slot, { kind, level: 1 });
  const gains = placementBonuses(plots, state.upgrades).map((bonus, index) => bonus - current[index]);
  return { gains, total: gains.reduce((sum, gain) => sum + gain, 0) };
}

function recruit(state) {
  const { bonuses } = state;
  const extra = placementBonuses(state.plots, state.upgrades);
  for (const [slot, plot] of state.plots.entries()) {
    if (!plot) continue;
    const recruits = Math.min(plot.level + extra[slot], 100 - state.allies.length);
    for (let index = 0; index < recruits; index++) {
      const ally = unit(state, troopStats(state.faction, plot.kind), plot.kind, BASE_X + 18 + (slot % 3) * 28);
      ally.y = 179 + Math.floor(slot / 3) * 29 + (index - (recruits - 1) / 2) * 10;
      const specific = bonuses.units[plot.kind] ?? BASE_UNIT_BONUSES;
      ally.damage *= bonuses.damage * specific.damage;
      ally.hp *= bonuses.troopHealth * specific.health;
      ally.maxHp = ally.hp;
      ally.speed *= bonuses.moveSpeed * specific.moveSpeed;
      ally.attackInterval /= bonuses.attackSpeed * specific.attackSpeed;
      if (ally.heal) ally.heal *= specific.heal;
      state.allies.push(ally);
    }
  }
}

export function step(state, dt, emit) {
  if (state.status !== 'battle') return;
  state.elapsed += dt;
  updateAssault(state, dt, emit);
  if (state.status !== 'battle') return;
  const hitBase = damage => { state.hp = Math.max(0, state.hp - damage * .5); };
  updateProjectiles(state, dt, emit, hitBase);
  for (const boss of state.enemies) {
    if (!boss.summonInterval || boss.hp <= 0) continue;
    boss.summonTimer -= dt;
    if (boss.summonTimer <= 0) {
      boss.summonTimer = boss.summonInterval;
      state.queue.push('guardiao', 'motociateiro', 'fiscal');
    }
  }
  state.productionElapsed += dt;
  const interval = productionInterval(state);
  while (state.productionElapsed + 1e-8 >= interval) {
    state.productionElapsed = Math.max(0, state.productionElapsed - interval);
    recruit(state);
  }
  fight(state, state.allies, state.enemies, FIELD_WIDTH - 16, 1, dt, emit);
  fight(state, state.enemies, state.allies, BASE_X, -1, dt, emit, hitBase);
  if (state.collisions) separateTroops([...state.allies, ...state.enemies], BASE_X, FIELD_WIDTH - 16);
  state.enemies = state.enemies.filter(enemy => enemy.hp > 0);
  state.allies = state.allies.filter(ally => ally.hp > 0);
  if (state.hp === 0) {
    state.status = 'defeat';
  } else if (state.assaultStarted && !state.queue.length && !state.enemies.length && !state.projectiles.length) {
    state.status = state.phase === PHASES.length - 1 ? 'victory' : 'intermission';
  }
}
