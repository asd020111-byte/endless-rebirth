const dungeonWorld = (() => {
  const maps = [
    { width: 3200, height: 2400, colors: ['#597b68', '#233c3e', '#91ac70'] },
    { width: 3600, height: 2800, colors: ['#565e65', '#303d48', '#9a9b8c'] },
    { width: 4000, height: 3200, colors: ['#3f345a', '#1b203d', '#8a79bb'] },
  ];
  const zoomLevels = [1, 0.75, 1.25];
  const camera = { x: 0, y: 0, zoom: 1, width: 0, height: 0 };
  const margin = 12;
  let map = maps[0], zoomIndex = 0;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function start() {
    return { x: map.width / 2, y: map.height / 2 };
  }

  function keepInside(actor) {
    actor.x = clamp(actor.x, margin, map.width - margin);
    actor.y = clamp(actor.y, margin, map.height - margin);
  }

  function follow(actor, width, height, dt, snap = false) {
    const blend = snap ? 1 : 1 - Math.exp(-9 * dt);
    const previousX = camera.x + camera.width / 2;
    const previousY = camera.y + camera.height / 2;
    const minimumZoom = Math.max(width / map.width, height / map.height);
    const zoom = zoomLevels[zoomIndex];
    camera.zoom = Math.max(minimumZoom, camera.zoom + (zoom - camera.zoom) * blend);
    camera.width = width / camera.zoom;
    camera.height = height / camera.zoom;
    const halfWidth = camera.width / 2, halfHeight = camera.height / 2;
    camera.x = clamp(previousX + (actor.x - previousX) * blend - halfWidth, 0, map.width - camera.width);
    camera.y = clamp(previousY + (actor.y - previousY) * blend - halfHeight, 0, map.height - camera.height);
    // Keep the hero on screen if the viewport shrinks or movement outruns easing.
    camera.x = clamp(camera.x, Math.max(0, actor.x - camera.width + margin), Math.min(actor.x - margin, map.width - camera.width));
    camera.y = clamp(camera.y, Math.max(0, actor.y - camera.height + margin), Math.min(actor.y - margin, map.height - camera.height));
  }

  function rayExit(actor, dx, dy, left, top, right, bottom) {
    const horizontal = dx > 0 ? (right - actor.x) / dx : dx < 0 ? (left - actor.x) / dx : Infinity;
    const vertical = dy > 0 ? (bottom - actor.y) / dy : dy < 0 ? (top - actor.y) / dy : Infinity;
    return Math.min(horizontal, vertical);
  }

  function spawn(actor, width, height, random = Math.random) {
    const angle = random() * Math.PI * 2;
    // Reserve space for the camera catching up and the current or pending zoom.
    const zoom = Math.min(camera.zoom, zoomLevels[zoomIndex]);
    const halfWidth = width / zoom / 2, halfHeight = height / zoom / 2;
    const left = Math.min(camera.x, actor.x - halfWidth);
    const top = Math.min(camera.y, actor.y - halfHeight);
    const right = Math.max(camera.x + camera.width, actor.x + halfWidth);
    const bottom = Math.max(camera.y + camera.height, actor.y + halfHeight);
    let fallback = start(), bestDistance = 0;
    for (let i = 0; i < 16; i++) {
      const direction = angle + i * Math.PI / 8;
      const dx = Math.cos(direction), dy = Math.sin(direction);
      const limit = rayExit(actor, dx, dy, margin, margin, map.width - margin, map.height - margin);
      const distance = rayExit(actor, dx, dy, left, top, right, bottom) + 52;
      if (limit >= distance) return { x: actor.x + dx * distance, y: actor.y + dy * distance };
      if (limit > bestDistance) {
        fallback = { x: actor.x + dx * limit, y: actor.y + dy * limit };
        bestDistance = limit;
      }
    }
    keepInside(fallback);
    return fallback;
  }

  function drawTerrain(ctx, stage) {
    if (stage === 0 && astralArt.terrain(ctx, camera.x, camera.y, camera.width, camera.height)) return;
    const [light, dark, accent] = map.colors;
    const gradient = ctx.createLinearGradient(0, 0, map.width, map.height);
    gradient.addColorStop(0, light);
    gradient.addColorStop(1, dark);
    ctx.fillStyle = gradient;
    ctx.fillRect(camera.x, camera.y, camera.width, camera.height);
    const tile = 96, buffer = 32;
    ctx.lineWidth = 1;
    ctx.strokeStyle = accent + '70';
    for (let row = Math.max(0, Math.floor((camera.y - buffer) / tile)); row * tile < Math.min(map.height, camera.y + camera.height + buffer); row++) {
      for (let col = Math.max(0, Math.floor((camera.x - buffer) / tile)); col * tile < Math.min(map.width, camera.x + camera.width + buffer); col++) {
        const seed = (col * 131 + row * 71 + col * row * 23) % 97;
        const x = col * tile + 16 + seed % 58;
        const y = row * tile + 16 + (seed * 29) % 58;
        ctx.beginPath();
        if (stage === 0) {
          ctx.fillStyle = accent + (seed % 3 ? '30' : '55');
          ctx.ellipse(x, y, 6 + seed % 15, 3 + seed % 8, seed, 0, Math.PI * 2);
          ctx.fill();
        } else if (stage === 1) {
          ctx.rect(x - 12, y - 6, 20 + seed % 10, 12);
          ctx.stroke();
        } else {
          ctx.moveTo(x, y - 12);
          ctx.lineTo(x + 8, y);
          ctx.lineTo(x, y + 12);
          ctx.lineTo(x - 8, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
  }

  function drawMap(canvas, actor, enemies, stage) {
    const ctx = canvas.getContext('2d');
    const scale = Math.min((canvas.width - 12) / map.width, (canvas.height - 12) / map.height);
    const x = (canvas.width - map.width * scale) / 2;
    const y = (canvas.height - map.height * scale) / 2;
    ctx.fillStyle = '#10141d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = maps[stage].colors[1];
    ctx.fillRect(x, y, map.width * scale, map.height * scale);
    ctx.strokeStyle = '#f7e4aa';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + camera.x * scale, y + camera.y * scale, camera.width * scale, camera.height * scale);
    function dot(point, color, size) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + point.x * scale, y + point.y * scale, size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const enemy of enemies) dot(enemy, enemy.boss ? '#eaaaed' : '#ea8773', enemy.boss ? 4 : 2);
    dot(actor, '#fff3b5', 4);
  }

  return {
    enter(stage) { map = maps[stage]; },
    start, keepInside, follow, spawn, drawTerrain, drawMap,
    cycleZoom() {
      zoomIndex = (zoomIndex + 1) % zoomLevels.length;
      return zoomLevels[zoomIndex] * 100;
    },
    visible(point, padding = 48) {
      return point.x + padding >= camera.x && point.x - padding <= camera.x + camera.width &&
        point.y + padding >= camera.y && point.y - padding <= camera.y + camera.height;
    },
    transform(ctx) {
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);
    },
  };
})();
