export function createDungeonState() {
  return {
    player: { x: 150, y: 270, hp: 100, maxHp: 100, facingX: 1, facingY: 0, attackCooldown: 0, dodgeTime: 0, invulnerable: 0, swingTime: 0 },
    enemy: { x: 470, y: 270, hp: 42, maxHp: 42, speed: 0.78, cooldown: 0.7, kind: '骷髅战士', boss: false, hitFlash: 0 },
    kills: 0,
    gold: 0,
    weaponDamage: 22,
    roomIndex: 0,
    roomCleared: false,
    treasureClaimed: false,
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
