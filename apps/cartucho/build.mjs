import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { stageCharacters } from '../../packages/personagens/stage.mjs';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await cp(new URL('./public/', import.meta.url), output, { recursive: true });
await stageCharacters('cartucho', fileURLToPath(new URL('assets/', output)));

const campaignArt = new URL('../brwars/apps/web/public/assets/', import.meta.url);
for (const asset of ['maps/deserto-field-v2.webp', 'left-animation-packed.webp', 'right-animation-packed.webp']) {
  await cp(new URL(asset, campaignArt), new URL(`jogar/campanha/arte/${asset}`, output));
}
