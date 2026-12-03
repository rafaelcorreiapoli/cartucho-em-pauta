export const ENEMY_ELITES = {
  guardiao: { phase: 3, equivalent: 'escudo', name: 'Guardião do cercadinho', color: '#e7bf58',
    hp: 112, damage: 15, range: 20, speed: 31, bodyRadius: 11, attackInterval: 1.45, gold: 10 },
  motociateiro: { phase: 6, equivalent: 'movimento', name: 'Motociateiro', color: '#fa915a',
    hp: 48, damage: 17, range: 19, speed: 79, charge: 1.6, attackInterval: 1.1, gold: 8 },
  fiscal: { phase: 8, equivalent: 'rede', name: 'Fiscal de corrente', color: '#f4de95',
    hp: 34, damage: 13, range: 163, speed: 39, slow: .72, attackInterval: 1.6, gold: 8 },
  profeta: { phase: 12, equivalent: 'garagem', name: 'Profeta do grupo', color: '#b5f393',
    hp: 48, damage: 0, heal: 25, range: 110, speed: 39, support: true, attackInterval: 1.55, gold: 10 },
  relator: { phase: 16, equivalent: 'gabinete', name: 'Relator da base', color: '#dab4ff',
    hp: 52, damage: 16, range: 145, radius: 36, speed: 36, magicBlast: true, attackInterval: 2.2, gold: 12 },
};

export const BOSSES = {
  'mamae-falei': { name: 'Mamãe Falei', title: 'O fiscal da câmera', hp: 3000, damage: 35, range: 135, radius: 54, speed: 23, attackInterval: 2.2, bodyRadius: 46, gold: 90, attackDuration: .8, boss: true },
  marcal: { name: 'Pablo Marçal', title: 'O coach titã', hp: 5700, damage: 49, range: 24, radius: 65, speed: 32, attackInterval: 1.8, bodyRadius: 46, charge: 1.5, gold: 150, attackDuration: .7, boss: true },
  bolsonaro: { name: 'Jair Bolsonaro', title: 'O último cercadão', hp: 10500, damage: 62, range: 38, radius: 78, speed: 21, attackInterval: 2.3, bodyRadius: 46, summonInterval: 11, gold: 250, attackDuration: 1, boss: true },
};

const plans = [
  ['A praça é nossa', [6,0,0], [9,0,0], [11,1,0]],
  ['Cerco ao diretório', [8,0,0], [11,1,1], [14,1,1]],
  ['Disputa no campus', [10,0,1], [13,1,1], [16,1,2]],
  ['Panfleto contra corrente', [13,1,2], [16,1,3], [20,2,3]],
  ['A rua não dorme', [14,1,3], [19,2,4], [24,3,4]],
  ['Caravana na estrada', [17,1,2], [22,2,3], [28,3,4]],
  ['Assembleia extraordinária', [18,2,3], [24,3,4], [30,4,5]],
  ['Cerco à ocupação', [22,3,4], [28,4,5], [34,5,6]],
  ['A véspera da confusão', [24,4,5], [30,5,6], [38,6,7]],
  ['Câmera ligada', [22,4,4], [28,6,5], [24,5,4], 'mamae-falei'],
  ['Depois da transmissão', [24,8,8], [32,11,10], [40,14,12]],
  ['Batalha dos grupos', [32,6,12], [38,9,14], [46,12,16]],
  ['Conselho em resistência', [24,12,8], [30,16,10], [38,19,12]],
  ['A ponte dos coletivos', [30,10,10], [38,14,12], [46,17,15]],
  ['Plenária sob pressão', [32,12,12], [40,16,14], [48,20,16]],
  ['O bairro se organiza', [28,16,10], [36,20,12], [44,24,15]],
  ['Correnteza de rumores', [36,10,16], [44,14,20], [52,18,24]],
  ['Mutirão de resistência', [34,16,14], [42,20,18], [50,24,22]],
  ['Escalada do palanque', [36,18,16], [44,23,20], [52,28,24]],
  ['A montanha do coach', [30,18,12], [38,22,16], [32,18,12], 'marcal'],
  ['O dia seguinte ao curso', [38,18,16], [46,24,20], [54,30,24]],
  ['Votação decisiva', [34,24,18], [42,30,22], [50,36,26]],
  ['A praça cercada', [42,16,22], [50,22,27], [58,28,32]],
  ['Marcha das comunidades', [40,22,20], [48,28,24], [56,34,28]],
  ['Pressão no sindicato', [34,30,18], [42,36,22], [50,42,26]],
  ['O corredor da capital', [44,24,22], [52,30,27], [60,36,32]],
  ['Vigília dos coletivos', [42,28,24], [50,34,29], [58,40,34]],
  ['A última plenária', [46,28,26], [54,36,30], [62,44,36]],
  ['Às portas do cercadão', [48,30,28], [56,38,34], [64,46,40]],
  ['Último ato em Brasília', [40,26,20], [48,34,26], [42,28,22], 'bolsonaro'],
];

export const PHASES = plans.map(([name, first, second, third, boss], index) => ({
  name, reinforcements: [first, second, third].map(([regular, heavy, ranged], wave) => {
    const special = index >= 10;
    const opening = wave === 0 ? (index >= 20 ? .55 : index >= 10 ? .75 : 1) : 1;
    return [Math.ceil(regular * opening), Math.ceil(heavy * (special ? .5 : 1) * opening), Math.ceil(ranged * (special ? .7 : 1) * opening)];
  }), ...(boss ? { boss } : {}),
  healthScale: 1 + index * .035,
  damageScale: 1 + index * .025,
  spawnInterval: Math.max(.2, .48 - index * .009),
}));
