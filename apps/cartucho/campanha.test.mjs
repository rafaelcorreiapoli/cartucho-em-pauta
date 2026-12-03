import { rewardSize } from './public/jogar/campanha/batalha.mjs';
import { fitTreeCamera } from './public/jogar/campanha/arvore.mjs';
import { UNIT_SPRITES, RIGHT_SPRITES, unitSprite, spriteCell, attackAnchor } from './public/jogar/campanha/sprites.mjs';
import { separateTroops, troopRadius } from './public/jogar/campanha/colisao.mjs';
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
  assert.deepEqual(phase.upgrades, []);
  assert.equal(advance(phase).phase, phase.phase);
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
  assert.equal(phase.hp, 240);
  phase.status = 'battle';
  assert.equal(buyUpgrade(phase, 'bastiao'), false);
  phase.status = 'defeat';
  assert.equal(buyUpgrade(phase, 'bastiao'), true);
  assert.equal(buyUpgrade(phase, 'cidadela'), true);
  assert.equal(buyUpgrade(phase, 'cidadela'), false);
  assert.equal(phase.souls, 0);
  assert.equal(advance(phase).hp, 480);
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
  for (let tick = 0; tick < 86; tick++) step(phase, 0.05);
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

test('the parish recruits pastors and healing lands on the blessing frame', () => {
  const phase = startPhase(0, [], 12);
  phase.gold = 500;
  assert.equal(build(phase, 1, 'garagem'), true);
  assert.equal(buyUpgrade(phase, 'saude'), true);
  phase.status = 'battle';
  phase.nextWave = 100;
  step(phase, .05);
  const pastor = phase.allies.find(unit => unit.kind === 'garagem');
  const wounded = phase.allies.find(unit => unit.kind === 'quartel');
  wounded.hp = 5;
  pastor.cooldown = 0;
  const events = [];
  step(phase, .05, event => events.push(event));
  assert.equal(wounded.hp, 5);
  assert.equal(events.some(event => event.type === 'heal'), false);
  for (let tick = 0; tick < 3; tick++) step(phase, .05, event => events.push(event));
  assert.ok(wounded.hp > 5);
  assert.equal(events.filter(event => event.type === 'heal').length, 1);
  assert.equal(spriteCell(UNIT_SPRITES.garagem, pastor, phase.elapsed).column, 2);
});

test('area attacks reward each defeated enemy once and leave targets outside the radius alive', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.allies = [{ ...UNITS.rede, kind: 'rede', id: 500, x: 100, y: 250, hp: 25, cooldown: 0, swing: 0 }];
  phase.enemies = [200, 210, 250].map((x, index) => ({
    kind: 'raider', id: 600 + index, x, y: 250, hp: 10, maxHp: 10,
    damage: 0, speed: 0, range: 1, cooldown: 100, swing: 0,
  }));
  const events = [];
  for (let tick = 0; tick < 12; tick++) step(phase, 0.05, event => events.push(event));
  assert.equal(phase.gold, 83);
  assert.equal(events.filter(event => event.type === 'death').length, 2);
  assert.equal(phase.enemies.length, 1);
  assert.equal(phase.enemies[0].id, 602);
});

test('a street mobilization troop applies its charge only on the first strike', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.allies = [{ ...UNITS.movimento, kind: 'movimento', id: 500, x: 200, y: 250, cooldown: 0, swing: 0 }];
  const target = { kind: 'heavy', id: 600, x: 210, y: 250, hp: 300, damage: 0, speed: 0, range: 1, cooldown: 100, swing: 0 };
  phase.enemies = [target];
  for (let tick = 0; tick < 3; tick++) step(phase, 0.05);
  assert.equal(target.hp, 300);
  step(phase, 0.05);
  assert.ok(Math.abs(target.hp - 276.2) < .001);
  for (let tick = 0; tick < 34; tick++) step(phase, 0.05);
  assert.ok(Math.abs(target.hp - 259.2) < .001);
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

test('collision separates allied and opposing troops and remains optional across retries', () => {
  const troops = [
    { id: 1, kind: 'quartel', hp: 30, x: 200, y: 250 },
    { id: 2, kind: 'quartel', hp: 30, x: 200, y: 250 },
    { id: 3, kind: 'heavy', hp: 60, x: 205, y: 250 },
  ];
  separateTroops(troops, 86, 944);
  for (let index = 0; index < troops.length; index++) {
    for (const second of troops.slice(index + 1)) {
      const first = troops[index];
      assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= troopRadius(first) + troopRadius(second) - .1);
    }
  }
  const phase = startPhase(0, [], 0, 'esquerda', false);
  phase.status = 'defeat';
  assert.equal(advance(phase).collisions, false);
});

