import { startPhase, PHASES, UPGRADES, BUILDINGS, productionInterval } from './defesa.mjs';

const fields = ['hp','maxHp','gold','elapsed','wave','clearedWaves','nextWave','spawnTimer','nextId','nextShot'];
const validUnit = unit => Number.isInteger(unit?.id) && ['hp','maxHp','x','y','damage','range','speed','cooldown','swing'].every(key => Number.isFinite(unit[key]));

function packUnit(unit) {
  const { pendingAttack, ...data } = unit;
  return { ...data, ...(pendingAttack ? { pendingAttack: {
    remaining: pendingAttack.remaining, healing: pendingAttack.healing ?? false, targetId: pendingAttack.target?.id ?? null,
  } } : {}) };
}

export function campaignRecord(state) {
  const { phase, upgrades, souls, faction, collisions, status } = state;
  const record = { version: 3, phase, upgrades: [...upgrades], souls, faction, collisions, status };
  if (status === 'battle') {
    record.battle = {
      ...Object.fromEntries(fields.map(key => [key, state[key]])),
      productionElapsed: state.productionElapsed,
      plots: state.plots.map(plot => plot ? { ...plot } : null), queue: [...state.queue],
      allies: state.allies.map(packUnit), enemies: state.enemies.map(packUnit),
      projectiles: state.projectiles.map(({ fighter, target, ...shot }) => ({ ...shot,
        fighter: packUnit(fighter), target: packUnit(target),
      })),
    };
  }
  return record;
}

export function restoreCampaign(saved) {
  if (!Number.isInteger(saved?.phase) || !PHASES[saved.phase] ||
      !Number.isSafeInteger(saved.souls) || saved.souls < 0 || !Array.isArray(saved.upgrades) ||
      !saved.upgrades.every(key => Object.hasOwn(UPGRADES, key))) return null;
  const state = startPhase(saved.phase, [...new Set(saved.upgrades)], saved.souls, saved.faction, saved.collisions !== false);
  const battle = [2, 3].includes(saved.version) && saved.battle;
  if (saved.status === 'battle' && battle) {
    const units = [...(battle.allies ?? []), ...(battle.enemies ?? [])];
    const valid = fields.every(key => Number.isFinite(battle[key])) && battle.wave >= -1 && battle.wave < PHASES[state.phase].waves.length &&
      Array.isArray(battle.plots) && battle.plots.length === 15 && battle.plots.every(plot => !plot ||
        Object.hasOwn(BUILDINGS, plot.kind) && Number.isInteger(plot.level) && plot.level >= 1 && plot.level <= 3) &&
      Array.isArray(battle.queue) && battle.queue.length <= 500 && battle.queue.every(kind => typeof kind === 'string') &&
      Array.isArray(battle.allies) && battle.allies.length <= 100 && Array.isArray(battle.enemies) && battle.enemies.length <= 500 &&
      units.every(validUnit) && new Set(units.map(unit => unit.id)).size === units.length &&
      Array.isArray(battle.projectiles) && battle.projectiles.length <= 500 && battle.projectiles.every(shot =>
        Number.isFinite(shot.remaining) && Number.isFinite(shot.damage) && validUnit(shot.fighter) && validUnit(shot.target));
    if (valid) {
      Object.assign(state, Object.fromEntries(fields.map(key => [key, battle[key]])));
      const elapsed = saved.version === 3 ? battle.productionElapsed : battle.elapsed;
      state.productionElapsed = Number.isFinite(elapsed) && elapsed >= 0 ? elapsed % productionInterval(state) : 0;
      state.plots = battle.plots.map(plot => plot ? { kind: plot.kind, level: plot.level } : null);
      state.queue = [...battle.queue];
      state.allies = battle.allies.map(unit => ({ ...unit }));
      state.enemies = battle.enemies.map(unit => ({ ...unit }));
      const byId = new Map([...state.allies, ...state.enemies].map(unit => [unit.id, unit]));
      for (const unit of byId.values()) {
        if (!unit.pendingAttack) continue;
        const { targetId, ...attack } = unit.pendingAttack;
        if (!Number.isFinite(attack.remaining) || targetId !== null && !byId.has(targetId)) delete unit.pendingAttack;
        else unit.pendingAttack = { ...attack, target: targetId === null ? undefined : byId.get(targetId) };
      }
      state.projectiles = battle.projectiles.map(({ fighter, target, ...shot }) => ({ ...shot,
        fighter: byId.get(fighter.id) ?? { ...fighter, pendingAttack: undefined },
        target: byId.get(target.id) ?? { ...target, pendingAttack: undefined },
      }));
      state.status = 'battle';
      return state;
    }
  }
  if (['intermission','victory','defeat'].includes(saved.status)) {
    // Six-stage saves used to call stage six a victory; it is now a checkpoint.
    state.status = saved.status === 'victory' && state.phase < PHASES.length - 1 ? 'intermission' : saved.status;
    if (state.status !== 'defeat') {
      state.clearedWaves = PHASES[state.phase].waves.length;
      state.wave = state.clearedWaves - 1;
    }
  }
  return state;
}
