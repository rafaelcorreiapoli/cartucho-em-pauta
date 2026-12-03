import { rewardSize } from './public/jogar/campanha/batalha.mjs';
import { branchLevels, talentIcon } from './public/jogar/campanha/arvore.mjs';
import { UNIT_SPRITES, RIGHT_SPRITES, BOSS_SPRITES, ELITE_SPRITES, unitSprite, spriteCell, attackAnchor } from './public/jogar/campanha/sprites.mjs';
import { separateTroops, troopRadius } from './public/jogar/campanha/colisao.mjs';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { test } from 'node:test';
import { BUILDINGS, assaultQueue, ENEMY_ELITES, placementBonuses, placementPreview, productionInterval, constructionCost, PHASES, BOSSES, UNITS, UPGRADES, advance, build, buildingUnlocked, buyUpgrade, missingPrerequisites, startPhase, step, upgradeBuilding } from './public/jogar/campanha/defesa.mjs';

test('ADMIN allows purchases with insufficient souls and preserves upgrade rules', () => {
  const state = startPhase(0, [], 1);
  assert.equal(buyUpgrade(state, 'treino'), false);
  assert.equal(buyUpgrade(state, 'prontidao', true), false);
  assert.equal(buyUpgrade(state, 'treino', true), true);
  assert.equal(state.souls, 1);
  assert.equal(buyUpgrade(state, 'prontidao', true), true);
  assert.equal(buyUpgrade(state, 'prontidao', true), false);
  state.status = 'battle';
  assert.equal(buyUpgrade(state, 'muralha', true), false);
  state.status = 'intermission';
  state.souls = 50;
  assert.equal(buyUpgrade(state, 'muralha', true), true);
  assert.equal(state.souls, 35);
});

test('basic branch talents improve the intended recruits and stack with general talents', () => {
  const phase = startPhase(0, ['treino', 'prontidao', 'marcha', 'passoFirme', 'miraTreinada',
    'abrigoDosArqueiros', 'tiroRapido', 'poderArcano', 'conjuracaoAgil', 'equipeResistente',
    'atendimentoRapido'], 0, 'esquerda', false);
  const kinds = ['quartel', 'vigia', 'gabinete', 'garagem', 'escudo'];
  for (const [slot, kind] of kinds.entries()) phase.plots[slot] = { kind, level: 1 };
  phase.status = 'battle';
  phase.productionElapsed = productionInterval(phase) - .01;
  step(phase, .02);

  const [infantry, archer, mage, healer, shield] = phase.allies;
  const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' vs ' + expected);
  closeTo(infantry.speed, UNITS.quartel.speed * 1.10 * 1.15);
  closeTo(archer.damage, UNITS.vigia.damage * 1.20 * 1.15);
  closeTo(archer.maxHp, UNITS.vigia.hp * 1.20);
  closeTo(archer.attackInterval, UNITS.vigia.attackInterval / (1.10 * 1.12));
  closeTo(mage.damage, UNITS.gabinete.damage * 1.20 * 1.20);
  closeTo(mage.attackInterval, UNITS.gabinete.attackInterval / (1.10 * 1.12));
  closeTo(healer.maxHp, UNITS.garagem.hp * 1.20);
  closeTo(healer.attackInterval, UNITS.garagem.attackInterval / (1.10 * 1.15));
  closeTo(shield.speed, UNITS.escudo.speed * 1.10);
  closeTo(shield.attackInterval, UNITS.escudo.attackInterval / 1.10);
});