test('talent connections never cross and stay clear of other nodes and their labels', () => {
  const points = Object.values(UPGRADES);
  const edges = Object.entries(UPGRADES).flatMap(([key, node]) =>
    node.requires.map(parent => ({ keys: [parent, key], first: UPGRADES[parent], second: node })));
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    for (const other of edges.slice(index + 1)) {
      if (edge.keys.some(key => other.keys.includes(key))) continue;
      const crosses = cross(edge.first, edge.second, other.first) * cross(edge.first, edge.second, other.second) < 0 &&
        cross(other.first, other.second, edge.first) * cross(other.first, other.second, edge.second) < 0;
      assert.equal(crosses, false, edge.keys.join(' → ') + ' crosses ' + other.keys.join(' → '));
    }
    const dx = edge.second.x - edge.first.x;
    const dy = edge.second.y - edge.first.y;
    for (const point of points) {
      if (point === edge.first || point === edge.second) continue;
      const t = Math.max(0, Math.min(1,
        ((point.x - edge.first.x) * dx + (point.y - edge.first.y) * dy) / (dx * dx + dy * dy)));
      assert.ok(Math.hypot(point.x - edge.first.x - t * dx, point.y - edge.first.y - t * dy) > 150);
    }
  }
});

test('all seven atlases have eight walk, four attack and four death frames', () => {
  assert.equal(Object.keys(UNIT_SPRITES).length, 7);
  for (const sprite of Object.values(UNIT_SPRITES)) {
    const walk = new Set();
    for (let index = 0; index < 8; index++) {
      const cell = spriteCell(sprite, { id: 0, swing: 0 }, index * .08);
      walk.add(cell.row * 4 + cell.column);
    }
    assert.deepEqual([...walk], [0,1,2,3,4,5,6,7]);
    assert.deepEqual(spriteCell(sprite, { id: 0, swing: .28 }, 0), { column: 0, row: 2 });
    assert.deepEqual(spriteCell(sprite, { id: 0, swing: .14 }, 0), { column: 2, row: 2 });
    assert.deepEqual(spriteCell(sprite, { id: 0, swing: 0 }, 0, 1), { column: 3, row: 3 });
    assert.deepEqual(spriteCell(sprite, { id: 0, swing: 0, moving: false }, 100), { column: 0, row: 0 });
  }
});

test('ranged attacks release on the attack frame and hit only after projectile travel', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.plots = [];
  phase.nextWave = 1000;
  const fighter = { ...UNITS.vigia, kind: 'vigia', id: 1, x: 100, y: 250, direction: 1, cooldown: 0, swing: 0 };
  const target = { kind: 'raider', id: 2, x: 200, y: 250, hp: 100, damage: 0, range: 1, speed: 0, cooldown: 100, swing: 0 };
  phase.allies = [fighter];
  phase.enemies = [target];
  const events = [];
  const emit = event => events.push(event);
  for (let tick = 0; tick < 3; tick++) step(phase, 0.05, emit);
  assert.equal(target.hp, 100);
  assert.equal(events.some(event => event.type === 'attack'), false);
  step(phase, 0.05, emit);
  const attack = events.find(event => event.type === 'attack');
  assert.ok(attack.duration > 0);
  assert.equal(target.hp, 100);
  assert.equal(spriteCell(UNIT_SPRITES.vigia, fighter, phase.elapsed).column, 2);
  assert.equal(phase.projectiles.length, 1);
  while (phase.projectiles.length) step(phase, 0.05, emit);
  assert.equal(target.hp, 84);
  assert.equal(events.filter(event => event.type === 'hit').length, 1);
  const forward = attackAnchor(fighter, 0.7);
  fighter.direction = -1;
  const backward = attackAnchor(fighter, 0.7);
  assert.ok(forward.x > fighter.x && backward.x < fighter.x);
  assert.equal(forward.y, backward.y);
});

