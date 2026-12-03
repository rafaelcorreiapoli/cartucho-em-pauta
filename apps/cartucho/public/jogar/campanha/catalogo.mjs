import { ENEMY_ELITES } from './fases.mjs';

export const FACTIONS = {
  esquerda: {
    name: 'Frente da Esquerda', motto: 'A praça é de quem defende.',
    buildings: {
      quartel: ['Diretório Acadêmico', 'Estudante da Federal'],
      vigia: ['Casa de Cultura Indígena', 'Arqueiro Indígena'],
      garagem: ['Paróquia Popular', 'Pastor da Paróquia'],
      escudo: ['Sede do Sindicato', 'Sindicalista'],
      movimento: ['Acampamento do MST', 'Brigadista do MST'],
      rede: ['Ocupação Urbana', 'Black Bloc'],
      gabinete: ['Departamento de Humanas', 'Professor de Teoria Crítica'],
    },
  },
  direita: {
    name: 'Bloco da Direita', motto: 'A base está fechada no grupo.',
    buildings: {
      quartel: ['Comitê patriota', 'Faria Limer'],
      vigia: ['Canal de opinião', 'Comentarista de plantão'],
      garagem: ['Tribuna da ordem', 'Profeta do grupo'],
      escudo: ['Associação de ordem', 'Caminhoneiro'],
      movimento: ['Ponto da motociata', 'Motociateiro'],
      rede: ['Central de grupos', 'Fiscal de corrente'],
      gabinete: ['Gabinete do bloco', 'Estrategista do bloco'],
    },
  },
};

// Stable IDs preserve purchased talents from previous campaign saves.
export const BUILDINGS = {
  quartel: { name: 'Diretório Acadêmico', role: 'Infantaria barata', cost: 45, art: 'construcoes/diretorio' },
  vigia: { name: 'Casa de Cultura Indígena', role: 'Flechas precisas de longo alcance', cost: 75, art: 'construcoes/casa-indigena', requires: 'auditorio' },
  garagem: { name: 'Paróquia Popular', role: 'Cura aliados', cost: 110, art: 'construcoes/paroquia', requires: 'volume' },
  escudo: { name: 'Sede do Sindicato', role: 'Linha de frente resistente', cost: 90, art: 'construcoes/sindicato', requires: 'organizacao' },
  movimento: { name: 'Acampamento do MST', role: 'Golpe em área na linha de frente', cost: 105, art: 'construcoes/acampamento', requires: 'rua' },
  rede: { name: 'Ocupação Urbana', role: 'Pedras em área a média distância', cost: 120, art: 'construcoes/ocupacao', requires: 'rede' },
  gabinete: { name: 'Departamento de Humanas', role: 'Magia em área e lentidão', cost: 175, art: 'construcoes/humanas', requires: 'gabinete' },
};

export const UNITS = {
  quartel: { hp: 36, damage: 10, range: 22, speed: 52, row: 0, attackInterval: 1, lineage: 'melee' },
  vigia: { hp: 22, damage: 16, range: 160, speed: 45, row: 1, attackInterval: 1.25, lineage: 'ranged' },
  garagem: { hp: 30, damage: 0, heal: 7, range: 120, speed: 40, row: 2, attackInterval: 1.8, lineage: 'magic' },
  escudo: { hp: 135, damage: 8, range: 24, speed: 32, row: 0, attackInterval: 1.4, lineage: 'melee' },
  movimento: { hp: 56, damage: 17, radius: 25, charge: 1.4, range: 24, speed: 46, row: 0, attackInterval: 1.6, lineage: 'melee' },
  rede: { hp: 27, damage: 15, range: 115, radius: 42, speed: 44, row: 1, attackInterval: 1.7, lineage: 'ranged' },
  gabinete: { hp: 38, damage: 23, range: 145, radius: 36, slow: 0.7, speed: 35, row: 3, attackInterval: 2, lineage: 'magic' },
};

export function troopStats(faction, kind) {
  if (faction === 'direita' && kind === 'escudo') {
    const { range, projectile, attackInterval } = ENEMY_ELITES.guardiao;
    return { ...UNITS.escudo, range, projectile, attackInterval, lineage: 'ranged' };
  }
  return UNITS[kind];
}

export function buildingRole(faction, kind) {
  return faction === 'direita' && kind === 'escudo' ? 'Arremessa pneus a média distância' : BUILDINGS[kind].role;
}

export function buildingName(faction, kind) { return FACTIONS[faction].buildings[kind][0]; }
export function unitName(faction, kind) { return FACTIONS[faction].buildings[kind][1]; }
export function buildingUnlocked(state, kind) {
  const requirement = BUILDINGS[kind].requires;
  return !requirement || state.upgrades.includes(requirement);
}
