export const FACTIONS = {
  esquerda: {
    name: 'Frente da Esquerda', motto: 'Ninguém solta o megafone de ninguém.',
    buildings: {
      quartel: ['Comitê de bairro', 'Militante da faixa'],
      vigia: ['Rádio comunitária', 'Panfleteiro de longo alcance'],
      garagem: ['Palanque popular', 'Orador do palanque'],
      escudo: ['Sede sindical', 'Piquete de aço'],
      saude: ['Posto popular', 'Brigadista do SUS'],
      rede: ['Coletivo digital', 'Fiscal de textão'],
      movimento: ['Central de caravanas', 'Caravaneiro'],
      gabinete: ['Gabinete da frente', 'Relator da base'],
    },
  },
  direita: {
    name: 'Bloco da Direita', motto: 'A base está fechada no grupo.',
    buildings: {
      quartel: ['Comitê patriota', 'Manifestante da bandeira'],
      vigia: ['Canal de opinião', 'Comentarista de plantão'],
      garagem: ['Tribuna da ordem', 'Profeta do grupo'],
      escudo: ['Associação de ordem', 'Guardião do cercadinho'],
      saude: ['Clínica do convênio', 'Socorrista do plano'],
      rede: ['Central de grupos', 'Fiscal de corrente'],
      movimento: ['Ponto da motociata', 'Motociateiro'],
      gabinete: ['Gabinete do bloco', 'Relator da base'],
    },
  },
};

export const BUILDINGS = {
  quartel: { name: 'Comitê', role: 'Infantaria barata', cost: 45, interval: 3.4, art: 'quartel' },
  vigia: { name: 'Comunicação', role: 'Dano à distância', cost: 75, interval: 5, art: 'vigia' },
  garagem: { name: 'Tribuna', role: 'Magia à distância', cost: 115, interval: 7, art: 'vigia' },
  escudo: { name: 'Organização', role: 'Linha de frente resistente', cost: 95, interval: 6, art: 'quartel', requires: 'organizacao' },
  saude: { name: 'Posto de saúde', role: 'Cura aliados feridos', cost: 105, interval: 7.5, art: 'vigia', requires: 'saude' },
  rede: { name: 'Central digital', role: 'Dano em área', cost: 140, interval: 8, art: 'vigia', requires: 'rede' },
  movimento: { name: 'Mobilização de rua', role: 'Unidade rápida com primeira investida', cost: 100, interval: 5.8, art: 'garagem', requires: 'rua' },
  gabinete: { name: 'Gabinete', role: 'Elite com ataque em área', cost: 210, interval: 10, art: 'quartel', requires: 'gabinete' },
};

export const UNITS = {
  quartel: { hp: 30, damage: 11, range: 22, speed: 52, row: 0, attackInterval: 0.9 },
  vigia: { hp: 19, damage: 13, range: 136, speed: 45, row: 1, attackInterval: 0.9 },
  garagem: { hp: 30, damage: 24, range: 150, speed: 40, row: 2, attackInterval: 1.3 },
  escudo: { hp: 120, damage: 10, range: 24, speed: 32, row: 0, attackInterval: 1.25 },
  saude: { hp: 32, damage: 4, heal: 12, range: 100, speed: 46, row: 1, attackInterval: 1.6 },
  rede: { hp: 25, damage: 17, range: 160, radius: 42, speed: 40, row: 1, attackInterval: 1.7 },
  movimento: { hp: 42, damage: 15, charge: 2.4, range: 24, speed: 86, row: 0, attackInterval: 1.15 },
  gabinete: { hp: 130, damage: 29, range: 72, radius: 30, speed: 35, row: 3, attackInterval: 1.4 },
};

export function buildingName(faction, kind) {
  return FACTIONS[faction].buildings[kind][0];
}

export function unitName(faction, kind) {
  return FACTIONS[faction].buildings[kind][1];
}

export function buildingUnlocked(state, kind) {
  const requirement = BUILDINGS[kind].requires;
  return !requirement || state.upgrades.includes(requirement);
}