test('the full tree overview fits every talent including labels at desktop sizes', () => {
  for (const [width, height] of [[1024, 600], [1280, 720], [1440, 900], [2560, 1440]]) {
    const camera = fitTreeCamera(width, height);
    for (const node of Object.values(UPGRADES)) {
      const x = (node.x - camera.x) * camera.zoom + width / 2;
      const y = (node.y - camera.y) * camera.zoom + height / 2;
      assert.ok(x - 150 * camera.zoom >= 49);
      assert.ok(x + 150 * camera.zoom <= width - 49);
      assert.ok(y - 150 * camera.zoom >= 149);
      assert.ok(y + 150 * camera.zoom <= height - 79);
      for (const prerequisite of node.requires) {
        assert.equal(UPGRADES[prerequisite].category, node.category);
      }
    }
  }
});

test('gold feedback grows with the reward and stays within subtle size limits', () => {
  assert.equal(rewardSize(1), 10);
  assert.ok(rewardSize(14) > rewardSize(8));
  assert.ok(rewardSize(100) > rewardSize(14));
  assert.equal(rewardSize(100000), 15);
});

test('professor magic slows nearby enemies without affecting distant enemies', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.plots = [];
  phase.allies = [{ ...UNITS.gabinete, kind: 'gabinete', id: 50, x: 100, y: 250, cooldown: 0, swing: 0 }];
  phase.enemies = [200, 215, 270].map((x, index) => ({ kind: 'raider', id: 60 + index, x, y: 250, hp: 100, speed: 0, damage: 0, cooldown: 100, swing: 0 }));
  for (let tick = 0; tick < 12; tick++) step(phase, .05);
  assert.ok(phase.enemies[0].slowRemaining > 0);
  assert.ok(phase.enemies[1].slowRemaining > 0);
  assert.equal(phase.enemies[2].slowRemaining, 0);
  assert.equal(phase.enemies[2].hp, 100);
});

test('every unit, building and talent has a distinct packaged artwork', async () => {
  const { access } = await import('node:fs/promises');
  assert.equal(Object.keys(BUILDINGS).length, 7);
  assert.equal(new Set(Object.values(BUILDINGS).map(building => building.art)).size, 7);
  for (const kind of Object.keys(BUILDINGS)) {
    assert.ok(UNIT_SPRITES[kind]);
    await access(new URL('./public/jogar/campanha/arte/' + UNIT_SPRITES[kind].file, import.meta.url));
    await access(new URL('./public/jogar/campanha/arte/' + BUILDINGS[kind].art + '.webp', import.meta.url));
  }
  for (const key of Object.keys(UPGRADES)) await access(new URL('./public/jogar/campanha/arte/talentos/' + key + '.webp', import.meta.url));
});

test('two funded strategies can finish the campaign while an idle defense fails', async () => {
  const { simulateCampaign } = await import('./validation/balance.mjs');
  for (const strategy of ['mixed', 'frontline']) {
    const phases = simulateCampaign(strategy);
    assert.equal(phases.length, PHASES.length, strategy);
    assert.equal(phases.at(-1).status, 'victory', strategy);
    for (const phase of phases) {
      assert.ok(phase.hp > 0);
      assert.ok(phase.fallenAllies > 0, 'Victory should still require replacing fallen troops');
      assert.equal(phase.waves.length, 3);
      assert.deepEqual(phase.waves.map(wave => wave.last), [false, false, true]);
    }
  }
  const idle = simulateCampaign('mixed', { idle: true });
  assert.equal(idle.length, 1);
  assert.equal(idle[0].status, 'defeat');
});


test('opposing troops use the existing cartoon atlases with valid animation cells', () => {
  for (const kind of [...Object.keys(UNITS), 'raider', 'heavy', 'shooter']) {
    assert.ok(Object.values(RIGHT_SPRITES).includes(unitSprite(kind, false)));
    assert.ok(Object.values(UNIT_SPRITES).includes(unitSprite(kind, true)));
    for (const age of [undefined, 0, .3, 1]) {
      const sheet = unitSprite(kind, false);
      const cell = spriteCell(sheet, { id: 0, swing: .14 }, .5, age);
      assert.ok(cell.column >= 0 && cell.column < sheet.columns);
      assert.ok(cell.row >= 0 && cell.row < sheet.rows);
    }
  }
});
