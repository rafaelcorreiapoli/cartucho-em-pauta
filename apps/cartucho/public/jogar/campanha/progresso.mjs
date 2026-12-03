import { startPhase, PHASES, UPGRADES, BUILDINGS, productionInterval, assaultQueue, ENEMY_ELITES, talentLevel, talentMaxLevel } from './defesa.mjs';

const fields = ['hp','maxHp','gold','elapsed','nextWave','spawnTimer','nextId','nextShot'];
const validUnit = unit => Number.isInteger(unit?.id) && ['hp','maxHp','x','y','damage','range','speed','cooldown','swing'].every(key => Number.isFinite(unit[key]));

function packUnit(unit) {
  const { pendingAttack, ...data } = unit;
  return { ...data, ...(pendingAttack ? { pendingAttack: {
    remaining: pendingAttack.remaining, healing: pendingAttack.healing ?? false, targetId: pendingAttack.target?.id ?? null,
  } } : {}) };
}

export function campaignRecord(state) {
  const { phase, upgrades, souls, faction, collisions, status } = state;
  const record = { version: 6, phase, upgrades: [...upgrades], souls, faction, collisions, status, defeatedEnemies: state.defeatedEnemies };
  if (state.soulRewardShown) record.soulRewardShown = true;
  if (status === 'ready' && phase === 0 && state.canChooseFaction) record.canChooseFaction = true;
  if (status === 'battle') {
    record.battle = {
      ...Object.fromEntries(fields.map(key => [key, state[key]])),
      assaultStarted: state.assaultStarted,
      assaultSize: state.assaultSize ?? 0,
      productionElapsed: state.productionElapsed,
      plots: state.plots.map(plot => plot ? { ...plot } : null), queue: [...state.queue],
      allies: state.allies.map(packUnit), enemies: state.enemies.map(packUnit),
      projectiles: state.projectiles.map(({ fighter, target, ...shot }) => ({ ...shot,
        fighter: packUnit(fighter), target: target ? packUnit(target) : null,
      })),
    };
  }
  return record;
}

export function restoreCampaign(saved) {
  if (!Number.isInteger(saved?.phase) || !PHASES[saved.phase] ||
      !Number.isSafeInteger(saved.souls) || saved.souls < 0 || !Array.isArray(saved.upgrades) ||
      !saved.upgrades.every(key => Object.hasOwn(UPGRADES, key))) return null;
  const upgrades = [];
  for (const key of saved.upgrades) {
    const limit = saved.version >= 6 ? talentMaxLevel(key) : 1;
    if (talentLevel(upgrades, key) < limit) upgrades.push(key);
  }
  const state = startPhase(saved.phase, upgrades, saved.souls, saved.faction, saved.collisions !== false);
  state.canChooseFaction = saved.status === 'ready' && saved.phase === 0 && saved.canChooseFaction === true;
  state.defeatedEnemies = Number.isSafeInteger(saved.defeatedEnemies) && saved.defeatedEnemies >= 0 ? saved.defeatedEnemies : 0;
  state.soulRewardShown = saved.soulRewardShown === true;
  const battle = [2, 3, 4, 5, 6].includes(saved.version) && saved.battle;
  if (saved.status === 'battle' && battle) {
    const units = [...(battle.allies ?? []), ...(battle.enemies ?? [])];
    const valid = fields.every(key => Number.isFinite(battle[key])) &&
      Array.isArray(battle.plots) && battle.plots.length === 15 && battle.plots.every(plot => !plot ||
        Object.hasOwn(BUILDINGS, plot.kind) && Number.isInteger(plot.level) && plot.level >= 1 && plot.level <= 3) &&
      Array.isArray(battle.queue) && battle.queue.length <= 500 && battle.queue.every(kind => typeof kind === 'string') &&
      Array.isArray(battle.allies) && battle.allies.length <= 100 && Array.isArray(battle.enemies) && battle.enemies.length <= 500 &&
      units.every(validUnit) && new Set(units.map(unit => unit.id)).size === units.length &&
      Array.isArray(battle.projectiles) && battle.projectiles.length <= 500 && battle.projectiles.every(shot =>
        Number.isFinite(shot.remaining) && Number.isFinite(shot.damage) && validUnit(shot.fighter) &&
        (validUnit(shot.target) || shot.target === null && shot.direction === -1 && shot.fighter.projectile === 'tire'));
    if (valid) {
      Object.assign(state, Object.fromEntries(fields.map(key => [key, battle[key]])));
      const elapsed = saved.version >= 3 ? battle.productionElapsed : battle.elapsed;
      state.productionElapsed = Number.isFinite(elapsed) && elapsed >= 0 ? elapsed % productionInterval(state) : 0;
      state.plots = battle.plots.map(plot => plot ? { kind: plot.kind, level: plot.level } : null);
      state.queue = [...battle.queue];
      if (saved.version >= 4) {
        state.assaultStarted = battle.assaultStarted === true;
        state.assaultSize = Number.isFinite(battle.assaultSize) ? battle.assaultSize : 0;
      } else if (Number.isInteger(battle.wave) && battle.wave >= 0) {
        state.assaultStarted = true;
        if (battle.wave < PHASES[state.phase].reinforcements.length - 1) {
          state.queue.push(...assaultQueue(state.phase, battle.wave + 1));
        }
        state.assaultSize = assaultQueue(state.phase).length;
      }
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
        target: target ? byId.get(target.id) ?? { ...target, pendingAttack: undefined } : undefined,
      }));
      if (saved.version < 5) {
        const { damage, range, speed } = ENEMY_ELITES.relator;
        for (const enemy of state.enemies) {
          if (enemy.kind === 'relator') {
            Object.assign(enemy, { damage: Math.round(damage * PHASES[state.phase].damageScale),
              range, speed, swing: 0, attackInterval: undefined, radius: undefined,
              magicBlast: undefined, pendingAttack: undefined });
          }
        }
        const trucks = state.enemies.filter(unit => unit.kind === 'guardiao');
        if (state.faction === 'direita') trucks.push(...state.allies.filter(unit => unit.kind === 'escudo'));
        for (const truck of trucks) {
          const { range, projectile } = ENEMY_ELITES.guardiao;
          Object.assign(truck, { range, projectile });
        }
        state.projectiles = state.projectiles.filter(shot => shot.fighter.kind !== 'relator');
      }
      state.status = 'battle';
      return state;
    }
  }
  if (['intermission','victory','defeat'].includes(saved.status)) {
    // Six-stage saves used to call stage six a victory; it is now a checkpoint.
    state.status = saved.status === 'victory' && state.phase < PHASES.length - 1 ? 'intermission' : saved.status;

  }
  return state;
}
