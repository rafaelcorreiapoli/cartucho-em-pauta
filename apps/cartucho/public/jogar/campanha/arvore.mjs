import { UPGRADES, missingPrerequisites } from './defesa.mjs';

const entries = Object.entries(UPGRADES);
const halfSize = 48;
const bounds = {
  left: Math.min(...entries.map(([, node]) => node.x)) - 150,
  right: Math.max(...entries.map(([, node]) => node.x)) + 150,
  top: Math.min(...entries.map(([, node]) => node.y)) - 150,
  bottom: Math.max(...entries.map(([, node]) => node.y)) + 150,
};

export function createUpgradeGraph(canvas, { inspect, purchase }) {
  const context = canvas.getContext('2d');
  const camera = { x: UPGRADES.muralha.x + 160, y: UPGRADES.muralha.y + 180 };
  const images = new Map();
  let width = 0;
  let height = 0;
  let hovered;
  let state;
  let drag;

  function clampAxis(center, extent, min, max) {
    if (extent * 2 >= max - min) return (min + max) / 2;
    return Math.max(min + extent, Math.min(max - extent, center));
  }

  function project(node) {
    return { x: node.x - camera.x + width / 2, y: node.y - camera.y + height / 2 };
  }

  function frame(x, y, size, inset = 0) {
    const edge = size - inset;
    const bevel = 12;
    context.beginPath();
    context.moveTo(x - edge + bevel, y - edge);
    context.lineTo(x + edge - bevel, y - edge);
    context.lineTo(x + edge, y - edge + bevel);
    context.lineTo(x + edge, y + edge - bevel);
    context.lineTo(x + edge - bevel, y + edge);
    context.lineTo(x - edge + bevel, y + edge);
    context.lineTo(x - edge, y + edge - bevel);
    context.lineTo(x - edge, y - edge + bevel);
    context.closePath();
  }

  function draw() {
    if (!state || !width || !height) return;
    camera.x = clampAxis(camera.x, width / 2, bounds.left, bounds.right);
    camera.y = clampAxis(camera.y, height / 2, bounds.top, bounds.bottom);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.clearRect(0, 0, width, height);
    const owned = new Set(state.upgrades);
    for (const [key, node] of entries) {
      const to = project(node);
      for (const requirement of node.requires) {
        const from = project(UPGRADES[requirement]);
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.strokeStyle = owned.has(key) && owned.has(requirement) ? '#d5be77'
          : owned.has(requirement) ? '#92b57d' : '#526253';
        context.lineWidth = owned.has(requirement) ? 3 : 2;
        context.stroke();
      }
    }
    for (const [key, node] of entries) {
      const { x, y } = project(node);
      const purchased = owned.has(key);
      const locked = missingPrerequisites(state, key).length > 0;
      const affordable = state.souls >= node.cost;
      const border = purchased ? '#d5bc77' : locked ? '#788881' : affordable ? '#9dc894' : '#b57e6b';
      context.save();
      context.shadowColor = '#0b140c';
      context.shadowBlur = 8;
      context.shadowOffsetY = 4;
      frame(x, y, halfSize);
      context.fillStyle = purchased ? '#645835' : locked ? '#27332f' : affordable ? '#426044' : '#563b34';
      context.fill();
      context.shadowColor = 'transparent';
      context.strokeStyle = key === hovered ? '#fff0bc' : border;
      context.lineWidth = key === hovered ? 4 : 3;
      context.stroke();
      frame(x, y, halfSize, 7);
      context.fillStyle = '#1e2c23';
      context.fill();
      context.strokeStyle = border;
      context.lineWidth = 1;
      context.stroke();
      const art = images.get(node.art);
      if (art?.complete && art.naturalWidth) {
        context.globalAlpha = locked ? 0.4 : 1;
        context.drawImage(art, x - 36, y - 37, 72, 72);
        context.globalAlpha = 1;
      }
      context.font = "400 14px 'Lilita One'";
      context.textAlign = 'left';
      context.fillStyle = '#eff1d9';
      context.fillText(purchased ? '1/1' : '0/1', x - 35, y - 22);
      context.textAlign = 'center';
      context.fillStyle = purchased ? '#d5bc77' : locked ? '#87958e' : affordable ? '#75a268' : '#975d4e';
      context.beginPath();
      context.moveTo(x - 24, y + 40);
      context.lineTo(x + 24, y + 40);
      context.lineTo(x + 24, y + 62);
      context.lineTo(x, y + 73);
      context.lineTo(x - 24, y + 62);
      context.closePath();
      context.fill();
      context.strokeStyle = '#d5bc77';
      context.stroke();
      context.font = "400 19px 'Lilita One'";
      context.fillStyle = '#fff5d4';
      context.fillText(purchased ? '✓' : node.cost, x, y + 60);
      context.font = "800 14px 'Nunito Sans'";
      context.lineWidth = 4;
      context.strokeStyle = '#142017';
      context.fillStyle = locked ? '#bcc6ba' : '#fff0ca';
      context.strokeText(node.name, x, y + 94);
      context.fillText(node.name, x, y + 94);
      context.restore();
    }
  }

  document.fonts.ready.then(draw);

  for (const [, node] of entries) {
    if (images.has(node.art)) continue;
    const image = new Image();
    image.addEventListener('load', draw);
    image.src = './arte/' + node.art + '.webp';
    images.set(node.art, image);
  }

  new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * (window.devicePixelRatio || 1));
    canvas.height = Math.round(height * (window.devicePixelRatio || 1));
    draw();
  }).observe(canvas);

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function hit(point) {
    return entries.find(([, node]) => {
      const center = project(node);
      return Math.abs(point.x - center.x) <= halfSize && point.y >= center.y - halfSize && point.y <= center.y + 73;
    })?.[0];
  }

  function clearHover() {
    hovered = undefined;
    inspect(null);
    draw();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { x, y } = localPoint(event);
    drag = { id: event.pointerId, x, y, originX: camera.x, originY: camera.y, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    const point = localPoint(event);
    if (drag?.id === event.pointerId) {
      if (!drag.moved && Math.hypot(point.x - drag.x, point.y - drag.y) <= 5) return;
      drag.moved = true;
      canvas.classList.add('is-dragging');
      camera.x = drag.originX - (point.x - drag.x);
      camera.y = drag.originY - (point.y - drag.y);
      clearHover();
      return;
    }
    hovered = hit(point);
    inspect(hovered, event.clientX, event.clientY);
    draw();
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId || drag.moved) return;
    const key = hit(localPoint(event));
    if (key) {
      purchase(key);
      inspect(key, event.clientX, event.clientY);
    }
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined;
    canvas.classList.remove('is-dragging');
  });
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (event.ctrlKey) return;
    camera.x += event.deltaX;
    camera.y += event.deltaY;
    clearHover();
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-75, 0], ArrowRight: [75, 0], ArrowUp: [0, -75], ArrowDown: [0, 75] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    camera.x += direction[0];
    camera.y += direction[1];
    clearHover();
  });

  return {
    update(campaign) {
      state = campaign;
      draw();
    },
    focusNode(key) {
      camera.x = UPGRADES[key].x;
      camera.y = UPGRADES[key].y;
      hovered = key;
      draw();
      inspect(key, width / 2, height / 2);
    },
  };
}
