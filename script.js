const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLabel = document.getElementById('status');
const hotbarContainer = document.getElementById('hotbar');

const TILE_SIZE = 24;
const WORLD_COLS = 260;
const WORLD_ROWS = 80;
const GRAVITY = 0.45;
const MOVE_SPEED = 2.8;
const JUMP_SPEED = -9.5;
const REACH_RADIUS = 6;

const TILE = {
  SKY: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  SAND: 6,
};

const tileInfo = {
  [TILE.GRASS]: { color: '#3ea63e', hp: 1, drop: TILE.DIRT, name: 'Tierra' },
  [TILE.DIRT]: { color: '#8b5a2b', hp: 1, drop: TILE.DIRT, name: 'Tierra' },
  [TILE.STONE]: { color: '#808890', hp: 2, drop: TILE.STONE, name: 'Piedra' },
  [TILE.WOOD]: { color: '#7a4a26', hp: 2, drop: TILE.WOOD, name: 'Madera' },
  [TILE.LEAVES]: { color: '#4ea64e', hp: 1, drop: TILE.LEAVES, name: 'Hojas' },
  [TILE.SAND]: { color: '#d5bc75', hp: 1, drop: TILE.SAND, name: 'Arena' },
};

const placeableTiles = [TILE.DIRT, TILE.STONE, TILE.WOOD, TILE.SAND, TILE.LEAVES];

const world = Array.from({ length: WORLD_ROWS }, () => Array(WORLD_COLS).fill(TILE.SKY));
const damageMap = new Map();

const player = {
  x: 40 * TILE_SIZE,
  y: 10 * TILE_SIZE,
  w: 18,
  h: 34,
  vx: 0,
  vy: 0,
  onGround: false,
  health: 100,
  attackCooldown: 0,
  hurtCooldown: 0,
};

const inventory = {
  [TILE.DIRT]: 30,
  [TILE.STONE]: 0,
  [TILE.WOOD]: 0,
  [TILE.SAND]: 0,
  [TILE.LEAVES]: 0,
};

let selectedSlot = 0;
let cameraX = 0;
let cameraY = 0;
let dayTime = 0;
let message = 'Construye tu refugio antes de la noche.';
let messageTime = 260;

const enemies = [];
const keys = new Set();

function worldKey(x, y) {
  return `${x},${y}`;
}

function setupWorld() {
  for (let x = 0; x < WORLD_COLS; x++) {
    const baseSurface = 28 + Math.floor(Math.sin(x * 0.18) * 2 + Math.sin(x * 0.05) * 4);
    const dune = x > 165 ? Math.floor(Math.sin(x * 0.26) * 2 + 2) : 0;
    const surface = baseSurface + dune;

    for (let y = surface; y < WORLD_ROWS; y++) {
      if (x > 170 && y <= surface + 3) {
        world[y][x] = TILE.SAND;
      } else if (y === surface) {
        world[y][x] = TILE.GRASS;
      } else if (y < surface + 5) {
        world[y][x] = TILE.DIRT;
      } else {
        world[y][x] = TILE.STONE;
      }
    }

    if (x % 17 === 0 && x > 8 && x < 155) {
      growTree(x, surface - 1);
    }
  }
}

function growTree(rootX, rootY) {
  const height = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < height; i++) {
    setTile(rootX, rootY - i, TILE.WOOD);
  }

  const topY = rootY - height;
  for (let y = topY - 2; y <= topY + 1; y++) {
    for (let x = rootX - 2; x <= rootX + 2; x++) {
      if (Math.abs(x - rootX) + Math.abs(y - topY) <= 3 && getTile(x, y) === TILE.SKY) {
        setTile(x, y, TILE.LEAVES);
      }
    }
  }
}

