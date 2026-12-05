export function rewardSize(gold) {
  return Math.min(15, Math.max(10, 10 + Math.log2(Math.max(1, gold) / 8) * 2));
}

export const unitY = unit => unit.y ?? 213 + (unit.id * 61) % 102;

export function createBattleAudio(button, musicVolume) {
  const clips = {
    build: ['build', 0.32, 0.10],
    melee: ['melee-1', 0.19, 0.12],
    ranged: ['ranged-1', 0.19, 0.15],
    death: ['death', 0.25, 0.18],
    levelup: ['upgrade', 0.4, 0.12],
    talent: ['upgrade', 0.4, 0.12, 1.4],
    select: ['select', 0.24, 0.08],
    error: ['error', 0.27, 0.4],
    wave: ['complete', 0.32, 0.5, 1.2],
    intermission: ['hero-arrival', 0.3, 0.5],
    victory: ['victory', 0.42, 0.3],
    defeat: ['defeat', 0.4, 0.3],
  };
  const buffers = new Map();
  const lastPlayed = new Map();
  let context;
  let master;
  let enabled = localStorage.getItem('base-aliada-sound') !== 'off';
  const music = new Audio('./audio/march-of-the-spoons.mp3');
  music.loop = true;
  music.preload = 'none';
  const savedVolume = Number(localStorage.getItem('base-aliada-music-volume') ?? 25);
  musicVolume.value = String(Number.isFinite(savedVolume) ? Math.max(0, Math.min(100, savedVolume)) : 25);
  music.volume = Number(musicVolume.value) / 100;
  let activated = false;

  function syncSound() {
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? 'Som ligado' : 'Som desligado';
    if (master) master.gain.value = Number(enabled);
    if (activated && enabled && !document.hidden && music.volume > 0) music.play().catch(() => {});
    else music.pause();
  }
  syncSound();
  musicVolume.addEventListener('input', () => {
    music.volume = Number(musicVolume.value) / 100;
    localStorage.setItem('base-aliada-music-volume', musicVolume.value);
    unlock();
  });
  document.addEventListener('visibilitychange', syncSound);
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  function unlock() {
    activated = true;
    syncSound();
    if (!enabled || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.connect(context.destination);
      for (const [name, [file]] of Object.entries(clips)) {
        fetch('./audio/' + file + '.mp3')
          .then(response => response.arrayBuffer())
          .then(data => context.decodeAudioData(data))
          .then(buffer => buffers.set(name, buffer))
          .catch(() => {});
      }
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    localStorage.setItem('base-aliada-sound', enabled ? 'on' : 'off');
    unlock();
  });

  return {
    unlock,
    play(name) {
      const buffer = buffers.get(name);
      if (!enabled || !buffer || context.state !== 'running') return;
      const [, volume, interval, rate = 1] = clips[name];
      const now = context.currentTime;
      if (now - (lastPlayed.get(name) ?? -Infinity) < interval) return;
      lastPlayed.set(name, now);
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.value = volume;
      source.connect(gain).connect(master);
      source.start();
    },
  };
}

const WALL_IMPACT_DURATION = .48;

function drawWallImpact(context, age, reducedMotion) {
  const fade = 1 - age / WALL_IMPACT_DURATION;
  context.globalAlpha = fade;
  context.fillStyle = '#fff2ca';
  context.beginPath();
  context.moveTo(-7, -5);
  context.lineTo(1, -2);
  context.lineTo(9, -7);
  context.lineTo(5, 0);
  context.lineTo(10, 5);
  context.lineTo(1, 3);
  context.lineTo(-6, 8);
  context.lineTo(-4, 1);
  context.closePath();
  context.fill();

  const spread = reducedMotion ? 8 : 4 + (1 - fade) * 24;
  for (let index = 0; index < 5; index++) {
    const angle = (index - 2) * .48;
    const distance = spread * (index % 2 ? .75 : 1);
    const x = 3 + Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    context.globalAlpha = fade * .65;
    context.fillStyle = index % 2 ? '#a99470' : '#dfcaaa';
    context.beginPath();
    context.arc(x, y, 2 + (1 - fade) * 2, 0, Math.PI * 2);
    context.fill();
  }
}

