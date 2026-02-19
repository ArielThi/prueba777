const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLabel = document.getElementById('status');

const TILE_SIZE = 24;
const WORLD_COLS = 220;
const WORLD_ROWS = 70;
const GRAVITY = 0.45;
const MOVE_SPEED = 2.5;
const JUMP_SPEED = -9;
const REACH_RADIUS = 6;

const TILE = {
  SKY: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
};

const tileColors = {
  [TILE.GRASS]: '#3ea63e',
  [TILE.DIRT]: '#8b5a2b',
  [TILE.STONE]: '#808890',
};

const world = Array.from({ length: WORLD_ROWS }, () => Array(WORLD_COLS).fill(TILE.SKY));

for (let x = 0; x < WORLD_COLS; x++) {
  const surface = 24 + Math.floor(Math.sin(x * 0.18) * 2 + Math.sin(x * 0.06) * 3);
  for (let y = surface; y < WORLD_ROWS; y++) {
    if (y === surface) {
      world[y][x] = TILE.GRASS;
    } else if (y < surface + 5) {
      world[y][x] = TILE.DIRT;
    } else {
      world[y][x] = TILE.STONE;
    }
  }
}

const player = {
  x: 40 * TILE_SIZE,
  y: 12 * TILE_SIZE,
  w: 18,
  h: 34,
  vx: 0,
  vy: 0,
  onGround: false,
};

let blocks = 16;
let cameraX = 0;
let cameraY = 0;

const keys = new Set();

window.addEventListener('keydown', (event) => {
  keys.add(event.key.toLowerCase());
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((event.clientY - rect.top) / rect.height) * canvas.height;

  const worldX = Math.floor((px + cameraX) / TILE_SIZE);
  const worldY = Math.floor((py + cameraY) / TILE_SIZE);

  if (!isReachable(worldX, worldY)) {
    return;
  }

  if (event.button === 0) {
    mineTile(worldX, worldY);
  } else if (event.button === 2) {
    placeTile(worldX, worldY);
  }
});

function isSolid(tile) {
  return tile !== TILE.SKY;
}

function getTile(x, y) {
  if (x < 0 || y < 0 || x >= WORLD_COLS || y >= WORLD_ROWS) return TILE.STONE;
  return world[y][x];
}

function setTile(x, y, value) {
  if (x < 0 || y < 0 || x >= WORLD_COLS || y >= WORLD_ROWS) return;
  world[y][x] = value;
}

function mineTile(x, y) {
  const tile = getTile(x, y);
  if (tile === TILE.SKY) return;
  setTile(x, y, TILE.SKY);
  blocks += 1;
}

function placeTile(x, y) {
  if (blocks <= 0) return;
  if (getTile(x, y) !== TILE.SKY) return;

  const tileX = Math.floor((player.x + player.w / 2) / TILE_SIZE);
  const tileY = Math.floor((player.y + player.h / 2) / TILE_SIZE);

  // No colocar bloque dentro del jugador
  if (Math.abs(tileX - x) < 1 && Math.abs(tileY - y) < 2) {
    return;
  }

  setTile(x, y, TILE.DIRT);
  blocks -= 1;
}

function isReachable(tileX, tileY) {
  const playerCenterX = player.x + player.w / 2;
  const playerCenterY = player.y + player.h / 2;
  const targetX = tileX * TILE_SIZE + TILE_SIZE / 2;
  const targetY = tileY * TILE_SIZE + TILE_SIZE / 2;
  const distance = Math.hypot(targetX - playerCenterX, targetY - playerCenterY);
  return distance <= REACH_RADIUS * TILE_SIZE;
}

function collides(x, y, w, h) {
  const left = Math.floor(x / TILE_SIZE);
  const right = Math.floor((x + w - 1) / TILE_SIZE);
  const top = Math.floor(y / TILE_SIZE);
  const bottom = Math.floor((y + h - 1) / TILE_SIZE);

  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (isSolid(getTile(tx, ty))) {
        return true;
      }
    }
  }
  return false;
}

function updatePlayer() {
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const jump = keys.has(' ') || keys.has('w') || keys.has('arrowup');

  player.vx = 0;
  if (left) player.vx -= MOVE_SPEED;
  if (right) player.vx += MOVE_SPEED;

  if (jump && player.onGround) {
    player.vy = JUMP_SPEED;
    player.onGround = false;
  }

  player.vy += GRAVITY;

  let nextX = player.x + player.vx;
  if (!collides(nextX, player.y, player.w, player.h)) {
    player.x = nextX;
  } else {
    while (!collides(player.x + Math.sign(player.vx), player.y, player.w, player.h)) {
      player.x += Math.sign(player.vx);
    }
    player.vx = 0;
  }

  let nextY = player.y + player.vy;
  if (!collides(player.x, nextY, player.w, player.h)) {
    player.y = nextY;
    player.onGround = false;
  } else {
    const step = Math.sign(player.vy);
    while (!collides(player.x, player.y + step, player.w, player.h)) {
      player.y += step;
    }
    if (player.vy > 0) {
      player.onGround = true;
    }
    player.vy = 0;
  }

  player.x = Math.max(0, Math.min(player.x, WORLD_COLS * TILE_SIZE - player.w));
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#7bc8ff');
  gradient.addColorStop(1, '#b7e4ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawWorld() {
  const firstCol = Math.floor(cameraX / TILE_SIZE);
  const lastCol = Math.ceil((cameraX + canvas.width) / TILE_SIZE);
  const firstRow = Math.floor(cameraY / TILE_SIZE);
  const lastRow = Math.ceil((cameraY + canvas.height) / TILE_SIZE);

  for (let y = firstRow; y <= lastRow; y++) {
    for (let x = firstCol; x <= lastCol; x++) {
      const tile = getTile(x, y);
      if (tile === TILE.SKY) continue;
      const screenX = x * TILE_SIZE - cameraX;
      const screenY = y * TILE_SIZE - cameraY;
      ctx.fillStyle = tileColors[tile] ?? '#ff00ff';
      ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.strokeRect(screenX + 0.5, screenY + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }
  }
}

function drawPlayer() {
  ctx.fillStyle = '#f3d7b6';
  ctx.fillRect(player.x - cameraX, player.y - cameraY, player.w, player.h);
  ctx.fillStyle = '#2f4f9f';
  ctx.fillRect(player.x - cameraX, player.y - cameraY + 18, player.w, 16);
}

function updateCamera() {
  cameraX = player.x - canvas.width / 2 + player.w / 2;
  cameraY = player.y - canvas.height / 2 + player.h / 2;

  cameraX = Math.max(0, Math.min(cameraX, WORLD_COLS * TILE_SIZE - canvas.width));
  cameraY = Math.max(0, Math.min(cameraY, WORLD_ROWS * TILE_SIZE - canvas.height));
}

function drawCrosshair() {
  const playerX = player.x + player.w / 2 - cameraX;
  const playerY = player.y + player.h / 2 - cameraY;
  ctx.beginPath();
  ctx.arc(playerX, playerY, REACH_RADIUS * TILE_SIZE, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.stroke();
}

function frame() {
  updatePlayer();
  updateCamera();

  drawBackground();
  drawWorld();
  drawPlayer();
  drawCrosshair();

  statusLabel.textContent = `Bloques en mochila: ${blocks}`;

  requestAnimationFrame(frame);
}

frame();
