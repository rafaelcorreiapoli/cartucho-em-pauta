import { pathToFileURL } from 'node:url';
import { startPhase, step, build, upgradeBuilding, buyUpgrade, advance, BUILDINGS, PHASES } from '../public/jogar/campanha/defesa.mjs';

const strategies = {
  mixed: {
    composition: ['quartel', 'vigia', 'quartel', 'vigia', 'garagem', 'escudo', 'rede', 'gabinete', 'movimento'],
    talents: ['treino','vanguarda','auditorio','logistica','organizacao','faixa','preciso','elite','rede','colete','reserva','depositos','saude','volume','rua','gabinete','abrigo','bastiao','convocacao','receita','viral','buzina','emenda','companhia','disciplina'],
  },
  frontline: {
    composition: ['quartel', 'quartel', 'escudo', 'movimento'],
    talents: ['treino', 'organizacao', 'faixa', 'vanguarda', 'colete', 'logistica', 'abrigo', 'reserva', 'depositos', 'rua', 'buzina', 'auditorio', 'volume', 'saude', 'rede', 'gabinete', 'elite', 'companhia', 'disciplina'],
  },
};

// Drives the real simulation through the same public build/upgrade APIs used by the HUD.
// Bots react every half-second. They never receive extra gold, souls or free buildings.
export function simulateCampaign(strategy = 'mixed', { idle = false, collisions = true, retries = 8, phaseLimit = PHASES.length, onPhase } = {}) {
  const plan = strategies[strategy];
  let state = startPhase(0, [], 0, 'esquerda', collisions);
  const phases = [];
  let attempts = 0;
  for (let index = 0; index < phaseLimit;) {
    state.status = 'battle';
    let fallenAllies = 0;
    let kills = 0;
    const waves = [];
    for (let tick = 0; tick < 12000 && state.status === 'battle'; tick++) {
      if (!idle && tick % 10 === 0) {
        const baseComposition = strategy === 'mixed' && !state.upgrades.includes('auditorio')
          ? ['quartel', 'quartel', 'quartel', 'quartel', 'garagem'] : plan.composition;
        const composition = baseComposition.filter(kind =>
          !BUILDINGS[kind].requires || state.upgrades.includes(BUILDINGS[kind].requires));
        const active = state.plots.filter(Boolean);
        const slot = state.plots.indexOf(null);
        const kind = composition[active.length % composition.length];
        const fortify = active.length >= 4 && active.some(plot => plot.level < 3);
        if (fortify || slot === -1 || !build(state, slot, kind)) {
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
      buildings: state.plots.filter(Boolean).length, souls: state.souls, talents: [...state.upgrades], fallenAllies, kills, waves });
    onPhase?.(phases.at(-1));
    if (state.status === 'battle') break;
    for (const key of plan.talents) {
      if (state.upgrades.includes(key)) continue;
      if (!buyUpgrade(state, key)) break;
    }
    if (state.status === 'defeat') {
      if (idle || attempts++ >= retries) break;
    } else { attempts = 0; index++; }
    const souls = state.souls;
    const upgrades = [...state.upgrades];
    state = advance(state);
    if (state.souls !== souls || upgrades.some(key => !state.upgrades.includes(key))) throw Error('Campaign progress was lost');
  }
  return phases;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const strategy of process.argv[2] ? [process.argv[2]] : Object.keys(strategies)) console.log(JSON.stringify({ strategy, phases: simulateCampaign(strategy) }, null, 2));
  console.log(JSON.stringify({ strategy: 'idle', phases: simulateCampaign('mixed', { idle: true }) }, null, 2));
}
