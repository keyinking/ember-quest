import { createDungeonState, clamp, distance, normalizeVector } from '../systems/dungeon-rules.js';

const WIDTH = 960;
const HEIGHT = 540;

export function createDungeonController({ document: documentRef, window: windowRef }) {
  const $ = id => documentRef.getElementById(id);
  const canvas = $('dungeonCanvas');
  const context = canvas?.getContext('2d');
  const keys = new Set();
  let state = null;
  let frame = 0;
  let previousTime = 0;
  let joystick = { x: 0, y: 0 };
  let joystickPointer = null;
  let opened = false;

  function setStatus(message) {
    if ($('dungeonStatus')) $('dungeonStatus').textContent = message;
    if (state) state.lastAction = message;
  }

  function updateHud() {
    if (!state) return;
    $('dungeonHp').textContent = Math.ceil(state.player.hp) + ' / ' + state.player.maxHp;
    $('dungeonHpFill').style.width = (state.player.hp / state.player.maxHp * 100) + '%';
    $('dungeonKills').textContent = state.kills + ' / 3';
    $('dungeonWave').textContent = state.wave === 1 ? '地牢入口' : state.wave === 2 ? '骨骸回廊' : '守卫大厅';
  }

  function spawnEnemy() {
    const boss = state.kills >= 2;
    state.wave = boss ? 3 : state.kills + 1;
    state.enemy = boss
      ? { x: 735, y: 270, hp: 112, maxHp: 112, speed: 0.62, cooldown: 0.5, kind: '地牢守卫', boss: true, hitFlash: 0 }
      : { x: 735, y: 270, hp: 42 + state.kills * 8, maxHp: 42 + state.kills * 8, speed: 0.78 + state.kills * 0.08, cooldown: 0.7, kind: state.kills === 1 ? '骸骨猎犬' : '骷髅战士', boss: false, hitFlash: 0 };
    setStatus(boss ? '警告：地牢守卫苏醒了！' : state.enemy.kind + '挡住了去路');
    updateHud();
  }

  function start() {
    stopLoop();
    state = createDungeonState();
    opened = true;
    $('dungeonIntro').hidden = true;
    $('dungeonGamePanel').hidden = false;
    $('dungeonResult').hidden = true;
    joystick = { x: 0, y: 0 };
    keys.clear();
    updateHud();
    setStatus(state.status);
    previousTime = 0;
    frame = windowRef.requestAnimationFrame(tick);
  }

  function open() {
    opened = true;
    $('gameTop').hidden = true;
    if (!state || state.finished) {
      $('dungeonIntro').hidden = false;
      $('dungeonGamePanel').hidden = true;
    }
  }

  function stopLoop() {
    if (frame) windowRef.cancelAnimationFrame(frame);
    frame = 0;
  }

  function stop() {
    stopLoop();
    opened = false;
    keys.clear();
    joystick = { x: 0, y: 0 };
    state = null;
    if ($('dungeonIntro')) $('dungeonIntro').hidden = false;
    if ($('dungeonGamePanel')) $('dungeonGamePanel').hidden = true;
    if ($('gameTop')) $('gameTop').hidden = false;
  }

  function attack() {
    if (!state || state.finished || !state.enemy || state.player.attackCooldown > 0) return;
    state.player.attackCooldown = 0.34;
    state.player.swingTime = 0.22;
    const target = state.enemy;
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const range = target.boss ? 112 : 98;
    const inFront = dx * state.player.facingX + dy * state.player.facingY > -18;
    if (distance(state.player, target) <= range && inFront) {
      target.hp -= target.boss ? 17 : 22;
      target.hitFlash = 0.16;
      setStatus('长剑命中 ' + target.kind + '，造成伤害');
      if (target.hp <= 0) {
        state.kills += 1;
        if (state.kills >= 3) finish(true);
        else {
          state.enemy = null;
          state.spawnDelay = 0.85;
          setStatus('击败敌人！前方出现新的脚步声……');
        }
      }
    } else {
      setStatus('挥剑落空，调整距离后再攻击');
    }
    updateHud();
  }

  function dodge() {
    if (!state || state.finished || state.player.dodgeTime > 0) return;
    const direction = normalizeVector(joystick.x || state.player.facingX, joystick.y || state.player.facingY);
    state.player.x = clamp(state.player.x + direction.x * 44, 34, WIDTH - 34);
    state.player.y = clamp(state.player.y + direction.y * 44, 34, HEIGHT - 34);
    state.player.dodgeTime = 0.28;
    state.player.invulnerable = 0.48;
    setStatus('翻滚闪避：短暂无敌');
  }

  function finish(won) {
    state.finished = true;
    state.won = won;
    stopLoop();
    $('dungeonResult').hidden = false;
    $('dungeonResultTitle').textContent = won ? '地牢守卫已击败' : '冒险结束';
    $('dungeonResultText').textContent = won
      ? '你击败了三波敌人，清理了地牢入口。本次动作地牢挑战完成。'
      : '你击败了 ' + state.kills + ' 名敌人。可以重新进入地牢挑战。';
    setStatus(won ? '胜利：地牢暂时恢复平静' : '倒下了：地牢挑战结束');
  }

  function update(delta) {
    if (!state || state.finished) return;
    const player = state.player;
    player.attackCooldown = Math.max(0, player.attackCooldown - delta);
    player.swingTime = Math.max(0, player.swingTime - delta);
    player.dodgeTime = Math.max(0, player.dodgeTime - delta);
    player.invulnerable = Math.max(0, player.invulnerable - delta);
    if (state.enemy) {
      state.enemy.cooldown = Math.max(0, state.enemy.cooldown - delta);
      state.enemy.hitFlash = Math.max(0, state.enemy.hitFlash - delta);
    }
    state.elapsed += delta;

    let x = joystick.x;
    let y = joystick.y;
    if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) x += 1;
    if (keys.has('ArrowUp') || keys.has('w')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) y += 1;
    const movement = normalizeVector(x, y);
    if (Math.abs(movement.x) + Math.abs(movement.y) > 0.01) {
      const speed = player.dodgeTime > 0 ? 8.5 : 3.35;
      player.x = clamp(player.x + movement.x * speed * delta * 60, 30, WIDTH - 30);
      player.y = clamp(player.y + movement.y * speed * delta * 60, 30, HEIGHT - 30);
      player.facingX = movement.x;
      player.facingY = movement.y;
    }

    if (state.enemy) {
      const enemy = state.enemy;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const gap = Math.hypot(dx, dy) || 1;
      if (gap > 42) {
        enemy.x += dx / gap * enemy.speed * delta * 60;
        enemy.y += dy / gap * enemy.speed * delta * 60;
      } else if (enemy.cooldown <= 0) {
        enemy.cooldown = enemy.boss ? 0.85 : 1.15;
        if (player.invulnerable <= 0) {
          player.hp = Math.max(0, player.hp - (enemy.boss ? 14 : 8));
          setStatus(enemy.kind + '击中了你');
          updateHud();
          if (player.hp <= 0) finish(false);
        } else {
          setStatus('成功闪避敌人的攻击');
        }
      }
    } else if (state.spawnDelay > 0) {
      state.spawnDelay -= delta;
      if (state.spawnDelay <= 0) spawnEnemy();
    }
    canvas.setAttribute('data-player-x', String(Math.round(player.x)));
    canvas.setAttribute('data-player-y', String(Math.round(player.y)));
  }

  function drawFloor() {
    const ctx = context;
    ctx.fillStyle = '#171923';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let y = 18; y < HEIGHT; y += 48) {
      for (let x = 18; x < WIDTH; x += 48) {
        ctx.fillStyle = ((x / 48 + y / 48) % 2) ? '#20232d' : '#1c2029';
        ctx.fillRect(x, y, 46, 46);
        ctx.strokeStyle = '#34313a';
        ctx.strokeRect(x + 0.5, y + 0.5, 45, 45);
      }
    }
    ctx.fillStyle = '#3c2b2b';
    ctx.fillRect(0, 0, WIDTH, 18);
    ctx.fillRect(0, HEIGHT - 18, WIDTH, 18);
    ctx.fillRect(0, 0, 18, HEIGHT);
    ctx.fillRect(WIDTH - 18, 0, 18, HEIGHT);
    for (const torch of [{ x: 62, y: 62 }, { x: 898, y: 62 }, { x: 62, y: 478 }, { x: 898, y: 478 }]) {
      ctx.fillStyle = '#8b4a2d';
      ctx.fillRect(torch.x - 5, torch.y, 10, 24);
      ctx.fillStyle = '#ffb34e';
      ctx.fillRect(torch.x - 4, torch.y - 12, 8, 12);
      ctx.fillStyle = 'rgba(255, 155, 55, .13)';
      ctx.beginPath();
      ctx.arc(torch.x, torch.y - 3, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCharacter(entity, player = false) {
    const ctx = context;
    const x = Math.round(entity.x);
    const y = Math.round(entity.y);
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 17, player ? 19 : entity.boss ? 27 : 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player) {
      ctx.fillStyle = entity.invulnerable > 0 ? '#a7d9ff' : '#d9d5d1';
      ctx.fillRect(x - 11, y - 22, 22, 34);
      ctx.fillStyle = '#8c3d31';
      ctx.fillRect(x - 13, y - 18, 26, 12);
      ctx.fillStyle = '#e9b46c';
      ctx.fillRect(x - 8, y - 34, 16, 15);
      ctx.fillStyle = '#d8dce2';
      ctx.fillRect(x - 10, y - 38, 20, 7);
      ctx.fillStyle = '#e7e3dc';
      ctx.fillRect(x + entity.facingX * 14 - 2, y - 17 + entity.facingY * 10, 5, 29);
      if (entity.swingTime > 0) {
        ctx.strokeStyle = '#fff0b0';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(x + entity.facingX * 22, y - 5 + entity.facingY * 12, 34, -1.1, 1.1);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = entity.hitFlash > 0 ? '#fff' : entity.boss ? '#633f5e' : '#777d83';
      ctx.fillRect(x - (entity.boss ? 22 : 15), y - (entity.boss ? 35 : 25), entity.boss ? 44 : 30, entity.boss ? 52 : 42);
      ctx.fillStyle = '#c6c2b9';
      ctx.fillRect(x - 14, y - (entity.boss ? 42 : 32), 28, 18);
      ctx.fillStyle = '#ff684e';
      ctx.fillRect(x - 9, y - (entity.boss ? 36 : 26), 5, 4);
      ctx.fillRect(x + 4, y - (entity.boss ? 36 : 26), 5, 4);
      ctx.fillStyle = '#51464f';
      ctx.fillRect(x - 19, y + 8, 12, 13);
      ctx.fillRect(x + 7, y + 8, 12, 13);
      const barWidth = entity.boss ? 76 : 54;
      ctx.fillStyle = '#2b1c25';
      ctx.fillRect(x - barWidth / 2, y - (entity.boss ? 57 : 45), barWidth, 6);
      ctx.fillStyle = '#e85c55';
      ctx.fillRect(x - barWidth / 2, y - (entity.boss ? 57 : 45), barWidth * Math.max(0, entity.hp / entity.maxHp), 6);
    }
  }

  function draw() {
    if (!context || !state) return;
    drawFloor();
    if (state.enemy) drawCharacter(state.enemy);
    drawCharacter(state.player, true);
    context.fillStyle = '#e8d7b2';
    context.font = '16px sans-serif';
    context.fillText(state.enemy ? state.enemy.kind : '道路暂时安全', 30, 42);
    context.fillStyle = 'rgba(10,12,18,.65)';
    context.fillRect(20, HEIGHT - 48, 300, 28);
    context.fillStyle = '#d8c6a5';
    context.font = '13px sans-serif';
    context.fillText('WASD / 方向键移动    空格攻击    Shift 翻滚', 32, HEIGHT - 29);
  }

  function tick(time) {
    if (!state || state.finished || !opened) return;
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 0.016;
    previousTime = time;
    update(delta);
    draw();
    frame = windowRef.requestAnimationFrame(tick);
  }

  function handleKeyDown(event) {
    if (!opened || !state || state.finished) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Shift'].includes(key)) event.preventDefault();
    keys.add(key);
    if (key === ' ' && !event.repeat) attack();
    if (key === 'Shift' && !event.repeat) dodge();
  }

  function handleKeyUp(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  }

  function updateJoystick(event) {
    const rect = $('dungeonJoystick').getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = (event.clientX - centerX) / (rect.width * 0.36);
    const dy = (event.clientY - centerY) / (rect.height * 0.36);
    joystick = normalizeVector(clamp(dx, -1, 1), clamp(dy, -1, 1));
    const knob = $('dungeonJoystick').querySelector('span');
    knob.style.transform = 'translate(' + (joystick.x * 25) + 'px,' + (joystick.y * 25) + 'px)';
  }

  function bindControls() {
    documentRef.addEventListener('keydown', handleKeyDown);
    documentRef.addEventListener('keyup', handleKeyUp);
    const pad = $('dungeonJoystick');
    pad.addEventListener('pointerdown', event => {
      joystickPointer = event.pointerId;
      pad.setPointerCapture(event.pointerId);
      updateJoystick(event);
    });
    pad.addEventListener('pointermove', event => {
      if (joystickPointer === event.pointerId) updateJoystick(event);
    });
    const release = event => {
      if (joystickPointer !== event.pointerId) return;
      joystickPointer = null;
      joystick = { x: 0, y: 0 };
      pad.querySelector('span').style.transform = 'translate(0,0)';
    };
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', release);
    windowRef.addEventListener('blur', () => { keys.clear(); joystick = { x: 0, y: 0 }; });
  }

  bindControls();
  return Object.freeze({ open, start, stop, attack, dodge });
}
