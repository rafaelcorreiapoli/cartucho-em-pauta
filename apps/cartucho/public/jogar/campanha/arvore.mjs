import { UPGRADES, missingPrerequisites } from './defesa.mjs';

const entries = Object.entries(UPGRADES);
const radius = 35;
const zoomMin = 0.18;
const zoomMax = 1.8;
const bounds = {
  left: Math.min(...entries.map(([, node]) => node.x)) - 125,
  right: Math.max(...entries.map(([, node]) => node.x)) + 125,
  top: Math.min(...entries.map(([, node]) => node.y)) - 95,
  bottom: Math.max(...entries.map(([, node]) => node.y)) + 95,
};

export function createUpgradeGraph(canvas, selectNode) {
  const context = canvas.getContext('2d');
  const camera = { x: 365, y: 430, zoom: 0.77 };
  const images = new Map();
  let width = 0;
  let height = 0;
  let selected;
  let state;
  let drag;

  function clampAxis(center, extent, min, max) {
    if (extent * 2 >= max - min) return (min + max) / 2;
    return Math.max(min + extent, Math.min(max - extent, center));
  }

  function clampCamera() {
    camera.x = clampAxis(camera.x, width / (2 * camera.zoom), bounds.left, bounds.right);
    camera.y = clampAxis(camera.y, height / (2 * camera.zoom), bounds.top, bounds.bottom);
  }

  function project(node) {
    return {
      x: (node.x - camera.x) * camera.zoom + width / 2,
      y: (node.y - camera.y) * camera.zoom + height / 2,
    };
  }

  function draw() {
    if (!state || !width || !height) return;
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.clearRect(0, 0, width, height);
    const owned = new Set(state.upgrades);
    clampCamera();
    for (const [key, node] of entries) {
      const to = project(node);
      for (const requirement of node.requires) {
        const from = project(UPGRADES[requirement]);
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.strokeStyle = owned.has(key) && owned.has(requirement) ? '#d5be77'
          : owned.has(requirement) ? '#80a271' : '#62725d';
        context.lineWidth = owned.has(requirement) ? 2.4 : 1.25;
        context.stroke();
      }
    }

    for (const [key, node] of entries) {
      const { x, y } = project(node);
      const size = radius * camera.zoom;
      const purchased = owned.has(key);
      const locked = missingPrerequisites(state, key).length > 0;
      const affordable = state.souls >= node.cost;
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fillStyle = purchased ? '#5c532f' : locked ? '#222d29' : '#324c36';
      context.fill();
      context.strokeStyle = key === selected || purchased ? '#f3cf7e'
        : locked ? '#849087' : affordable ? '#a3e1a2' : '#9db88c';
      context.lineWidth = key === selected ? 3.5 : 2;
      context.stroke();
      const art = images.get(node.art);
      if (art?.complete && art.naturalWidth) {
        context.globalAlpha = locked ? 0.35 : 1;
        const artSize = size * 1.49;
        context.drawImage(art, x - artSize / 2, y - artSize / 2, artSize, artSize);
        context.globalAlpha = 1;
      }
      context.textAlign = 'center';
      context.font = '700 ' + Math.max(10, 15 * camera.zoom) + 'px system-ui';
      context.lineWidth = 4;
      context.strokeStyle = '#142017';
      context.fillStyle = locked ? '#b8c6b9' : '#fff0ca';
      const label = camera.zoom < 0.53 ? (purchased ? '✓' : String(node.cost)) : node.name;
      context.strokeText(label, x, y + size + 16);
      context.fillText(label, x, y + size + 16);
    }
  }

  for (const [, node] of entries) {
    if (images.has(node.art)) continue;
    const image = new Image();
    image.addEventListener('load', draw);
    image.src = './arte/' + node.art + '.webp';
    images.set(node.art, image);
  }

  new ResizeObserver(() => {
    const { width: nextWidth, height: nextHeight } = canvas.getBoundingClientRect();
    if (!nextWidth || !nextHeight) return;
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * (window.devicePixelRatio || 1));
    canvas.height = Math.round(height * (window.devicePixelRatio || 1));
    draw();
  }).observe(canvas);

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function zoomBy(factor, x = width / 2, y = height / 2) {
    const next = Math.max(zoomMin, Math.min(zoomMax, camera.zoom * factor));
    camera.x += (x - width / 2) * (1 / camera.zoom - 1 / next);
    camera.y += (y - height / 2) * (1 / camera.zoom - 1 / next);
    camera.zoom = next;
    draw();
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const point = localPoint(event);
    zoomBy(event.deltaY > 0 ? 0.88 : 1.14, point.x, point.y);
  }, { passive: false });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { x, y } = localPoint(event);
    drag = { id: event.pointerId, x, y, originX: camera.x, originY: camera.y, moved: false };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const { x, y } = localPoint(event);
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) <= 5) return;
    drag.moved = true;
    camera.x = drag.originX - (x - drag.x) / camera.zoom;
    camera.y = drag.originY - (y - drag.y) / camera.zoom;
    draw();
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const point = localPoint(event);
      const match = entries.find(([, node]) => {
        const center = project(node);
        return Math.hypot(point.x - center.x, point.y - center.y) <= radius * camera.zoom + 5;
      });
      if (match) selectNode(match[0]);
    }
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined;
    canvas.classList.remove('is-dragging');
  });

  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-75, 0], ArrowRight: [75, 0], ArrowUp: [0, -75], ArrowDown: [0, 75] };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      camera.x += direction[0] / camera.zoom;
      camera.y += direction[1] / camera.zoom;
      draw();
    } else if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      zoomBy(event.key === '-' ? 0.8 : 1.25);
    }
  });

  return {
    update(campaign, key, center = false) {
      state = campaign;
      selected = key;
      if (center) {
        camera.x = UPGRADES[key].x;
        camera.y = UPGRADES[key].y;
      }
      draw();
    },
    zoomBy,
    fit() {
      if (!width || !height) return;
      camera.x = (bounds.left + bounds.right) / 2;
      camera.y = (bounds.top + bounds.bottom) / 2;
      camera.zoom = Math.max(zoomMin, Math.min(zoomMax, width / (bounds.right - bounds.left), height / (bounds.bottom - bounds.top)));
      draw();
    },
  };
}
