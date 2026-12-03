import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, PHASES, UNITS, UPGRADES, advance, build, buyUpgrade, missingPrerequisites, startPhase, step, upgradeBuilding } from './public/jogar/campanha/defesa.mjs';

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

test('political factions retain equivalent stats and their selection survives retries', () => {
  const left = startPhase(1, ['treino'], 3, 'esquerda');
  const right = startPhase(1, ['treino'], 3, 'direita');
  assert.deepEqual(left.bonuses, right.bonuses);
  right.status = 'defeat';
  const retry = advance(right);
  assert.equal(retry.faction, 'direita');
  assert.deepEqual(retry.upgrades, ['treino']);
  assert.equal(retry.souls, 3);
});

test('new production buildings require their unlock and recruit the corresponding troop', () => {
  const phase = startPhase(0, [], 12);
  phase.gold = 500;
  assert.equal(build(phase, 1, 'saude'), false);
  assert.equal(buyUpgrade(phase, 'muralha'), true);
  assert.equal(buyUpgrade(phase, 'organizacao'), true);
  assert.equal(buyUpgrade(phase, 'saude'), true);
  assert.equal(build(phase, 1, 'saude'), true);
  phase.status = 'battle';
  step(phase, 0.05);
  const medic = phase.allies.find(unit => unit.kind === 'saude');
  assert.ok(medic.heal > 0);
  const wounded = phase.allies.find(unit => unit.kind === 'quartel');
  wounded.hp = 5;
  medic.cooldown = 0;
  const events = [];
  step(phase, 0.05, event => events.push(event));
  assert.ok(wounded.hp > 5);
  assert.ok(events.some(event => event.type === 'heal'));
});

test('area attacks reward each defeated enemy once and leave targets outside the radius alive', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.allies = [{ ...UNITS.rede, kind: 'rede', id: 500, x: 100, hp: 25, cooldown: 0, swing: 0 }];
  phase.enemies = [200, 210, 250].map((x, index) => ({
    kind: 'raider', id: 600 + index, x, hp: 10, maxHp: 10,
    damage: 0, speed: 0, range: 1, cooldown: 100, swing: 0,
  }));
  const events = [];
  step(phase, 0.05, event => events.push(event));
  assert.equal(phase.gold, 91);
  assert.equal(events.filter(event => event.type === 'death').length, 2);
  assert.equal(phase.enemies.length, 1);
  assert.equal(phase.enemies[0].id, 602);
});

test('a street mobilization troop applies its charge only on the first strike', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.allies = [{ ...UNITS.movimento, kind: 'movimento', id: 500, x: 200, cooldown: 0, swing: 0 }];
  const target = { kind: 'heavy', id: 600, x: 210, hp: 300, damage: 0, speed: 0, range: 1, cooldown: 100, swing: 0 };
  phase.enemies = [target];
  step(phase, 0.05);
  assert.equal(target.hp, 264);
  for (let tick = 0; tick < 24; tick++) step(phase, 0.05);
  assert.equal(target.hp, 249);
});

test('every new talent is reachable and every production building has a valid troop and unlock', () => {
  const phase = startPhase(0, [], 10000);
  let pending = new Set(Object.keys(UPGRADES));
  while (pending.size) {
    let bought = 0;
    for (const key of pending) {
      if (!buyUpgrade(phase, key)) continue;
      pending.delete(key);
      bought++;
    }
    assert.ok(bought > 0, 'The remaining talents contain a broken prerequisite or cycle');
  }
  for (const [kind, building] of Object.entries(BUILDINGS)) {
    assert.ok(UNITS[kind]);
    assert.ok(building.interval > 0 && building.cost > 0);
    if (building.requires) assert.ok(phase.upgrades.includes(building.requires));
  }
});
