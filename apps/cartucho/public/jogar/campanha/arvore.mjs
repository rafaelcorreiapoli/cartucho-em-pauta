import { UPGRADES, TALENT_CATEGORIES, missingPrerequisites } from './defesa.mjs';

const entries = Object.entries(UPGRADES);
const halfSize = 48;
const maxZoom = 1.5;
const cameraKey = 'base-aliada-tree-camera';

function loadCamera() {
  try {
    const camera = JSON.parse(localStorage.getItem(cameraKey));
    if (camera && [camera.x, camera.y, camera.zoom].every(Number.isFinite) &&
        camera.zoom > 0 && camera.zoom <= maxZoom) {
      return camera;
    }
  } catch {
    // The tree can still open when storage is unavailable.
  }
  return null;
}
const bounds = {
  left: Math.min(...entries.map(([, node]) => node.x)) - 150,
  right: Math.max(...entries.map(([, node]) => node.x)) + 150,
  top: Math.min(...entries.map(([, node]) => node.y)) - 150,
  bottom: Math.max(...entries.map(([, node]) => node.y)) + 150,
};

export function fitTreeCamera(width, height) {
  const zoom = Math.min(1, Math.max(1, width - 100) / (bounds.right - bounds.left),
    Math.max(1, height - 230) / (bounds.bottom - bounds.top));
  return {
    zoom,
    x: (bounds.left + bounds.right) / 2,
    y: (bounds.top + bounds.bottom) / 2 - 35 / zoom,
  };
}

export function createUpgradeGraph(canvas, { inspect, purchase }) {
  const context = canvas.getContext('2d');
  const savedCamera = loadCamera();
  const camera = savedCamera ?? { x: 0, y: 0, zoom: 1 };
  let initialized = false;
  const images = new Map();
  let width = 0;
  let height = 0;
  let hovered;
  let state;
  let drag;

  function saveCamera() {
    try {
      const { x, y, zoom } = camera;
      localStorage.setItem(cameraKey, JSON.stringify({ x, y, zoom }));
    } catch {
      // Keep the current view in memory when storage is unavailable.
    }
  }

  function clampAxis(center, extent, min, max) {
    return Math.max(min - extent / 2, Math.min(max + extent / 2, center));
  }

  function project(node) {
    return { x: (node.x - camera.x) * camera.zoom + width / 2, y: (node.y - camera.y) * camera.zoom + height / 2 };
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
    camera.x = clampAxis(camera.x, width / (2 * camera.zoom), bounds.left, bounds.right);
    camera.y = clampAxis(camera.y, height / (2 * camera.zoom), bounds.top, bounds.bottom);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.clearRect(0, 0, width, height);
    context.scale(camera.zoom, camera.zoom);
    context.translate(width / (2 * camera.zoom) - camera.x, height / (2 * camera.zoom) - camera.y);
    context.textAlign = 'center';
    context.font = "400 " + Math.max(24, 16 / camera.zoom) + "px 'Lilita One'";
    for (const category of Object.values(TALENT_CATEGORIES)) {
      context.fillStyle = category.color;
      context.fillText(category.name, category.x, category.y);
    }
    const owned = new Set(state.upgrades);
    for (const [key, node] of entries) {
      const to = node;
      for (const requirement of node.requires) {
        const from = UPGRADES[requirement];
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.strokeStyle = owned.has(key) ? '#d5be77' : TALENT_CATEGORIES[node.category].color;
        context.globalAlpha = owned.has(requirement) ? 1 : 0.35;
        context.lineWidth = owned.has(requirement) ? 3 : 2;
        context.stroke();
        context.globalAlpha = 1;
      }
    }
    for (const [key, node] of entries) {
      const { x, y } = node;
      const purchased = owned.has(key);
      const locked = missingPrerequisites(state, key).length > 0;
      const affordable = state.souls >= node.cost;
      const border = purchased ? '#d5bc77' : locked ? '#788881' : affordable ? TALENT_CATEGORIES[node.category].color : '#b57e6b';
      context.save();
      context.shadowColor = '#0b140c';
      context.shadowBlur = camera.zoom > .65 ? 8 : 0;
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
      const art = images.get(key);
      if (art?.complete && art.naturalWidth) {
        context.save();
        frame(x, y, halfSize, 8);
        context.clip();
        context.globalAlpha = locked ? .4 : 1;
        context.drawImage(art, x - 40, y - 40, 80, 80);
        context.restore();
      }
      context.fillStyle = '#132017e6';
      context.fillRect(x - 36, y - 35, 25, 17);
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

  for (const [key] of entries) {
    const image = new Image();
    image.addEventListener('load', draw);
    image.src = './arte/talentos-a/' + key + '.webp';
    images.set(key, image);
  }

  new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * (window.devicePixelRatio || 1));
    canvas.height = Math.round(height * (window.devicePixelRatio || 1));
    const overview = fitTreeCamera(width, height);
    if (!initialized && !savedCamera) {
      Object.assign(camera, overview);
    } else {
      camera.zoom = Math.max(camera.zoom, overview.zoom);
    }
    initialized = true;
    draw();
  }).observe(canvas);

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function hit(point) {
    return entries.find(([, node]) => {
      const center = project(node);
      return Math.abs(point.x - center.x) <= halfSize * camera.zoom && point.y >= center.y - halfSize * camera.zoom && point.y <= center.y + 73 * camera.zoom;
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
      camera.x = drag.originX - (point.x - drag.x) / camera.zoom;
      camera.y = drag.originY - (point.y - drag.y) / camera.zoom;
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
    if (drag?.moved) saveCamera();
    drag = undefined;
    canvas.classList.remove('is-dragging');
  });
  canvas.addEventListener('pointerleave', clearHover);
  function zoomBy(factor, point = { x: width / 2, y: height / 2 }) {
    const overview = fitTreeCamera(width, height);
    const next = Math.min(maxZoom, Math.max(overview.zoom, camera.zoom * factor));
    if (next === overview.zoom) {
      Object.assign(camera, overview);
    } else {
      camera.x += (point.x - width / 2) * (1 / camera.zoom - 1 / next);
      camera.y += (point.y - height / 2) * (1 / camera.zoom - 1 / next);
      camera.zoom = next;
    }
    clearHover();
    saveCamera();
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (event.shiftKey) {
      camera.x += event.deltaX / camera.zoom;
      camera.y += event.deltaY / camera.zoom;
      clearHover();
      saveCamera();
    } else {
      zoomBy(Math.exp(-event.deltaY * .002), localPoint(event));
    }
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-75, 0], ArrowRight: [75, 0], ArrowUp: [0, -75], ArrowDown: [0, 75] };
    const direction = directions[event.key];
    if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      zoomBy(event.key === '-' ? 0.8 : 1.25);
      return;
    }
    if (!direction) return;
    event.preventDefault();
    camera.x += direction[0] / camera.zoom;
    camera.y += direction[1] / camera.zoom;
    clearHover();
    saveCamera();
  });

  return {
    update(campaign) {
      state = campaign;
      draw();
    },
    zoomBy,
    fitAll() {
      Object.assign(camera, fitTreeCamera(width, height));
      clearHover();
      saveCamera();
    },
    focusNode(key) {
      camera.zoom = 1;
      camera.x = UPGRADES[key].x;
      camera.y = UPGRADES[key].y;
      hovered = key;
      draw();
      saveCamera();
      inspect(key, width / 2, height / 2);
    },
  };
}
