import { createDungeonState, clamp, distance, normalizeVector } from '../systems/dungeon-rules.js';

const WIDTH = 960;
const HEIGHT = 540;

export function createDungeonController({ document: documentRef, window: windowRef }) {
  const $ = id => documentRef.getElementById(id);
  const canvas = $('dungeonCanvas');
  const context = canvas?.getContext('2d');
  const spriteSheet = new windowRef.Image();
  spriteSheet.src = './assets/characters/character-sprite.svg';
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
    $('dungeonWave').textContent = ['地牢入口', '骨骸回廊', '失落宝库', '守卫大厅'][state.roomIndex] || '地牢入口';
    $('dungeonGold').textContent = String(state.gold);
  }

  function spawnEnemy() {
    const room = state.roomIndex;
    const enemies = [
      { x: 735, y: 270, hp: 42, maxHp: 42, speed: 0.78, cooldown: 0.7, kind: '骷髅战士', boss: false, hitFlash: 0 },
      { x: 735, y: 270, hp: 58, maxHp: 58, speed: 1.05, cooldown: 0.55, kind: '骸骨猎犬', boss: false, hitFlash: 0 },
      null,
      { x: 735, y: 270, hp: 132, maxHp: 132, speed: 0.62, cooldown: 0.5, kind: '地牢守卫', boss: true, hitFlash: 0 }
    ];
    state.enemy = enemies[room];
    state.wave = room + 1;
    state.roomCleared = false;
    $('dungeonDoor').hidden = true;
    $('dungeonTreasure').hidden = room !== 2;
    if (room === 2) {
      state.roomCleared = true;
      $('dungeonTreasure').hidden = false;
      setStatus('发现一座尘封宝箱。选择一项奖励后继续深入。');
    } else {
      setStatus(room === 3 ? '警告：地牢守卫苏醒了！' : state.enemy.kind + '挡住了去路');
    }
    updateHud();
  }

  function enterNextRoom() {
    if (!state || state.finished || !state.roomCleared || state.roomIndex >= 3) return;
    if (state.roomIndex === 2 && !state.treasureClaimed) {
      setStatus('请先选择一项宝箱奖励，再继续前进。');
      return;
    }
    state.roomIndex += 1;
    state.player.x = 130;
    state.player.y = 270;
    state.player.facingX = 1;
    state.player.facingY = 0;
    $('dungeonTreasure').hidden = true;
    $('dungeonDoor').hidden = true;
    spawnEnemy();
    draw();
  }

  function chooseTreasure(choice) {
    if (!state || state.roomIndex !== 2 || state.treasureClaimed) return;
    state.treasureClaimed = true;
    if (choice === 'heal') {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
      state.gold += 15;
      setStatus('宝箱奖励：恢复 35 点生命，并获得 15 枚金币');
    } else {
      state.weaponDamage += 8;
      state.gold += 10;
      setStatus('宝箱奖励：长剑伤害永久提高 8 点，并获得 10 枚金币');
    }
    $('dungeonTreasure').hidden = true;
    $('dungeonDoor').hidden = false;
    updateHud();
  }

  function start() {
    stopLoop();
    state = createDungeonState();
    opened = true;
    $('dungeonIntro').hidden = true;
    $('dungeonGamePanel').hidden = false;
    $('dungeonResult').hidden = true;
    $('dungeonDoor').hidden = true;
    $('dungeonTreasure').hidden = true;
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
    if (state && !state.finished) {
      $('dungeonIntro').hidden = true;
      $('dungeonGamePanel').hidden = false;
      $('dungeonResult').hidden = true;
      previousTime = 0;
      updateHud();
      draw();
      frame = windowRef.requestAnimationFrame(tick);
    } else {
      if (state?.finished) state = null;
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
    joystickPointer = null;
    if (state?.finished) state = null;
    if ($('dungeonIntro')) $('dungeonIntro').hidden = !state;
    if ($('dungeonGamePanel')) $('dungeonGamePanel').hidden = Boolean(state);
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
      target.hp -= state.weaponDamage;
      target.hitFlash = 0.16;
      setStatus('长剑命中 ' + target.kind + '，造成伤害');
      if (target.hp <= 0) {
        if (target.boss) {
          state.kills = 3;
          finish(true);
        } else {
          state.kills += 1;
          state.enemy = null;
          state.roomCleared = true;
          $('dungeonDoor').hidden = false;
          setStatus('击败敌人！出口已经开启，前往下一间房。');
        }
      }
    } else {
      setStatus('挥剑落空，调整距离后再攻击');
    }
    updateHud();
  }

  function dodge() {
    if (!state || state.finished || state.player.dodgeTime > 0) return;
    const hasJoystickDirection = Math.hypot(joystick.x, joystick.y) > 0.1;
    const direction = hasJoystickDirection
      ? normalizeVector(joystick.x, joystick.y)
      : normalizeVector(state.player.facingX, state.player.facingY);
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
    $('dungeonDoor').hidden = true;
    $('dungeonTreasure').hidden = true;
    $('dungeonResult').hidden = false;
    $('dungeonResultTitle').textContent = won ? '地牢守卫已击败' : '冒险结束';
    $('dungeonResultText').textContent = won
      ? '你击败了三波敌人，清理了地牢入口。本次动作地牢挑战完成。'
      : '你击败了 ' + state.kills + ' 名敌人，收集了 ' + state.gold + ' 枚金币。可以重新进入地牢挑战。';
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
    }
    canvas.setAttribute('data-player-x', String(Math.round(player.x)));
    canvas.setAttribute('data-player-y', String(Math.round(player.y)));
    canvas.setAttribute('data-enemy-x', state.enemy ? String(Math.round(state.enemy.x)) : '');
    canvas.setAttribute('data-enemy-y', state.enemy ? String(Math.round(state.enemy.y)) : '');
  }

  function drawFloor() {
    const ctx = context;
    const palettes = [
      ['#171923', '#20232d', '#1c2029'],
      ['#211b1d', '#302326', '#282024'],
      ['#1c1a25', '#292537', '#22202e'],
      ['#211923', '#35212a', '#2b1e28']
    ];
    const palette = palettes[state?.roomIndex || 0];
    ctx.fillStyle = palette[0];
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let y = 18; y < HEIGHT; y += 48) {
      for (let x = 18; x < WIDTH; x += 48) {
        ctx.fillStyle = ((x / 48 + y / 48) % 2) ? palette[1] : palette[2];
        ctx.fillRect(x, y, 46, 46);
        ctx.strokeStyle = '#34313a';
        ctx.strokeRect(x + 0.5, y + 0.5, 45, 45);
      }
    }
    ctx.fillStyle = state?.roomIndex === 2 ? '#66502d' : '#3c2b2b';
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
    ctx.ellipse(x, y + 17, player ? 19 : entity.boss ? 30 : 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spriteSheet.complete && spriteSheet.naturalWidth > 0) {
      const sprite = player
        ? { x: 0, y: 0 }
        : entity.boss
          ? { x: 280, y: 140 }
          : entity.kind === '骸骨猎犬'
            ? { x: 0, y: 140 }
            : { x: 140, y: 140 };
      const size = entity.boss ? 154 : player ? 126 : 118;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (!player && entity.hitFlash > 0) ctx.globalAlpha = 0.78;
      ctx.drawImage(spriteSheet, sprite.x, sprite.y, 140, 140, x - size / 2, y - size + 18, size, size);
      ctx.restore();

      if (player && entity.swingTime > 0) {
        ctx.strokeStyle = '#fff0b0';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(x + entity.facingX * 22, y - 5 + entity.facingY * 12, 38, -1.1, 1.1);
        ctx.stroke();
      }
      if (!player) {
        const barWidth = entity.boss ? 88 : 58;
        const barY = y - (entity.boss ? 83 : 68);
        ctx.fillStyle = '#2b1c25';
        ctx.fillRect(x - barWidth / 2, barY, barWidth, 7);
        ctx.fillStyle = '#e85c55';
        ctx.fillRect(x - barWidth / 2, barY, barWidth * Math.max(0, entity.hp / entity.maxHp), 7);
        ctx.strokeStyle = '#d9c19a';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - barWidth / 2, barY, barWidth, 7);
      }
      return;
    }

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
    context.fillText(state.enemy ? state.enemy.kind : state.roomIndex === 2 ? '失落宝库' : '道路暂时安全', 30, 42);
    context.fillStyle = '#d6c19b';
    context.font = '14px sans-serif';
    context.fillText('房间 ' + (state.roomIndex + 1) + ' / 4', WIDTH - 120, 42);
    if (state.roomCleared && state.roomIndex !== 3) {
      context.fillStyle = 'rgba(214,166,91,.9)';
      context.fillRect(WIDTH - 96, HEIGHT / 2 - 32, 58, 64);
      context.fillStyle = '#211923';
      context.font = '12px sans-serif';
      context.fillText('出口', WIDTH - 87, HEIGHT / 2 + 5);
    }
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
    const interactiveTarget = event.target?.closest?.('button, input, textarea, select, [contenteditable="true"]');
    if (interactiveTarget && key === ' ') return;
    if (!interactiveTarget && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) event.preventDefault();
    keys.add(key);
    if (key === ' ' && !event.repeat) attack();
    if (key === 'Shift' && !event.repeat) dodge();
    if (key === 'e' && !event.repeat && state.roomCleared) enterNextRoom();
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

  $('dungeonDoor').addEventListener('click', enterNextRoom);
  $('dungeonTreasureHeal').addEventListener('click', () => chooseTreasure('heal'));
  $('dungeonTreasureWeapon').addEventListener('click', () => chooseTreasure('weapon'));

  bindControls();
  return Object.freeze({ open, start, stop, attack, dodge, enterNextRoom });
}
