import { ATTACK_DURATION } from './defesa.mjs';

export const BASIC_SPRITES = {
  quartel: { file: 'tropa-corpo-a-corpo.webp', columns: 4, walkFrames: 4, actionFrames: 2, size: 34 },
  vigia: { file: 'tropa-distancia.webp', columns: 4, walkFrames: 4, actionFrames: 2, size: 34 },
  garagem: { file: 'tropa-magia.webp', columns: 4, walkFrames: 4, actionFrames: 2, size: 36 },
};
export const EXPANDED_MELEE = {
  file: 'tropa-corpo-a-corpo-teste.webp', columns: 8, walkFrames: 8, actionFrames: 4, size: 34,
};

export function spriteCell(sprite, unit, elapsed, red, deathAge) {
  let column = Math.floor(elapsed * sprite.walkFrames / 0.6 + unit.id) % sprite.walkFrames;
  let row = red ? 0 : 2;
  if (unit.moving === false) column = 0;
  if (unit.swing > 0) {
    row++;
    column = Math.min(sprite.actionFrames - 1,
      Math.floor((ATTACK_DURATION - unit.swing) / ATTACK_DURATION * sprite.actionFrames));
  }
  if (deathAge !== undefined) {
    row = red ? 1 : 3;
    column = sprite.actionFrames + Math.min(sprite.actionFrames - 1,
      Math.floor(deathAge / 0.45 * sprite.actionFrames));
  }
  return { column, row };
}

export function attackAnchor(unit, verticalScale = 1) {
  const kind = unit.kind === 'raider' ? 'quartel' : unit.kind;
  const size = BASIC_SPRITES[kind]?.size ?? 38;
  const y = unit.y ?? 213 + (unit.id * 61) % 102;
  return {
    x: unit.x + (unit.direction || 1) * size * (kind === 'vigia' ? 0.35 : 0.28),
    y: y - size * (kind === 'garagem' ? 0.44 : 0.43) * verticalScale,
  };
}

export function impactAnchor(unit, verticalScale = 1) {
  const size = BASIC_SPRITES[unit.kind]?.size ?? 34;
  return {
    x: unit.x,
    y: (unit.y ?? 213 + (unit.id * 61) % 102) - size * 0.45 * verticalScale,
  };
}
