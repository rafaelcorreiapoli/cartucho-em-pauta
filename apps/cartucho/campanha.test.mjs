import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHASES, advance, build, startPhase, step } from './public/jogar/campanha/defesa.mjs';

test('construction uses an empty plot and spends supplies once', () => {
  const phase = startPhase();
  assert.equal(build(phase, 0, 'vigia'), false);
  assert.equal(build(phase, 1, 'garagem'), false);
  assert.equal(build(phase, -1, 'quartel'), false);
  assert.equal(build(phase, 1, 'vigia'), true);
  assert.equal(build(phase, 1, 'vigia'), false);
  assert.equal(phase.supplies, 0);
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
  assert.equal(advance(phase, 'treino'), phase);
});

test('all waves must be repelled and upgrades carry over between phases', () => {
  let phase = startPhase();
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
      phase = advance(phase, 'treino');
      assert.equal(phase.upgrades.length, index + 1);
      assert.equal(phase.plots.filter(Boolean).length, 1);
    }
  }
  assert.equal(phase.status, 'victory');
  assert.equal(advance(phase, 'muralha'), phase);
});
