export function troopRadius(unit) {
  if (unit.bodyRadius) return unit.bodyRadius;
  return unit.kind === 'garagem' || unit.kind === 'gabinete' || unit.kind === 'heavy' ? 12 : 9;
}

export function separateTroops(units, left, right) {
  const living = units.filter(unit => unit.hp > 0);
  for (let pass = 0; pass < 10; pass++) {
    let moved = false;
    for (let index = 0; index < living.length; index++) {
      const first = living[index];
      for (let otherIndex = index + 1; otherIndex < living.length; otherIndex++) {
        const second = living[otherIndex];
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const distance = Math.hypot(dx, dy);
        const minimum = troopRadius(first) + troopRadius(second);
        if (distance >= minimum - 0.05) continue;
        const nx = distance > 0.001 ? dx / distance : 0;
        const ny = distance > 0.001 ? dy / distance : 1;
        const shift = (minimum - distance) / 2;
        first.x = Math.max(left, Math.min(right, first.x - nx * shift));
        second.x = Math.max(left, Math.min(right, second.x + nx * shift));
        first.y = Math.max(160, Math.min(350, first.y - ny * shift));
        second.y = Math.max(160, Math.min(350, second.y + ny * shift));
        moved = true;
      }
    }
    if (!moved) break;
  }
}
