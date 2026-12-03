import { pathToFileURL } from 'node:url';
import { startPhase, step, build, upgradeBuilding, buyUpgrade, advance, BUILDINGS, PHASES } from '../public/jogar/campanha/defesa.mjs';

const strategies = {
  mixed: {
    composition: ['quartel', 'vigia', 'quartel', 'vigia', 'garagem', 'escudo', 'rede', 'gabinete', 'movimento'],
    talents: ['treino', 'logistica', 'reserva', 'organizacao', 'depositos', 'auditorio', 'rua', 'vanguarda', 'volume', 'rede', 'gabinete'],
  },
  frontline: {
    composition: ['quartel', 'quartel', 'escudo', 'movimento'],
    talents: ['treino', 'organizacao', 'faixa', 'colete', 'vanguarda', 'logistica', 'reserva', 'depositos', 'rua', 'buzina'],
  },
};

// Drives the real simulation through the same public build/upgrade APIs used by the HUD.
// Bots react every half-second. They never receive extra gold, souls or free buildings.
export function simulateCampaign(strategy = 'mixed', { idle = false, collisions = true } = {}) {
  const plan = strategies[strategy];
  let state = startPhase(0, [], 0, 'esquerda', collisions);
  const phases = [];
  for (let index = 0; index < PHASES.length; index++) {
    state.status = 'battle';
    let fallenAllies = 0;
    let kills = 0;
    const waves = [];
    for (let tick = 0; tick < 8000 && state.status === 'battle'; tick++) {
      if (!idle && tick % 10 === 0) {
        const composition = plan.composition.filter(kind =>
          !BUILDINGS[kind].requires || state.upgrades.includes(BUILDINGS[kind].requires));
        const active = state.plots.filter(Boolean);
        const slot = state.plots.indexOf(null);
        const kind = composition[active.length % composition.length];
        if (slot === -1 || !build(state, slot, kind)) {
          const candidate = state.plots.map((plot, slot) => ({ plot, slot }))
            .filter(({ plot }) => plot && plot.level < 3)
            .sort((a, b) => a.plot.level - b.plot.level)[0];
          if (candidate) upgradeBuilding(state, candidate.slot);
        }
      }
      step(state, .05, event => {
        if (event.type === 'death') event.enemy ? kills++ : fallenAllies++;
        if (event.type === 'wave-cleared') waves.push({ last: event.last });
      });
    }
    phases.push({ phase: index + 1, status: state.status, hp: state.hp, seconds: Math.round(state.elapsed),
      buildings: state.plots.filter(Boolean).length, fallenAllies, kills, waves });
    if (!['intermission', 'victory'].includes(state.status)) break;
    for (const key of plan.talents) {
      if (state.upgrades.includes(key)) continue;
      if (!buyUpgrade(state, key)) break;
    }
    const souls = state.souls;
    const upgrades = [...state.upgrades];
    state = advance(state);
    if (state.souls !== souls || upgrades.some(key => !state.upgrades.includes(key))) throw Error('Campaign progress was lost');
  }
  return phases;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const strategy of Object.keys(strategies)) console.log(JSON.stringify({ strategy, phases: simulateCampaign(strategy) }, null, 2));
  console.log(JSON.stringify({ strategy: 'idle', phases: simulateCampaign('mixed', { idle: true }) }, null, 2));
}
