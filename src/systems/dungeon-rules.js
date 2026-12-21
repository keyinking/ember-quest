export function createDungeonState() {
  return {
    player: { x: 150, y: 270, hp: 100, maxHp: 100, facingX: 1, facingY: 0, attackCooldown: 0, dodgeTime: 0, invulnerable: 0, swingTime: 0 },
    enemy: { x: 470, y: 270, hp: 38, maxHp: 38, speed: 0.72, cooldown: 0, kind: '骷髅战士', boss: false, hitFlash: 0 },
    kills: 0,
    wave: 1,
    spawnDelay: 0,
    enemyAttackFlash: 0,
    status: '地牢入口：骷髅战士出现了',
    lastAction: '准备战斗',
    finished: false,
    won: false,
    elapsed: 0
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalizeVector(x, y) {
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}
