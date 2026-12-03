import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHASES, advance, build, buyUpgrade, missingPrerequisites, startPhase, step, upgradeBuilding } from './public/jogar/campanha/defesa.mjs';

test('construction uses an empty plot and spends gold once', () => {
  const phase = startPhase();
  assert.equal(build(phase, 0, 'vigia'), false);
  assert.equal(build(phase, 1, 'garagem'), false);
  assert.equal(build(phase, -1, 'quartel'), false);
  assert.equal(build(phase, 1, 'vigia'), true);
  assert.equal(build(phase, 1, 'vigia'), false);
  assert.equal(phase.gold, 0);
  phase.status = 'battle';
  step(phase, 0.05);
  assert.deepEqual(phase.allies.map(unit => unit.kind), ['quartel', 'vigia']);
});

test('a breach ends the phase without granting an upgrade', () => {
  const phase = startPhase();
  phase.status = 'battle';
  for (let tick = 0; tick < 2000 && phase.status === 'battle'; tick++) step(phase, 0.05);
  assert.equal(phase.status, 'defeat');
  assert.equal(phase.hp, 0);
  assert.equal(buyUpgrade(phase, 'treino'), false);
  assert.equal(advance(phase).phase, phase.phase);
});

test('all waves must be repelled and upgrades carry over between phases', () => {
  let phase = startPhase();
  const plan = [['treino', 'logistica'], ['reserva'], ['convocacao'], ['vanguarda'], ['elite']];
  for (let index = 0; index < PHASES.length; index++) {
    assert.equal(phase.phase, index);
    phase.status = 'battle';
    assert.equal(build(phase, 1, 'vigia'), true);
    for (let tick = 0; tick < 6000 && phase.status === 'battle'; tick++) {
      const slot = phase.plots.indexOf(null);
      if (slot !== -1) build(phase, slot, slot % 3 === 0 ? 'garagem' : 'quartel');
      step(phase, 0.05);
    }
    assert.equal(phase.wave, PHASES[index].waves.length - 1);
    assert.equal(phase.queue.length, 0);
    assert.equal(phase.enemies.length, 0);
    assert.ok(phase.hp > 0);
    if (index < PHASES.length - 1) {
      assert.equal(phase.status, 'intermission');
      for (const upgrade of plan[index]) {
        assert.equal(buyUpgrade(phase, upgrade), true);
        assert.equal(buyUpgrade(phase, upgrade), false);
      }
      const remaining = phase.souls;
      phase = advance(phase);
      assert.equal(phase.souls, remaining);
      assert.equal(phase.upgrades.length, index + 2);
      assert.equal(phase.plots.filter(Boolean).length, 1);
    }
  }
  assert.equal(phase.status, 'victory');
  assert.equal(advance(phase), phase);
});

test('only enemy defeats earn gold and the death event reports the credited amount', () => {
  const phase = startPhase();
  phase.status = 'battle';
  assert.equal(build(phase, 1, 'vigia'), true);
  const deaths = [];
  for (let tick = 0; tick < 2400 && phase.status === 'battle'; tick++) {
    step(phase, 0.05, event => {
      if (event.type === 'death') deaths.push(event);
    });
  }
  assert.ok(deaths.some(death => death.enemy));
  assert.ok(deaths.some(death => !death.enemy));
  assert.ok(deaths.every(death => death.enemy ? death.gold > 0 : death.gold === 0));
  assert.equal(new Set(deaths.map(death => death.target.id)).size, deaths.length);
  assert.equal(phase.gold, deaths.reduce((sum, death) => sum + death.gold, 0));
});

test('the skill tree requires the previous node, enough souls, and a break in battle', () => {
  const phase = startPhase(0, [], 10);
  assert.equal(buyUpgrade(phase, 'cidadela'), false);
  assert.equal(buyUpgrade(phase, 'muralha'), true);
  assert.equal(phase.souls, 8);
  assert.equal(phase.hp, 200);
  phase.status = 'battle';
  assert.equal(buyUpgrade(phase, 'bastiao'), false);
  phase.status = 'defeat';
  assert.equal(buyUpgrade(phase, 'bastiao'), true);
  assert.equal(buyUpgrade(phase, 'cidadela'), true);
  assert.equal(buyUpgrade(phase, 'cidadela'), false);
  assert.equal(phase.souls, 0);
  assert.equal(advance(phase).hp, 440);
});

test('upgrading a building spends gold and increases its next batch up to level three', () => {
  const phase = startPhase();
  assert.equal(upgradeBuilding(phase, 0), false);
  phase.status = 'battle';
  assert.equal(upgradeBuilding(phase, 1), false);
  assert.equal(upgradeBuilding(phase, 0), true);
  assert.equal(phase.gold, 41);
  assert.equal(upgradeBuilding(phase, 0), false);
  step(phase, 0.05);
  assert.equal(phase.allies.length, 2);
  phase.gold = 60;
  assert.equal(upgradeBuilding(phase, 0), true);
  assert.equal(upgradeBuilding(phase, 0), false);
  assert.equal(phase.plots[0].level, 3);
  for (let tick = 0; tick < 70; tick++) step(phase, 0.05);
  assert.equal(phase.allies.length, 5);
});

test('a branch can unlock two paths and convergences require every incoming path', () => {
  const phase = startPhase(0, [], 40);
  assert.deepEqual(missingPrerequisites(phase, 'perimetro'), ['cidadela', 'abrigo']);
  assert.equal(buyUpgrade(phase, 'perimetro'), false);
  assert.equal(buyUpgrade(phase, 'muralha'), true);
  assert.deepEqual(missingPrerequisites(phase, 'bastiao'), []);
  assert.deepEqual(missingPrerequisites(phase, 'abrigo'), []);
  assert.equal(buyUpgrade(phase, 'bastiao'), true);
  assert.equal(buyUpgrade(phase, 'cidadela'), true);
  assert.deepEqual(missingPrerequisites(phase, 'perimetro'), ['abrigo']);
  assert.equal(buyUpgrade(phase, 'perimetro'), false);
  assert.equal(buyUpgrade(phase, 'abrigo'), true);
  assert.equal(buyUpgrade(phase, 'perimetro'), true);
});