setupWorld();
spawnEnemies(5);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);

  if (['1', '2', '3', '4', '5'].includes(key)) {
    selectedSlot = Number(key) - 1;
    updateHotbar();
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('mousedown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((event.clientY - rect.top) / rect.height) * canvas.height;

  const worldX = Math.floor((px + cameraX) / TILE_SIZE);
  const worldY = Math.floor((py + cameraY) / TILE_SIZE);

  if (!isReachable(worldX, worldY)) return;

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

  const info = tileInfo[tile];
  const key = worldKey(x, y);
  const currentDamage = (damageMap.get(key) ?? 0) + 1;

  if (currentDamage >= info.hp) {
    setTile(x, y, TILE.SKY);
    damageMap.delete(key);
    inventory[info.drop] = (inventory[info.drop] ?? 0) + 1;
  } else {
    damageMap.set(key, currentDamage);
  }
}

function getSelectedTile() {
  return placeableTiles[selectedSlot];
}

function placeTile(x, y) {
  const tileToPlace = getSelectedTile();
  if ((inventory[tileToPlace] ?? 0) <= 0) return;
  if (getTile(x, y) !== TILE.SKY) return;

  const overlapWithPlayer =
    x * TILE_SIZE < player.x + player.w &&
    x * TILE_SIZE + TILE_SIZE > player.x &&
    y * TILE_SIZE < player.y + player.h &&
    y * TILE_SIZE + TILE_SIZE > player.y;

  if (overlapWithPlayer) return;

  setTile(x, y, tileToPlace);
  inventory[tileToPlace] -= 1;
}

function isReachable(tileX, tileY) {
  const playerCenterX = player.x + player.w / 2;
  const playerCenterY = player.y + player.h / 2;
  const targetX = tileX * TILE_SIZE + TILE_SIZE / 2;
  const targetY = tileY * TILE_SIZE + TILE_SIZE / 2;
  return Math.hypot(targetX - playerCenterX, targetY - playerCenterY) <= REACH_RADIUS * TILE_SIZE;
}

function collides(x, y, w, h) {
  const left = Math.floor(x / TILE_SIZE);
  const right = Math.floor((x + w - 1) / TILE_SIZE);
  const top = Math.floor(y / TILE_SIZE);
  const bottom = Math.floor((y + h - 1) / TILE_SIZE);

  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (isSolid(getTile(tx, ty))) return true;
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

  const nextX = player.x + player.vx;
  if (!collides(nextX, player.y, player.w, player.h)) {
    player.x = nextX;
  } else {
    player.vx = 0;
  }

  const nextY = player.y + player.vy;
  if (!collides(player.x, nextY, player.w, player.h)) {
    player.y = nextY;
    player.onGround = false;
  } else {
    if (player.vy > 0) player.onGround = true;
    player.vy = 0;
  }

  player.x = Math.max(0, Math.min(player.x, WORLD_COLS * TILE_SIZE - player.w));

  if (player.attackCooldown > 0) player.attackCooldown -= 1;
  if (player.hurtCooldown > 0) player.hurtCooldown -= 1;

  if (keys.has('f') && player.attackCooldown <= 0) {
    attackNearbyEnemies();
    player.attackCooldown = 24;
  }

  if (player.health <= 0) {
    respawnPlayer();
  }
}

function attackNearbyEnemies() {
  const playerCenterX = player.x + player.w / 2;
  const playerCenterY = player.y + player.h / 2;

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const enemyCenterX = enemy.x + enemy.w / 2;
    const enemyCenterY = enemy.y + enemy.h / 2;
    const distance = Math.hypot(enemyCenterX - playerCenterX, enemyCenterY - playerCenterY);

    if (distance <= 60) {
      enemy.hp -= 1;
      enemy.vy = -4;
      enemy.vx = enemyCenterX > playerCenterX ? 2 : -2;
      if (enemy.hp <= 0) {
        enemy.alive = false;
        inventory[TILE.DIRT] += 2;
      }
    }
  }
}

function spawnEnemies(count) {
  for (let i = 0; i < count; i++) {
    const tx = 30 + i * 30 + Math.floor(Math.random() * 10);
    const ty = findSurfaceY(tx) - 1;
    enemies.push({
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      w: 20,
      h: 14,
      vx: Math.random() > 0.5 ? 1 : -1,
      vy: 0,
      hp: 3,
      alive: true,
      jumpCooldown: 80 + Math.floor(Math.random() * 50),
    });
  }
}

function findSurfaceY(x) {
  for (let y = 0; y < WORLD_ROWS; y++) {
    if (getTile(x, y) !== TILE.SKY) return y;
  }
  return WORLD_ROWS - 1;
}

