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
        const overlap = minimum - distance;
        const firstShare = Boolean(first.boss) === Boolean(second.boss) ? .5 : first.boss ? 0 : 1;
        const firstShift = overlap * firstShare;
        const secondShift = overlap * (1 - firstShare);
        first.x = Math.max(left, Math.min(right, first.x - nx * firstShift));
        second.x = Math.max(left, Math.min(right, second.x + nx * secondShift));
        first.y = Math.max(160, Math.min(350, first.y - ny * firstShift));
        second.y = Math.max(160, Math.min(350, second.y + ny * secondShift));
        moved = true;
      }
    }
    if (!moved) break;
  }
}
