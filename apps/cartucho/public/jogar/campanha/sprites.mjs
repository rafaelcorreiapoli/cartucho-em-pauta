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
      Math.floor((0.28 - unit.swing) / 0.28 * sprite.actionFrames));
  }
  if (deathAge !== undefined) {
    row = red ? 1 : 3;
    column = sprite.actionFrames + Math.min(sprite.actionFrames - 1,
      Math.floor(deathAge / 0.45 * sprite.actionFrames));
  }
  return { column, row };
}