test('placement bonuses require talents and affect both previews and production', () => {
  const talents = ['diretoriosVizinhos', 'arqueirosProtegidos', 'sindicatosAlinhados', 'humanasDiversas'];
  const phase = startPhase(0, talents, 0, 'esquerda', false);
  for (const [slot, kind] of [[0, 'quartel'], [2, 'vigia'], [3, 'quartel'], [4, 'vigia'],
    [5, 'escudo'], [7, 'gabinete'], [8, 'escudo'], [9, 'quartel']]) {
    phase.plots[slot] = { kind, level: 1 };
  }
  assert.deepEqual(placementBonuses(phase.plots, []), Array(15).fill(0));
  assert.deepEqual(placementBonuses(phase.plots, talents), [1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(placementPreview(phase, 12, 'quartel'), {
    total: 2, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
  });
  assert.equal(placementPreview(phase, 6, 'quartel').total, 2);
  phase.status = 'battle';
  phase.productionElapsed = productionInterval(phase) - .01;
  step(phase, .02);
  assert.equal(phase.allies.length, 14);
});

test('buildings join the next global cycle and spawn in their grid formation', () => {
  const phase = startPhase(0, ['auditorio', 'logistica'], 0, 'esquerda', false);
  assert.equal(productionInterval(startPhase()), 10);
  assert.equal(productionInterval(phase), 9);
  assert.ok(phase.plots.every(plot => plot === null));
  assert.equal(build(phase, 0, 'quartel'), true);
  assert.equal(build(phase, 0, 'quartel'), false);
  assert.equal(build(phase, -1, 'quartel'), false);
  phase.status = 'battle';
  for (let tick = 0; tick < 179; tick++) step(phase, .05);
  assert.equal(phase.allies.length, 0);
  assert.equal(build(phase, 5, 'vigia'), true);
  assert.equal(build(phase, 5, 'vigia'), false);
  assert.equal(phase.gold, 0);
  step(phase, .05);
  assert.deepEqual(phase.allies.map(unit => unit.kind), ['quartel', 'vigia']);
  const [rear, front] = phase.allies;
  assert.ok(rear.x + 50 < front.x);
  assert.equal(front.y - rear.y, 29);
});

test('the free first building can be used once per phase and survives a battle reload', async () => {
  const { campaignRecord, restoreCampaign } = await import('./public/jogar/campanha/progresso.mjs');
  const state = startPhase(0, [], 10);
  assert.equal(buyUpgrade(state, 'primeiroLote'), true);
  state.status = 'battle';
  state.gold = 0;
  assert.equal(build(state, -1, 'quartel'), false);
  assert.equal(build(state, 1, 'vigia'), false);
  assert.equal(constructionCost(state, 'quartel'), 0);
  assert.equal(build(state, 0, 'quartel'), true);
  assert.equal(state.gold, 0);
  const restored = restoreCampaign(campaignRecord(state));
  assert.equal(constructionCost(restored, 'quartel'), BUILDINGS.quartel.cost);
  assert.equal(build(restored, 1, 'quartel'), false);
  restored.status = 'intermission';
  assert.equal(constructionCost(advance(restored), 'quartel'), 0);
});

test('head start advances only the first production cycle and is preserved on reload', async () => {
  const { campaignRecord, restoreCampaign } = await import('./public/jogar/campanha/progresso.mjs');
  const state = startPhase(0, [], 12);
  assert.equal(buyUpgrade(state, 'partidaRapida'), true);
  assert.equal(state.productionElapsed, 3);
  assert.equal(productionInterval(state), 10);
  assert.equal(build(state, 0, 'quartel'), true);
  state.status = 'battle';
  for (let tick = 0; tick < 100; tick++) step(state, .05);
  const restored = restoreCampaign(campaignRecord(state));
  assert.equal(restored.allies.length, 0);
  for (let tick = 0; tick < 40; tick++) step(restored, .05);
  assert.equal(restored.allies.length, 1);
  assert.ok(restored.productionElapsed < .05);
  assert.equal(startPhase(1, state.upgrades).productionElapsed, 3);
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
  assert.equal(build(phase, 0, 'quartel'), true);
  assert.equal(build(phase, 1, 'quartel'), true);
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
  assert.equal(phase.gold, 30 + deaths.reduce((sum, death) => sum + death.gold, 0));
});

test('the skill tree requires the previous node, enough souls, and a break in battle', () => {
  const phase = startPhase(0, [], 1065);
  assert.equal(buyUpgrade(phase, 'cidadela'), false);
  assert.equal(buyUpgrade(phase, 'muralha'), true);
  assert.equal(phase.souls, 1050);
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

test('building upgrades increase the next batch without bypassing its cycle', () => {
  const phase = startPhase();
  assert.equal(upgradeBuilding(phase, 0), false);
  phase.status = 'battle';
  assert.equal(upgradeBuilding(phase, 1), false);
  assert.equal(build(phase, 0, 'quartel'), true);
  assert.equal(upgradeBuilding(phase, 0), true);
  assert.equal(phase.gold, 41);
  assert.equal(upgradeBuilding(phase, 0), false);
  step(phase, .05);
  assert.equal(phase.allies.length, 0);
  phase.productionElapsed = productionInterval(phase) - .01;
  step(phase, .05);
  assert.equal(phase.allies.length, 2);
  phase.gold = 60;
  assert.equal(upgradeBuilding(phase, 0), true);
  assert.equal(upgradeBuilding(phase, 0), false);
  assert.equal(phase.plots[0].level, 3);
  phase.productionElapsed = productionInterval(phase) - .01;
  step(phase, .05);
  assert.equal(phase.allies.length, 5);
});

test('a branch can unlock two paths and convergences require every incoming path', () => {
  const phase = startPhase(0, [], 100000);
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

test('defeat returns to phase one with the earned talents, souls and selected faction', () => {
  const left = startPhase(1, ['treino'], 3, 'esquerda');
  const right = startPhase(1, ['treino'], 3, 'direita');
  assert.deepEqual(left.bonuses, right.bonuses);
  right.status = 'defeat';
  const retry = advance(right);
  assert.equal(retry.phase, 0);
  assert.equal(retry.status, 'ready');
  assert.equal(retry.hp, retry.maxHp);
  assert.equal(retry.faction, 'direita');
  assert.deepEqual(retry.upgrades, ['treino']);
  assert.equal(retry.souls, 3);
});

test('the parish recruits pastors and healing lands on the blessing frame', () => {
  const phase = startPhase(0, [], 1000);
  phase.gold = 500;
  assert.equal(build(phase, 0, 'quartel'), true);
  assert.equal(build(phase, 1, 'garagem'), false);
  assert.equal(buyUpgrade(phase, 'volume'), true);
  assert.equal(build(phase, 1, 'garagem'), true);
  assert.equal(buyUpgrade(phase, 'saude'), true);
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.productionElapsed = productionInterval(phase) - .01;
  step(phase, .05);
  const pastor = phase.allies.find(unit => unit.kind === 'garagem');
  const wounded = phase.allies.find(unit => unit.kind === 'quartel');
  wounded.hp = 5;
  wounded.x = 110; wounded.y = 250;
  pastor.x = 100; pastor.y = 250;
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
  assert.equal(phase.gold, 128);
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
  const phase = startPhase(0, [], 100000);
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
    assert.ok(building.cost > 0);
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

test('the vertical tree includes each talent below its prerequisites in the same branch', () => {
  const displayed = new Map();
  for (const category of new Set(Object.values(UPGRADES).map(node => node.category))) {
    for (const [index, keys] of branchLevels(category).entries()) {
      for (const key of keys) {
        assert.equal(UPGRADES[key].category, category);
        assert.equal(displayed.has(key), false);
        displayed.set(key, index);
      }
    }
  }
  assert.equal(displayed.size, Object.keys(UPGRADES).length);
  for (const [key, node] of Object.entries(UPGRADES)) {
    for (const parent of node.requires) {
      assert.equal(UPGRADES[parent].category, node.category);
      assert.ok(displayed.get(parent) < displayed.get(key));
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

test('every unit, building and talent has packaged artwork', async () => {
  assert.equal(Object.keys(BUILDINGS).length, 7);
  assert.equal(new Set(Object.values(BUILDINGS).map(building => building.art)).size, 7);
  for (const kind of Object.keys(BUILDINGS)) {
    assert.ok(UNIT_SPRITES[kind]);
    await access(new URL('./public/jogar/campanha/arte/' + UNIT_SPRITES[kind].file, import.meta.url));
    await access(new URL('./public/jogar/campanha/arte/' + BUILDINGS[kind].art + '.webp', import.meta.url));
  }
  for (const sprite of Object.values(BOSS_SPRITES)) await access(new URL('./public/jogar/campanha/arte/' + sprite.file, import.meta.url));
  for (const key of Object.keys(UPGRADES)) await access(new URL('./public/jogar/campanha/arte/' + talentIcon(key), import.meta.url));
});

test('a funded mixed route can finish thirty stages and idle defense fails', async () => {
  const { simulateCampaign } = await import('./validation/balance.mjs');
  for (const strategy of ['mixed', 'frontline']) {
    const phaseLimit = strategy === 'mixed' ? PHASES.length : 5;
    const phases = simulateCampaign(strategy, {phaseLimit});
    const completed = phases.filter(phase => phase.status !== 'defeat');
    assert.equal(new Set(completed.map(phase => phase.phase)).size, phaseLimit, strategy);
    assert.equal(phases.at(-1).status, strategy === 'mixed' ? 'victory' : 'intermission', strategy);
    for (const phase of completed) {
      assert.ok(phase.hp > 0);
      assert.ok(phase.fallenAllies > 0, 'Victory should still require replacing fallen troops');
    }
  }
  const idle = simulateCampaign('mixed', { idle: true });
  assert.equal(idle.length, 1);
  assert.equal(idle[0].status, 'defeat');
});


test('right-wing troops use their cartoon atlases with valid animation cells', () => {
  for (const kind of [...Object.keys(UNITS), 'raider', 'heavy', 'shooter']) {
    assert.ok([...Object.values(RIGHT_SPRITES), ...Object.values(ELITE_SPRITES)].includes(unitSprite(kind, false)));
    assert.ok(Object.values(UNIT_SPRITES).includes(unitSprite(kind, true)));
    for (const age of [undefined, 0, .3, 1]) {
      const sheet = unitSprite(kind, false);
      const cell = spriteCell(sheet, { id: 0, swing: .14 }, .5, age);
      assert.ok(cell.column >= 0 && cell.column < sheet.columns);
      assert.ok(cell.row >= 0 && cell.row < sheet.rows);
    }
  }
});


test('allies keep advancing right after a horde, including beyond the former rally point', () => {
  const phase = startPhase(0, [], 0, 'esquerda', false);
  phase.status = 'battle';
  phase.nextWave = 100;
  phase.plots = [];
  phase.allies = [600, 700, 900, 950].map((x, id) => ({ ...UNITS.quartel, id, kind: 'quartel', x, y: 250, hp: 36, cooldown: 1, swing: 0, direction: -1 }));
  const original = phase.allies.map(unit => unit.x);
  for (let tick = 0; tick < 20; tick++) step(phase, .05);
  for (const [index, unit] of phase.allies.entries()) {
    assert.ok(unit.x >= original[index]);
    assert.equal(unit.direction, 1);
  }
  assert.ok(phase.allies[1].x > 700);
});

test('campaign has thirty phases and one five-times-size titan at each milestone', () => {
  assert.equal(PHASES.length, 30);
  assert.deepEqual(PHASES.flatMap((phase, index) => phase.boss ? [index + 1] : []), [10,20,30]);
  assert.equal(new Set(PHASES.map(phase => phase.name)).size, 30);
  for (const phase of PHASES) {
    assert.ok(phase.spawnInterval > 0);
    assert.ok(assaultQueue(PHASES.indexOf(phase)).length > 0);
    if (!phase.boss) continue;
    assert.ok(BOSSES[phase.boss]);
    assert.equal(BOSS_SPRITES[phase.boss].size, UNIT_SPRITES.escudo.size * 5);
    assert.equal(BOSS_SPRITES[phase.boss].walkFrames, 8);
  }
});

test('campaign units unlock independently in each branch', () => {
  const branches = [
    [['organizacao', 'escudo', 25], ['rua', 'movimento', 50]],
    [['auditorio', 'vigia', 75], ['rede', 'rede', 110]],
    [['volume', 'garagem', 150], ['gabinete', 'gabinete', 200]],
  ];
  for (const [[first, firstBuilding, firstCost], [second, secondBuilding, secondCost]] of branches) {
    const state = startPhase();
    assert.equal(buildingUnlocked(state, firstBuilding), false);
    assert.equal(buildingUnlocked(state, secondBuilding), false);
    state.souls = secondCost;
    assert.equal(buyUpgrade(state, second), false);
    for (const [talent, building, cost] of [[first, firstBuilding, firstCost], [second, secondBuilding, secondCost]]) {
      state.souls = cost - 1;
      assert.equal(buyUpgrade(state, talent), false);
      state.souls++;
      assert.equal(buyUpgrade(state, talent), true);
      assert.equal(state.souls, 0);
      assert.equal(buildingUnlocked(state, building), true);
    }
  }
});

test('talent levels stack bonuses, scale costs and survive saves and phase changes', async () => {
  const { campaignRecord, restoreCampaign } = await import('./public/jogar/campanha/progresso.mjs');
  const state = startPhase(0, [], 1000);
  assert.equal(buyUpgrade(state, 'miraTreinada'), false);
  assert.equal(buyUpgrade(state, 'auditorio'), true);
  assert.equal(buyUpgrade(state, 'auditorio'), false);
  state.souls = 80;
  assert.equal(buyUpgrade(state, 'miraTreinada'), true);
  assert.equal(state.souls, 0);
  assert.equal(state.bonuses.units.vigia.damage, 1.15);

  const firstPurchase = campaignRecord(state);
  let restored = restoreCampaign(JSON.parse(JSON.stringify(firstPurchase)));
  restored.souls = 159;
  assert.equal(buyUpgrade(restored, 'miraTreinada'), false);
  restored.souls++;
  assert.equal(buyUpgrade(restored, 'miraTreinada'), true);
  assert.equal(restored.souls, 0);

  restored.status = 'intermission';
  const nextPhase = advance(restored);
  nextPhase.souls = 240;
  nextPhase.status = 'battle';
  assert.equal(buyUpgrade(nextPhase, 'miraTreinada'), false);
  nextPhase.status = 'ready';
  assert.equal(buyUpgrade(nextPhase, 'miraTreinada'), true);
  assert.equal(nextPhase.souls, 0);

  restored = restoreCampaign(JSON.parse(JSON.stringify(campaignRecord(nextPhase))));
  assert.ok(Math.abs(restored.bonuses.units.vigia.damage - 1.45) < 1e-9);
  restored.souls = 1000;
  assert.equal(buyUpgrade(restored, 'miraTreinada'), false);
  assert.equal(restored.souls, 1000);

  const legacy = restoreCampaign({
    ...firstPurchase, version: 5, upgrades: [...firstPurchase.upgrades, 'miraTreinada'],
  });
  assert.equal(legacy.bonuses.units.vigia.damage, 1.15);
});

test('each enemy death grants one soul and allied deaths grant none', () => {
  const state = startPhase();
  state.status = 'battle';
  state.plots = [];
  state.nextWave = 100;
  state.allies = [{ ...UNITS.rede, kind: 'rede', id: 1, x: 100, y: 250, maxHp: 27, cooldown: 0, swing: 0 }];
  state.enemies = [200,210].map((x, i) => ({ kind: 'raider', id: i+2, x, y: 250, hp: 1, maxHp: 1, damage: 0, range: 1, speed: 0, cooldown: 100, swing: 0 }));
  for (let i=0;i<12;i++) step(state,.05);
  assert.equal(state.souls, 2);
  const restoredSouls = state.souls;
  state.allies = [{ ...UNITS.quartel, kind:'quartel', id:20, x:200,y:250,hp:1,maxHp:36,cooldown:100,swing:0 }];
  state.enemies = [{ ...BOSSES.marcal, kind:'marcal', id:21, x:250,y:250,cooldown:0,swing:0 }];
  for(let i=0;i<20;i++) step(state,.05);
  assert.equal(state.allies.length,0);
  assert.equal(state.souls,restoredSouls);
});

test('titans appear once near the end of the assault and must die before victory', () => {
  const state = startPhase(29);
  state.status='battle';
  state.plots=[];
  state.nextWave=0;
  step(state,.05);
  assert.equal(state.queue.filter(kind => kind==='bolsonaro').length,1);
  const boss=state.queue.indexOf('bolsonaro');
  assert.ok(boss>=0);
  state.queue=['bolsonaro']; state.spawnTimer=0;
  step(state,.05);
  assert.equal(state.enemies.filter(unit=>unit.boss).length,1);
  assert.equal(state.status,'battle');
  state.queue=[]; state.enemies=[]; state.projectiles=[];
  step(state,.05);
  assert.equal(state.status,'victory');
});

test('saved battles resume with buildings, timers, units and attack references intact', async () => {
  const {campaignRecord,restoreCampaign}=await import('./public/jogar/campanha/progresso.mjs');
  const state=startPhase(3,['treino'],123);
  state.status='battle';
  state.assaultStarted=true; state.nextWave=100;
  assert.equal(build(state, 0, 'quartel'), true);
  state.plots[0].level=3; state.productionElapsed=4.7;
  state.allies=[{...UNITS.quartel,id:1,kind:'quartel',x:200,y:250,maxHp:36,cooldown:.7,swing:.2}];
  state.enemies=[{...UNITS.quartel,id:2,kind:'raider',x:220,y:250,maxHp:36,cooldown:.7,swing:.2}];
  state.allies[0].pendingAttack={target:state.enemies[0],remaining:.1};
  state.enemies[0].pendingAttack={target:state.allies[0],remaining:.1};
  state.projectiles=[{fighter:state.allies[0],target:state.enemies[0],direction:1,damage:10,remaining:.2,shot:1}];
  const resumed=restoreCampaign(JSON.parse(JSON.stringify(campaignRecord(state))));
  assert.equal(resumed.status,'battle');
  assert.equal(resumed.souls,123);
  assert.equal(resumed.plots[0].level,3);
  assert.equal(resumed.productionElapsed,4.7);
  assert.equal(resumed.allies[0].pendingAttack.target,resumed.enemies[0]);
  assert.equal(resumed.enemies[0].pendingAttack.target,resumed.allies[0]);
  assert.equal(resumed.projectiles[0].target,resumed.enemies[0]);
  step(resumed,.05);
  assert.ok(resumed.elapsed>0);
  const fresh=startPhase(0,[],0,resumed.faction);
  assert.deepEqual(fresh.upgrades,[]);
  assert.equal(fresh.souls,0);
  assert.equal(fresh.phase,0);
  assert.equal(restoreCampaign({phase:999,upgrades:[],souls:0}),null);
  assert.equal(restoreCampaign({phase:5,upgrades:['treino'],souls:12,status:'victory'}).status,'intermission');
});


test('a restored victory preserves whether its soul reward was shown', async () => {
  const { campaignRecord, restoreCampaign } = await import('./public/jogar/campanha/progresso.mjs');
  const state = startPhase(1, [], 175);
  state.status = 'intermission';
  state.defeatedEnemies = 75;
  assert.equal(restoreCampaign(campaignRecord(state)).soulRewardShown, false);
  state.soulRewardShown = true;
  const restored = restoreCampaign(campaignRecord(state));
  assert.equal(restored.soulRewardShown, true);
  assert.equal(restored.defeatedEnemies, 75);
  assert.equal(restored.souls, 175);
  assert.equal(advance(restored).soulRewardShown, undefined);
});

test('the first cleared phase affords multiple entry talents and a new upgrade can be bought after each early phase', () => {
  const firstReward = PHASES[0].reinforcements.flat().reduce((sum, amount) => sum + amount, 0);
  const choices = Object.entries(UPGRADES).filter(([, node]) => !node.requires.length && node.cost <= firstReward);
  assert.ok(choices.length >= 3);
  const state = startPhase(0, [], 0);
  const plan = ['treino','vanguarda','muralha','bastiao','organizacao'];
  for (const [index, key] of plan.entries()) {
    state.souls += PHASES[index].reinforcements.flat().reduce((sum, amount) => sum + amount, 0);
    assert.equal(buyUpgrade(state, key), true, 'A new talent should be affordable after phase ' + (index + 1));
  }
  assert.equal(UPGRADES.coalizao.cost, 5000);
});

test('smaller troops yield to titans on either side without displacing the titan', () => {
  for (const titanFirst of [true, false]) {
    const titan = { ...BOSSES.marcal, x: 500, y: 250 };
    const soldier = { kind: 'quartel', hp: 36, x: 480, y: 250 };
    separateTroops(titanFirst ? [titan, soldier] : [soldier, titan], 86, 944);
    assert.deepEqual([titan.x, titan.y], [500, 250]);
    assert.equal(titan.x - soldier.x, troopRadius(titan) + troopRadius(soldier));
  }
});

test('a titan advances toward the base when the only allied troop is behind it', () => {
  const state = startPhase();
  state.status = 'battle';
  state.plots = [];
  const titan = { ...BOSSES.marcal, kind: 'marcal', id: 2, x: 500, y: 250, cooldown: 0, swing: 0 };
  state.enemies = [titan];
  state.allies = [{ ...UNITS.quartel, kind: 'quartel', id: 1, x: 570, y: 250, cooldown: 10, swing: 0 }];
  step(state, .05);
  assert.ok(titan.x < 500);
  assert.equal(titan.direction, -1);
  assert.equal(titan.pendingAttack, undefined);
});

test('the professor projectile reports its impact radius and damages only enemies inside it', () => {
  const phase = startPhase(0, [], 0, 'esquerda', false);
  phase.status = 'battle';
  phase.plots = [];
  const professor = { ...UNITS.gabinete, kind: 'gabinete', id: 1, x: 100, y: 250, maxHp: 38, cooldown: 0, swing: 0 };
  phase.allies = [professor];
  const targets = [250, 250 + professor.radius, 251 + professor.radius].map((y, index) => ({
    kind: 'raider', id: index + 2, x: 200, y, hp: 30, damage: 0, range: 1, speed: 0, cooldown: 100, swing: 0,
  }));
  phase.enemies = targets;
  const events = [];
  for (let tick = 0; tick < 12; tick++) step(phase, .05, event => events.push(event));
  assert.deepEqual(targets.map(target => target.hp), [7, 7, 30]);
  assert.deepEqual(events.filter(event => event.type === 'professor-impact'), [
    { type: 'professor-impact', x: 200, y: 250, radius: professor.radius },
  ]);
});

test('the pastor does not attack enemies when no ally needs healing', () => {
  const phase = startPhase();
  phase.status = 'battle';
  phase.plots = [];
  phase.allies = [{ ...UNITS.garagem, kind: 'garagem', id: 1, x: 100, y: 250, maxHp: 30, cooldown: 0, swing: 0 }];
  const enemy = { kind: 'raider', id: 2, x: 200, y: 250, hp: 30, speed: 0, range: 1, cooldown: 100, swing: 0 };
  phase.enemies = [enemy];
  for (let tick = 0; tick < 40; tick++) step(phase, .05);
  assert.equal(enemy.hp, 30);
  assert.equal(phase.projectiles.length, 0);
});

test('enemy specialists enter at their designated phase and use distinct animated sprites', async () => {
  assert.equal(new Set(Object.values(ELITE_SPRITES).map(sprite => sprite.file)).size, 5);
  for (const [kind, elite] of Object.entries(ENEMY_ELITES)) {
    if (elite.phase > 1) assert.ok(!assaultQueue(elite.phase - 2).includes(kind));
    assert.ok(assaultQueue(elite.phase - 1).includes(kind));
    assert.ok(assaultQueue(29).includes(kind));
    const sprite = ELITE_SPRITES[kind];
    assert.equal(unitSprite(kind, false), sprite);
    assert.equal(unitSprite(elite.equivalent, false), sprite);
    assert.deepEqual([sprite.walkFrames, sprite.actionFrames, sprite.deathFrames], [8, 4, 4]);
    await access(new URL('./public/jogar/campanha/arte/' + sprite.file, import.meta.url));
  }
});

test('the basic Faria Limer hits only in melee and the trucker throws a traveling tire', () => {
  const state = startPhase();
  state.status = 'battle';
  state.assaultStarted = true;
  assert.ok(assaultQueue(0).includes('relator'));
  const enemy = (kind, x, id) => ({
    ...ENEMY_ELITES[kind], kind, x, id, y: 250,
    maxHp: ENEMY_ELITES[kind].hp, cooldown: 0, swing: 0,
  });
  const fariaLimer = enemy('relator', 225, 2);
  const trucker = enemy('guardiao', 273, 3);
  const ally = { ...UNITS.quartel, kind: 'quartel', id: 1, x: 200, y: 250,
    hp: 100, maxHp: 100, cooldown: 20, swing: 0 };
  state.allies = [ally];
  state.enemies = [fariaLimer, trucker];
  for (let tick = 0; tick < 8; tick++) step(state, .05);
  assert.equal(ally.hp, 92);
  assert.equal(state.projectiles.length, 1);
  assert.equal(state.projectiles[0].fighter.projectile, 'tire');
  for (let tick = 0; tick < 6; tick++) step(state, .05);
  assert.equal(ally.hp, 79);
});

test('a tire thrown at the base still lands after resuming a saved battle', async () => {
  const { campaignRecord, restoreCampaign } = await import('./public/jogar/campanha/progresso.mjs');
  const state = startPhase();
  state.status = 'battle';
  state.assaultStarted = true;
  state.enemies = [{
    ...ENEMY_ELITES.guardiao, kind: 'guardiao', id: 2, x: 145, y: 250,
    maxHp: ENEMY_ELITES.guardiao.hp, cooldown: 0, swing: 0,
  }];
  const hp = state.hp;
  for (let tick = 0; tick < 7; tick++) step(state, .05);
  assert.equal(state.hp, hp);
  assert.equal(state.projectiles.length, 1);
  const restored = restoreCampaign(JSON.parse(JSON.stringify(campaignRecord(state))));
  assert.equal(restored.projectiles.length, 1);
  for (let tick = 0; tick < 6; tick++) step(restored, .05);
  assert.equal(restored.hp, hp - ENEMY_ELITES.guardiao.damage * .5);
});

test('the enemy prophet heals its own side and does not damage the base', () => {
  const state = startPhase(11);
  state.status = "battle";
  state.assaultStarted = true;
  state.queue = ['profeta', 'raider'];
  step(state, .05);
  const prophet = state.enemies[0];
  assert.equal(prophet.kind, 'profeta');
  prophet.x = 90;
  prophet.hp -= 25;
  const hp = state.hp;
  for (let tick = 0; tick < 16; tick++) step(state, .05);
  assert.equal(prophet.hp, prophet.maxHp);
  assert.equal(state.hp, hp);
});

test('the assault keeps spawning reinforcements while earlier enemies are alive', () => {
  const state = startPhase();
  state.status = 'battle';
  state.nextWave = 0;
  step(state, .05);
  assert.equal(state.enemies.length, 1);
  const first = state.enemies[0];
  for (let tick = 0; tick < 40; tick++) step(state, .05);
  assert.ok(state.enemies.includes(first));
  assert.ok(state.enemies.length > 1);
  assert.ok(state.queue.length > 0);
});
