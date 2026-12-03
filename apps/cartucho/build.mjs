import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { stageCharacters } from '../../packages/personagens/stage.mjs';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await cp(new URL('./public/', import.meta.url), output, { recursive: true });
await stageCharacters('cartucho', fileURLToPath(new URL('assets/', output)));

const campaignArt = new URL('../brwars/apps/web/public/assets/', import.meta.url);
for (const asset of ['left-animation-packed.webp', 'right-animation-packed.webp']) {
  await cp(new URL(asset, campaignArt), new URL(`jogar/campanha/arte/${asset}`, output));
}

const campaignAudio = new URL('../brwars/apps/web/public/audio/', import.meta.url);
for (const asset of ['build.mp3', 'melee-1.mp3', 'ranged-1.mp3', 'death.mp3', 'complete.mp3', 'victory.mp3', 'defeat.mp3', 'upgrade.mp3', 'hero-arrival.mp3', 'select.mp3', 'error.mp3']) {
  await cp(new URL(asset, campaignAudio), new URL(`jogar/campanha/audio/${asset}`, output));
}

await cp(new URL('licenses/', campaignAudio), new URL('jogar/campanha/audio/licenses/', output), { recursive: true });