function updateEnemies() {
  if (dayTime > 0.55 && enemies.filter((enemy) => enemy.alive).length < 7) {
    if (Math.random() < 0.004) {
      spawnEnemies(1);
      message = '¡La noche atrae más slimes!';
      messageTime = 160;
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    enemy.vy += GRAVITY;

    const dirToPlayer = Math.sign(player.x - enemy.x);
    if (Math.abs(player.x - enemy.x) < 260) {
      enemy.vx = dirToPlayer * 1.3;
    }

    enemy.jumpCooldown -= 1;
    if (enemy.jumpCooldown <= 0 && Math.abs(player.x - enemy.x) < 180) {
      enemy.vy = -6.8;
      enemy.jumpCooldown = 90 + Math.floor(Math.random() * 60);
    }

    const nextX = enemy.x + enemy.vx;
    if (!collides(nextX, enemy.y, enemy.w, enemy.h)) {
      enemy.x = nextX;
    } else {
      enemy.vx *= -1;
    }

    const nextY = enemy.y + enemy.vy;
    if (!collides(enemy.x, nextY, enemy.w, enemy.h)) {
      enemy.y = nextY;
    } else {
      enemy.vy = 0;
    }

    if (rectIntersect(player, enemy) && player.hurtCooldown <= 0) {
      player.health -= 8;
      player.hurtCooldown = 40;
      message = '¡Un slime te golpeó!';
      messageTime = 80;
    }
  }
}

function rectIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function respawnPlayer() {
  player.x = 40 * TILE_SIZE;
  player.y = 10 * TILE_SIZE;
  player.vx = 0;
  player.vy = 0;
  player.health = 100;
  message = 'Has reaparecido. ¡Construye defensa!';
  messageTime = 220;
}

function updateCamera() {
  cameraX = player.x - canvas.width / 2 + player.w / 2;
  cameraY = player.y - canvas.height / 2 + player.h / 2;

  cameraX = Math.max(0, Math.min(cameraX, WORLD_COLS * TILE_SIZE - canvas.width));
  cameraY = Math.max(0, Math.min(cameraY, WORLD_ROWS * TILE_SIZE - canvas.height));
}

function drawBackground() {
  dayTime = (dayTime + 0.00055) % 1;
  const cycle = (Math.sin(dayTime * Math.PI * 2 - Math.PI / 2) + 1) / 2;

  const topColor = mixColor([16, 30, 70], [125, 200, 255], cycle);
  const bottomColor = mixColor([20, 40, 90], [190, 235, 255], cycle);

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, `rgb(${topColor.join(',')})`);
  gradient.addColorStop(1, `rgb(${bottomColor.join(',')})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (cycle < 0.45) {
    const starAlpha = (0.45 - cycle) / 0.45;
    ctx.fillStyle = `rgba(255,255,230,${0.5 * starAlpha})`;
    for (let i = 0; i < 80; i++) {
      const sx = (i * 137 + 97) % canvas.width;
      const sy = (i * 89 + 43) % (canvas.height * 0.65);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function mixColor(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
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
      const info = tileInfo[tile];
      ctx.fillStyle = info.color;
      ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);

      const dmg = damageMap.get(worldKey(x, y));
      if (dmg) {
        ctx.strokeStyle = `rgba(255,255,255,${0.2 + dmg * 0.2})`;
        ctx.strokeRect(screenX + 2, screenY + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }

      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.strokeRect(screenX + 0.5, screenY + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }
  }
}

function drawPlayer() {
  ctx.fillStyle = player.hurtCooldown > 0 ? '#ffb0b0' : '#f3d7b6';
  ctx.fillRect(player.x - cameraX, player.y - cameraY, player.w, player.h);
  ctx.fillStyle = '#2f4f9f';
  ctx.fillRect(player.x - cameraX, player.y - cameraY + 18, player.w, 16);
}

function drawEnemies() {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const x = enemy.x - cameraX;
    const y = enemy.y - cameraY;
    ctx.fillStyle = '#7cff6f';
    ctx.fillRect(x, y, enemy.w, enemy.h);
    ctx.fillStyle = '#183b13';
    ctx.fillRect(x + 4, y + 4, 3, 3);
    ctx.fillRect(x + enemy.w - 7, y + 4, 3, 3);
  }
}

function drawReachCircle() {
  const playerX = player.x + player.w / 2 - cameraX;
  const playerY = player.y + player.h / 2 - cameraY;
  ctx.beginPath();
  ctx.arc(playerX, playerY, REACH_RADIUS * TILE_SIZE, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();
}

function updateHotbar() {
  hotbarContainer.innerHTML = '';

  placeableTiles.forEach((tile, index) => {
    const item = document.createElement('div');
    item.className = `slot ${index === selectedSlot ? 'selected' : ''}`;
    item.innerHTML = `<span>${index + 1}. ${tileInfo[tile].name}</span><strong>${inventory[tile] ?? 0}</strong>`;
    hotbarContainer.appendChild(item);
  });
}

function updateStatus() {
  const aliveEnemies = enemies.filter((enemy) => enemy.alive).length;
  const clock = dayTime < 0.5 ? '☀️ Día' : '🌙 Noche';
  const hp = Math.max(0, player.health);
  statusLabel.textContent = `${clock} | Vida: ${hp}/100 | Slimes: ${aliveEnemies} | ${message}`;

  if (messageTime > 0) {
    messageTime -= 1;
  } else {
    message = 'Recolecta, construye y sobrevive.';
  }
}

function gameLoop() {
  updatePlayer();
  updateEnemies();
  updateCamera();

  drawBackground();
  drawWorld();
  drawEnemies();
  drawPlayer();
  drawReachCircle();

  updateHotbar();
  updateStatus();

  requestAnimationFrame(gameLoop);
}

gameLoop();