export function createBattleEffects(context, audio, baseX, anchors) {
  let time = 0;
  let hits = [];
  let bursts = [];
  const heals = new Map();
  let deaths = [];
  let projectiles = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    reset() {
      hits = [];
      bursts = [];
      heals.clear();
      deaths = [];
      projectiles = [];
    },
    tick(dt) {
      time += dt;
      for (const [target, startedAt] of heals) {
        if (time - startedAt >= 1.1 || target.hp <= 0) heals.delete(target);
      }
      bursts = bursts.filter(burst => time - burst.time < 1.1);
      hits = hits.filter(hit => time - hit.time < (hit.wall ? WALL_IMPACT_DURATION : .32));
      deaths = deaths.filter(death => time - death.time < 4);
    },
    emit(event) {
      if (event.type === 'titan-arrival' || event.type === 'titan-impact' || event.type === 'professor-impact') {
        bursts.push({ ...event, time });
        if (event.type === 'titan-impact') audio.play('melee');
        return;
      }
      if (event.type === 'heal') {
        heals.set(event.target, time);
        return;
      }
      if (event.type === 'death') {
        audio.play('death');
        deaths.push({ ...event, time });
        return;
      }
      if (event.type === 'impact') {
        projectiles = projectiles.filter(projectile => projectile.shot !== event.shot);
        return;
      }
      const { fighter, target } = event;
      if (event.type === 'attack') {
        audio.play(event.duration ? 'ranged' : 'melee');
        if (event.duration) {
          projectiles.push({
            from: anchors.launch(fighter), target, duration: event.duration, time,
            shot: event.shot, kind: fighter.projectile ?? fighter.kind,
          });
        }
        return;
      }
      const point = target ? anchors.impact(target) : { x: baseX, y: unitY(fighter) };
      hits.push({
        x: point.x, y: point.y,
        wall: event.type === 'base', time,
      });
    },
    ground(drawCorpse) {
      context.save();
      for (const { target, time: created } of deaths) {
        const age = time - created;
        const y = unitY(target);
        context.globalAlpha = Math.min(0.72, (4 - age) * 0.72);
        context.fillStyle = '#641e19';
        context.beginPath();
        context.ellipse(target.x, y - 2, 10 + Math.min(age, 1) * 6, 5, -0.14, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      for (const death of deaths) {
        const age = time - death.time;
        if (age < 1.1) drawCorpse(death.target, death.enemy, unitY(death.target), age);
      }
    },
    foreground() {
      context.save();
      for (const projectile of projectiles) {
        const progress = Math.min(1, Math.max(0, (time - projectile.time) / projectile.duration));
        const destination = anchors.impact(projectile.target);
        const x = projectile.from.x + (destination.x - projectile.from.x) * progress;
        const tire = projectile.kind === 'tire';
        const y = projectile.from.y + (destination.y - projectile.from.y) * progress -
          (tire ? Math.sin(Math.PI * progress) * 13 : 0);
        context.save();
        context.translate(x, y);
        context.rotate(Math.atan2(destination.y - projectile.from.y, destination.x - projectile.from.x));
        if (tire) {
          context.rotate(progress * Math.PI * 3);
          context.strokeStyle = '#241c17';
          context.lineWidth = 4;
          context.beginPath();
          context.ellipse(0, 0, 5.5, 7, 0, 0, Math.PI * 2);
          context.stroke();
          context.strokeStyle = '#817468';
          context.lineWidth = 1;
          context.beginPath();
          context.ellipse(0, 0, 5.5, 7, 0, -.8, 1.9);
          context.stroke();
        } else if (projectile.kind === 'vigia' || projectile.kind === 'shooter') {
          context.strokeStyle = '#e2c58a';
          context.lineWidth = 1.3;
          context.beginPath();
          context.moveTo(-8, 0); context.lineTo(5, 0);
          context.moveTo(-7, -2); context.lineTo(-4, 0); context.lineTo(-7, 2);
          context.stroke();
          context.fillStyle = '#ddd7bc';
          context.beginPath();
          context.moveTo(7, 0); context.lineTo(3, -2); context.lineTo(3, 2);
          context.fill();
        } else if (projectile.kind === 'rede') {
          context.fillStyle = '#8d8880';
          context.strokeStyle = '#38352e';
          context.lineWidth = 1;
          context.beginPath();
          context.ellipse(0, 0, 3, 2.3, .4, 0, Math.PI * 2);
          context.fill(); context.stroke();
        } else {
          const color = projectile.kind === 'garagem' ? '#ffe7a3' : '#b8d5ff';
          context.strokeStyle = color;
          context.lineWidth = 1.5;
          context.beginPath();
          context.moveTo(-8, 0); context.lineTo(0, 0); context.stroke();
          context.fillStyle = color;
          context.beginPath();
          context.arc(0, 0, 2.6, 0, Math.PI * 2); context.fill();
        }
        context.restore();
      }
      for (const burst of bursts) {
        const age = time - burst.time;
        if (burst.type === 'professor-impact') {
          if (age >= .55) continue;
          const fade = 1 - age / .55;
          context.save();
          context.translate(burst.x, burst.y);
          const light = context.createRadialGradient(0, 0, 0, 0, 0, burst.radius);
          light.addColorStop(0, '#e6f3ff');
          light.addColorStop(.6, '#93baff');
          light.addColorStop(1, '#93baff00');
          context.globalAlpha = fade * .7;
          context.fillStyle = light;
          context.beginPath();
          context.arc(0, 0, burst.radius, 0, Math.PI * 2);
          context.fill();
          context.strokeStyle = '#b8d5ff';
          context.lineWidth = 1.5;
          context.stroke();
          if (!reducedMotion) {
            context.globalAlpha = fade;
            context.fillStyle = '#dce9ff';
            const distance = (1 - fade) * (burst.radius - 3);
            for (let index = 0; index < 8; index++) {
              const angle = index * Math.PI / 4;
              context.beginPath();
              context.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, 2, 0, Math.PI * 2);
              context.fill();
            }
          }
          context.restore();
          continue;
        }
        const impact = burst.type === 'titan-impact';
        const progress = Math.min(1, age / .55);
        context.save();
        context.translate(burst.x, burst.y);
        context.scale(1, anchors.verticalScale());
        if (impact && progress < 1) {
          context.globalAlpha = (1 - progress) * .8;
          context.strokeStyle = '#ffc36e';
          context.lineWidth = 4 * (1 - progress) + 1;
          context.beginPath();
          context.ellipse(0, 0, burst.radius * (.18 + progress * .82),
            burst.radius * (.1 + progress * .55), 0, 0, Math.PI * 2);
          context.stroke();
        }
        const spread = reducedMotion ? .25 : Math.min(1, age * 1.8);
        const count = reducedMotion ? 4 : 14;
        for (let index = 0; index < count; index++) {
          const angle = index * Math.PI * 2 / count;
          const distance = burst.radius * spread * (.5 + (index % 4) * .16);
          const spark = impact && age < .28 && index % 2 === 0;
          context.fillStyle = spark ? '#ffcb63' : index % 2 ? '#a78460' : '#ddbd97';
          context.globalAlpha = (1 - age / 1.1) * (spark ? .95 : .42);
          context.beginPath();
          context.arc(Math.cos(angle) * distance, Math.sin(angle) * distance * .55 - spread * 15,
            spark ? 3 : 5 + spread * 7 + index % 3, 0, Math.PI * 2);
          context.fill();
        }
        context.restore();
      }
      for (const hit of hits) {
        const age = time - hit.time;
        if (hit.wall) {
          context.save();
          context.translate(hit.x, hit.y);
          context.scale(1, anchors.verticalScale());
          drawWallImpact(context, age, reducedMotion);
          context.restore();
          continue;
        }
        context.globalAlpha = 1 - age / 0.32;
        const spread = reducedMotion ? 0 : age * 45;
        context.fillStyle = '#a22e28';
        for (let index = 0; index < 5; index++) {
          const angle = index * 1.8;
          context.beginPath();
          context.arc(hit.x + Math.cos(angle) * spread, hit.y + Math.sin(angle) * spread, 2.4 - age * 4, 0, Math.PI * 2);
          context.fill();
        }
      }
      for (const [target, startedAt] of heals) {
        const age = time - startedAt;
        const fade = Math.min(1, (1.1 - age) / .5);
        context.save();
        context.translate(target.x, unitY(target));
        context.scale(1, anchors.verticalScale());
        context.globalAlpha = fade * .55;
        const aura = context.createRadialGradient(0, -14, 3, 0, -14, 22);
        aura.addColorStop(0, '#a2ff9566');
        aura.addColorStop(.65, '#75ef8766');
        aura.addColorStop(1, '#75ef8700');
        context.fillStyle = aura;
        context.fillRect(-22, -36, 44, 44);
        context.strokeStyle = '#95f69d';
        context.lineWidth = 1.5;
        context.beginPath();
        context.ellipse(0, -2, 14, 5, 0, 0, Math.PI * 2);
        context.stroke();

        context.globalAlpha = fade;
        context.translate(0, -38 - (reducedMotion ? 0 : age * 12));
        context.fillStyle = '#9af58d';
        context.strokeStyle = '#163c26';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-2, -6);
        context.lineTo(2, -6);
        context.lineTo(2, -2);
        context.lineTo(6, -2);
        context.lineTo(6, 2);
        context.lineTo(2, 2);
        context.lineTo(2, 6);
        context.lineTo(-2, 6);
        context.lineTo(-2, 2);
        context.lineTo(-6, 2);
        context.lineTo(-6, -2);
        context.lineTo(-2, -2);
        context.closePath();
        context.stroke();
        context.fill();
        context.restore();
      }
      for (const { target, gold, time: created } of deaths) {
        const age = time - created;
        if (!gold || age >= 1.1) continue;
        const verticalScale = anchors.verticalScale();
        const y = unitY(target) - ((target.boss ? 165 : 34) + (reducedMotion ? 0 : age * 12)) * verticalScale;
        const size = rewardSize(gold);
        const radius = size * 0.3;
        context.save();
        context.translate(target.x, y);
        context.scale(1, verticalScale);
        context.globalAlpha = Math.min(.85, (1.1 - age) * 3);
        context.fillStyle = '#e5bf5d';
        context.strokeStyle = '#67502b';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(-radius - 3, -size * .32, radius, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        context.font = "400 " + size + "px 'Lilita One'";
        context.lineWidth = 1.5;
        context.strokeText('+' + gold, 1, 0);
        context.fillStyle = '#ebce85';
        context.fillText('+' + gold, 1, 0);
        context.restore();
      }
      context.restore();
    },
  };
}
