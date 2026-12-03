import { ENEMY_ELITES } from './fases.mjs';
import { ATTACK_DURATION } from './defesa.mjs';

const sheet = (id, size, launch) => ({
  file: 'unidades/' + id + '.webp', columns: 4, rows: 4,
  walkFrames: 8, actionFrames: 4, deathFrames: 4, size, launch,
});

export const UNIT_SPRITES = {
  quartel: sheet('estudante', 39, [.28, .44]),
  escudo: sheet('sindicalista', 40, [.32, .43]),
  movimento: sheet('brigadista', 40, [.35, .35]),
  vigia: sheet('arqueiro', 39, [.34, .46]),
  rede: sheet('black-bloc', 37, [.32, .48]),
  garagem: sheet('pastor', 38, [.32, .46]),
  gabinete: sheet('professor', 40, [.34, .45]),
};

export const BOSS_SPRITES = {
  'mamae-falei': { ...sheet('mamae-falei', 200, [.3,.45]), file: 'chefes/mamae-falei.webp' },
  marcal: { ...sheet('marcal', 200, [.32,.4]), file: 'chefes/marcal.webp' },
  bolsonaro: { ...sheet('bolsonaro', 200, [.32,.45]), file: 'chefes/bolsonaro.webp' },
};

// Preserve the opponent's existing green/yellow cartoon art instead of reverting
// to the older detailed character atlases.
export const RIGHT_SPRITES = {
  melee: { file: 'tropa-corpo-a-corpo-teste.webp', columns: 8, rows: 4, walkFrames: 8, actionFrames: 4, deathFrames: 4, size: 39, factionRows: true },
  ranged: { file: 'tropa-distancia.webp', columns: 4, rows: 4, walkFrames: 4, actionFrames: 2, deathFrames: 2, size: 38, factionRows: true },
  magic: { file: 'tropa-magia.webp', columns: 4, rows: 4, walkFrames: 4, actionFrames: 2, deathFrames: 2, size: 39, factionRows: true },
};

// The atlas files are packed facing right, like the original troop sheets.
export const ELITE_SPRITES = {
  guardiao: sheet('caminhoneiro', 43, [.37, .53]),
  motociateiro: sheet('motociateiro', 39, [.35, .39]),
  fiscal: sheet('fiscal', 39, [.37, .53]),
  profeta: sheet('profeta', 39, [.34, .51]),
  relator: sheet('faria-limer', 40, [.32, .39]),
};

const RIGHT_ELITES = Object.fromEntries(Object.entries(ENEMY_ELITES).map(([kind, elite]) =>
  [elite.equivalent, ELITE_SPRITES[kind]]));

export function unitSprite(kind, left) {
  if (BOSS_SPRITES[kind]) return BOSS_SPRITES[kind];
  if (left) return UNIT_SPRITES[spriteKind(kind)] ?? UNIT_SPRITES.quartel;
  const elite = ELITE_SPRITES[kind] ?? RIGHT_ELITES[kind];
  if (elite) return elite;
  kind = spriteKind(kind);
  if (['vigia', 'rede', 'shooter'].includes(kind)) return RIGHT_SPRITES.ranged;
  if (['garagem', 'gabinete'].includes(kind)) return RIGHT_SPRITES.magic;
  return RIGHT_SPRITES.melee;
}

export function spriteKind(kind) {
  return ENEMY_ELITES[kind]?.equivalent ?? ({ raider: 'quartel', heavy: 'escudo', shooter: 'vigia' })[kind] ?? kind;
}

export function spriteCell(sprite, unit, elapsed, deathAge) {
  const duration = unit.attackDuration ?? ATTACK_DURATION;
  if (sprite.factionRows) {
    let column = unit.moving === false ? 0 : Math.floor(elapsed * sprite.walkFrames / .64 + unit.id) % sprite.walkFrames;
    let row = 2;
    if (unit.swing > 0) {
      row = 3;
      column = Math.min(sprite.actionFrames - 1, Math.floor((duration - unit.swing + 1e-8) / duration * sprite.actionFrames));
    }
    if (deathAge !== undefined) {
      row = 3;
      column = sprite.actionFrames + Math.min(sprite.deathFrames - 1, Math.floor(deathAge / .6 * sprite.deathFrames));
    }
    return { column, row };
  }
  let index = unit.moving === false ? 0 : Math.floor(elapsed * sprite.walkFrames / .64 + unit.id) % sprite.walkFrames;
  if (unit.swing > 0) {
    index = 8 + Math.min(sprite.actionFrames - 1,
      Math.floor((duration - unit.swing + 1e-8) / duration * sprite.actionFrames));
  }
  if (deathAge !== undefined) index = 12 + Math.min(sprite.deathFrames - 1, Math.floor(deathAge / .6 * sprite.deathFrames));
  return { column: index % sprite.columns, row: Math.floor(index / sprite.columns) };
}

function anchoredSprite(kind, left) {
  const sprite = unitSprite(kind, left);
  return sprite.launch ? sprite : UNIT_SPRITES[spriteKind(kind)];
}

export function attackAnchor(unit, verticalScale = 1, left = true) {
  const sprite = anchoredSprite(unit.kind, left);
  const size = sprite?.size ?? 38;
  const [x, y] = sprite?.launch ?? [.3, .45];
  return {
    x: unit.x + (unit.direction || 1) * size * x,
    y: (unit.y ?? 213 + (unit.id * 61) % 102) - size * y * verticalScale,
  };
}

export function impactAnchor(unit, verticalScale = 1, left = true) {
  if (!unit.kind) return { x: unit.x, y: unit.y - 12 * verticalScale };
  const size = anchoredSprite(unit.kind, left)?.size ?? 38;
  return {
    x: unit.x,
    y: (unit.y ?? 213 + (unit.id * 61) % 102) - size * .45 * verticalScale,
  };
}
