/* Combat orchestration controller.
 * Owns battle lifecycle, turn sequencing, and combat presentation callbacks.
 * Rules remain pure functions in systems/combat-rules.js.
 */
export function createCombatController({
  getState,
  getEnemy,
  setEnemy,
  getActiveNode,
  cards,
  heroes,
  enemies,
  acts,
  relics,
  rewardSystem,
  combatRules,
  getUI,
  getById,
  document: documentRef,
  showScreen,
  save,
  finishRouteNode,
  getAscensionEnemyMultiplier = () => 1,
  buildSynergySystem
}) {
  const $ = getById;
  const document = documentRef;
  const {
    shuffleCards,
    drawCards: drawCombatCards,
    planEnemyIntent: planCombatIntent,
    calculateCardDamage,
    applyDamage,
    resolveEnemyTurn
  } = combatRules;

  let logLines = [];
  let cardActionBusy = false;
  let turnResolutionBusy = false;
  let battleFinishing = false;
  const enemyActionClasses = ['enemy-hit', 'enemy-attacking', 'enemy-flurrying', 'enemy-entangling', 'enemy-defending', 'enemy-charging', 'enemy-cursing', 'enemy-defeated'];

  function playEnemyAnimation(className, duration = 720) {
    const fighter = $('enemyFighter');
    if (!fighter) return;
    fighter.classList.remove(...enemyActionClasses.filter(name => name !== 'enemy-defeated'));
    void fighter.offsetWidth;
    fighter.classList.add(className);
    setTimeout(() => fighter.classList.remove(className), duration);
  }

  function finishBattleAfterDeath() {
    if (battleFinishing) return;
    battleFinishing = true;
    const current = state();
    if (current?.combat) {
      current.combat.turnResolution = null;
      current.combat.victoryPending = true;
      save();
    }
    const fighter = $('enemyFighter');
    if (fighter) {
      fighter.classList.remove(...enemyActionClasses.filter(name => name !== 'enemy-defeated'));
      void fighter.offsetWidth;
      fighter.classList.add('enemy-defeated');
    }
    const endTurnButton = $('endTurn');
    if (endTurnButton) endTurnButton.disabled = true;
    const hand = $('hand');
    hand?.querySelectorAll('button, .card').forEach(card => { card.style.pointerEvents = 'none'; });
    setTimeout(() => {
      fighter?.classList.remove('enemy-defeated');
      battleFinishing = false;
      winBattle();
    }, 560);
  }

  function state() {
    return getState();
  }

  function ui() {
    return getUI();
  }

  function resetLog() {
    logLines = [];
  }

  function log(message) {
    logLines.unshift(message);
    ui().renderLog(logLines);
  }

  function planEnemyIntent() {
    return planCombatIntent(getEnemy());
  }

  function chooseEnemy() {
    const activeNode = getActiveNode();
    const floor = activeNode?.floor || 1;
    const actIndex = Math.min(3, Math.floor((floor - 1) / 15));
    const act = acts[actIndex];
    const scale = 1 + actIndex * 0.15;
    const ascensionScale = getAscensionEnemyMultiplier(state()?.ascensionLevel || 0);
    let enemy = activeNode?.type === 'boss'
      ? {
          name: act.boss,
          hp: Math.round((150 + actIndex * 10) * ascensionScale),
          damage: Math.round((12 + actIndex * 2) * ascensionScale),
          kind: act.bossKind,
          behavior: 'boss',
          bossMechanic: act.bossMechanic,
          bossTurn: 0,
          bossPhase: 1
        }
      : enemies[Math.floor(Math.random() * enemies.length)];

    if (activeNode?.type !== 'boss') {
      enemy = {
        ...enemy,
        hp: Math.round(enemy.hp * scale * ascensionScale),
        damage: Math.round(enemy.damage * scale * ascensionScale)
      };
    }
    if (activeNode?.type === 'elite') {
      enemy = {
        ...enemy,
        name: '精英 · ' + enemy.name,
        hp: Math.round(enemy.hp * 1.6),
        damage: Math.round(enemy.damage * 1.3)
      };
    }

    setEnemy({
      ...enemy,
      maxHp: enemy.hp,
      block: 0,
      baseDamage: enemy.damage,
      nextAttackBonus: 0,
      energyPenalty: 0,
      weakenedTurns: 0,
      burn: 0,
      vulnerable: 0
    });
    planEnemyIntent();
  }

  function drawCards(count) {
    drawCombatCards(state().combat, count);
  }

  function effect(message, type = 'damage', target = 'enemyFighter') {
    ui().showEffect(message, type, target);
  }

  function triggerSoulLantern(current) {
    const combat = current?.combat;
    if (current?.hp > 0 || !combat || !current.relics?.includes('soulLantern') || combat.soulLanternUsed) return false;
    current.hp = 1;
    combat.soulLanternUsed = true;
    log('灵魂灯盏：抵挡一次致命伤害，保留 1 点生命。');
    effect('灵魂庇护', 'heal', 'playerArt');
    return true;
  }

  function renderBattle() {
    return ui().renderBattle();
  }

  function inspectPile(type) {
    ui().inspectPile(type);
  }

  function damageEnemy(amount) {
    const enemy = getEnemy();
    const result = applyDamage(enemy, amount);
    if (result.blocked) effect('格挡 ' + result.blocked, 'block', 'enemyFighter');
    if (result.phaseChanged) {
      log(enemy.name + ' 进入第二阶段！攻击强化，行动模式改变。');
      effect('第二阶段', 'phase', 'battleScene');
      ui().playSound('phase');
    }
    if (result.hit) {
      effect('-' + result.hit, 'damage', 'enemyFighter');
      ui().playSound('hit');
      playEnemyAnimation('enemy-hit', 460);
    }
    log('对 ' + enemy.name + ' 造成 ' + result.hit + ' 点伤害。');
    $('enemyHp').textContent = '生命 ' + enemy.hp + '/' + enemy.maxHp;
    $('enemyBar').style.width = Math.max(0, enemy.hp / enemy.maxHp * 100) + '%';
    return result;
  }

  function rollRewardCards(type) {
    return rewardSystem.rollRewardCards(type, state().hero);
  }

  function renderVictoryRewards(payload) {
    const current = state();
    let chosenRewardId = null;
    ui().renderRewards({
      ...payload,
      onChoose: id => {
        // A failed final-victory save leaves the reward screen available for a
        // retry. Retry the completion transaction without granting another card.
        if (chosenRewardId !== null) {
          finishRouteNode();
          return;
        }
        chosenRewardId = id;
        current.deck.push(id);
        current.pendingRewards = null;
        finishRouteNode();
      }
    });
    showScreen('reward');
  }

  function winBattle() {
    battleFinishing = false;
    const current = state();
    if (!current?.combat || current.pendingRewards) return;

    const activeNode = getActiveNode();
    const enemy = getEnemy();
    const { earned, relicDrop, potionDrop } = rewardSystem.applyVictoryRewards(current, activeNode?.type);
    const payload = {
      enemyName: enemy.name,
      earned,
      relicDrop,
      potionDrop,
      cardIds: rollRewardCards(activeNode?.type),
      skipText: activeNode?.type === 'boss'
        ? (activeNode.floor === 60 ? '完成远征' : '进入下一幕')
        : '跳过奖励'
    };
    // applyVictoryRewards ends combat; persist the pending choice at run level so
    // a reload can restore the reward screen without awarding victory again.
    current.pendingRewards = payload;
    save();
    renderVictoryRewards(payload);
  }

  function resumePendingVictory() {
    const current = state();
    if (current?.pendingRewards) {
      renderVictoryRewards(current.pendingRewards);
      return true;
    }
    if (!current?.combat?.victoryPending) return false;
    finishBattleAfterDeath();
    return true;
  }

  function usePotion(index) {
    const current = state();
    const enemy = getEnemy();
    if (battleFinishing || cardActionBusy || !current?.combat || !current.potions?.[index]) return;
    const id = current.potions[index];
    if (id === 'fire') {
      damageEnemy(15);
      log('使用烈焰药水，造成 15 点伤害。');
    } else if (id === 'guard') {
      current.combat.block += 12;
      log('使用磐石药水，获得 12 点格挡。');
    } else if (id === 'heal') {
      const amount = Math.min(12, current.maxHp - current.hp);
      current.hp += amount;
      log('使用生命药水，恢复 ' + amount + ' 点生命。');
    }
    current.potions.splice(index, 1);
    if (enemy.hp <= 0) {
      finishBattleAfterDeath();
      return;
    }
    renderBattle();
    save();
  }

  function beginBattle() {
    battleFinishing = false;
    const current = state();
    chooseEnemy();
    const enemy = getEnemy();
    current.combat = {
      turn: 1,
      energy: 3 + (current.relics.includes('firstLight') ? 1 : 0),
      maxEnergy: 3 + (current.relics.includes('firstLight') ? 1 : 0),
      block: current.relics.includes('ironAnchor') ? 8 : 0,
      draw: shuffleCards([...current.deck]),
      discard: [],
      hand: [],
      passiveUsed: false,
      spellUsed: false,
      attackCount: 0,
      strength: 0,
      counter: 0,
      hunterMarkUsed: false,
      emberPrismUsed: false,
      ironOathUsed: false,
      soulLanternUsed: false
    };
    resetLog();
    drawCards(current.startingHandSize || 5);
    if (current.relics.includes('ashPendant')) drawCards(1);
    showScreen('battle');
    renderBattle();
    log('遭遇 ' + enemy.name + '！' + (
      getActiveNode()?.type === 'elite'
        ? '精英敌人拥有更高生命与攻击力。'
        : getActiveNode()?.type === 'boss'
          ? ({ash_king:'灰烬审判：每轮循环蓄力、攻击与衰弱诅咒。',moon_tree:'月蚀根脉：未被灼烧时会恢复生命；灼烧可阻止再生。',underworld_regent:'亡者敕令：防御时获得重甲与反击，攻击后压制你的能量。',star_titan:'星核过载：蓄力后发动重击，重击结束会暴露核心。'})[enemy.bossMechanic] || '最终守关者现身！'
          : '观察敌人的意图，规划你的出牌顺序。'
    ));
    save();
  }

  function resolveCardPlay(index) {
    const current = state();
    const enemy = getEnemy();
    const combat = current.combat;
    const id = combat.hand[index];
    const card = cards[id];
    if (!card || combat.energy < card.cost) return;

    combat.energy -= card.cost;
    combat.hand.splice(index, 1);
    combat.discard.push(id);
    const { damage: baseDamage, resonance } = calculateCardDamage({
      card,
      hero: current.hero,
      combat
    });
    const synergy = buildSynergySystem?.getCardSynergy({ cardId: id, deck: current.deck, cards, combat }) || {};
    let damage = baseDamage + (synergy.damageBonus || 0);
    if (card.type === '攻击' && current.relics.includes('hunterMark') && !combat.hunterMarkUsed) {
      damage += 6;
      combat.hunterMarkUsed = true;
      log('猎杀号角：本场首次攻击额外造成 6 点伤害。');
    }
    if (synergy.triggered?.length) log('构筑联动：' + synergy.triggered.join('、') + '。');
    if (resonance) {
      combat.spellUsed = true;
      log('余烬共鸣：法术伤害 +2。');
    }
    if (damage) {
      $('battleScene').classList.add('impact-player');
      setTimeout(() => $('battleScene').classList.remove('impact-player'), 320);
      damageEnemy(damage);
      if (card.type === '攻击' && enemy.hp > 0 && enemy.counterDamage > 0) {
        const reflected = Math.min(current.hp, enemy.counterDamage);
        current.hp = Math.max(0, current.hp - enemy.counterDamage);
        enemy.counterDamage = 0;
        log(enemy.name + ' 的守势反击造成 ' + reflected + ' 点伤害。');
        effect('-' + reflected, 'damage', 'playerArt');
        if (current.hp <= 0) triggerSoulLantern(current);
        if (current.hp <= 0) {
          save();
          $('deathStats').textContent = '使用 ' + heroes[current.hero].name + ' 抵达第 ' + current.floor + ' 层 · 击败 ' + current.wins + ' 个敌人';
          showScreen('dead');
          return;
        }
      }
    }
    if (card.burn) {
      let burn = card.burn + (synergy.burnBonus || 0);
      if (current.relics.includes('emberPrism') && !combat.emberPrismUsed) {
        burn += 3;
        combat.emberPrismUsed = true;
        log('余烬棱镜：本回合首次灼烧额外 +3。');
      }
      enemy.burn = (enemy.burn || 0) + burn;
      effect('灼烧 +' + burn, 'magic', 'enemyFighter');
      log('施加 ' + burn + ' 点灼烧。');
    }
    if (card.vulnerable) {
      const vulnerableDuration = card.vulnerable + (synergy.vulnerableBonus || 0);
      enemy.vulnerable = Math.max(enemy.vulnerable || 0, vulnerableDuration);
      effect('易伤', 'magic', 'enemyFighter');
      log('敌人陷入易伤状态。');
    }
    if (card.strength) {
      combat.strength = (combat.strength || 0) + card.strength;
      effect('力量 +' + card.strength, 'buff', 'playerArt');
      log('力量提高 ' + card.strength + ' 点。');
    }
    if (card.counter) {
      combat.counter = Math.max(combat.counter || 0, card.counter + (synergy.counterBonus || 0));
      effect('反击架势', 'buff', 'playerArt');
      log('进入反击架势，反击 ' + combat.counter + ' 点伤害。');
    }
    if (card.type === '攻击') {
      combat.attackCount = (combat.attackCount || 0) + 1;
      if (current.relics.includes('warDrum') && combat.attackCount % 3 === 0) {
        combat.block += 4;
        effect('格挡 +4', 'block', 'playerArt');
        log('战鼓：获得 4 点格挡。');
      }
    }
    if (card.block) {
      let amount = card.block + (synergy.blockBonus || 0);
      if (current.relics.includes('ironOath') && !combat.ironOathUsed) {
        amount += 4;
        combat.ironOathUsed = true;
        log('钢铁誓印：本回合首次格挡额外 +4。');
      }
      if (current.hero === 'knight' && !combat.passiveUsed) {
        amount += 2;
        combat.passiveUsed = true;
        log('坚守：额外获得 2 点格挡。');
      }
      combat.block += amount;
      effect('格挡 +' + amount, 'block', 'playerArt');
      log('获得 ' + amount + ' 点格挡。');
    }
    if (card.heal) {
      const amount = Math.min(card.heal + (synergy.healBonus || 0), current.maxHp - current.hp);
      current.hp += amount;
      effect('+' + amount, 'heal', 'playerArt');
      log('恢复 ' + amount + ' 点生命。');
      if (synergy.healBlockBonus) {
        combat.block += synergy.healBlockBonus;
        effect('格挡 +' + synergy.healBlockBonus, 'block', 'playerArt');
        log('续航 II：获得 ' + synergy.healBlockBonus + ' 点格挡。');
      }
    }
    let drawnCards = 0;
    if (card.draw) {
      const handSizeBeforeDraw = combat.hand.length;
      drawCards(card.draw + (synergy.drawBonus || 0));
      drawnCards = combat.hand.length - handSizeBeforeDraw;
    }
    if (synergy.energyBonus && drawnCards > 0) {
      combat.energy = Math.min(5, combat.energy + synergy.energyBonus);
      combat.maxEnergy = Math.max(combat.maxEnergy || 3, combat.energy);
      log('循环 II：回复 ' + synergy.energyBonus + ' 点能量。');
    }
    (synergy.consumeFlags || []).forEach(flag => {
      if (['synergyCycleUsed', 'cycleEnergyUsed'].includes(flag) && drawnCards === 0) return;
      combat[flag] = true;
    });
    if (enemy.hp <= 0) {
      finishBattleAfterDeath();
      return;
    }
    renderBattle();
    save();
  }

  function playCard(index) {
    const current = state();
    if (battleFinishing || cardActionBusy || !current?.combat) return;
    const combat = current.combat;
    const id = combat.hand[index];
    const card = cards[id];
    if (!card || combat.energy < card.cost) return;

    cardActionBusy = true;
    const element = $('hand').children[index];
    if (element) {
      element.classList.add('selected', 'playing');
      element.style.setProperty('--play-lift', '-26px');
    }
    $('battleScene').classList.add(card.type === '攻击' ? 'player-casting' : 'player-channeling');
    setTimeout(() => {
      try {
        resolveCardPlay(index);
      } finally {
        cardActionBusy = false;
        $('battleScene').classList.remove('player-casting', 'player-channeling');
      }
    }, 210);
  }

  function resolveEndTurn() {
    const current = state();
    const enemy = getEnemy();
    if (!turnResolutionBusy || !current?.combat || !enemy) return;

    const combat = current.combat;
    const transaction = combat.turnResolution;
    if (!transaction || transaction.turn !== combat.turn || transaction.intentType !== enemy.intentType) return;

    const outcome = resolveEnemyTurn({ enemy, combat, playerHp: current.hp });
    current.hp = outcome.playerHp;
    if (current.hp <= 0) triggerSoulLantern(current);

    if (outcome.burnDamage) {
      log('灼烧造成 ' + outcome.burnDamage + ' 点伤害。');
      effect('-' + outcome.burnDamage, 'damage', 'enemyFighter');
      playEnemyAnimation('enemy-hit', 460);
    }
    if (outcome.defeatedByBurn) {
      combat.turnResolution = null;
      finishBattleAfterDeath();
      return;
    }

    if (['attack', 'flurry', 'entangle'].includes(outcome.intent)) {
      if (enemy.behavior === 'boss') ui().playSound('attack');
      const player = document.querySelector('.fighter.player');
      player.classList.remove('player-hit', 'player-guard');
      void player.offsetWidth;
      player.classList.add(outcome.blocked ? 'player-guard' : 'player-hit');
      if (outcome.intent === 'attack') {
        log(enemy.name + ' 发动攻击，造成 ' + outcome.playerDamage + ' 点伤害。');
      } else if (outcome.intent === 'flurry') {
        log(enemy.name + ' 连续扑击两次，共造成 ' + outcome.playerDamage + ' 点伤害。');
      } else {
        log(enemy.name + ' 的根须缠绕造成 ' + outcome.playerDamage + ' 点伤害，并压制你下一回合 1 点能量。');
        effect('能量压制', 'magic', 'playerArt');
      }
      effect(
        outcome.playerDamage > 0 ? '-' + outcome.playerDamage : '格挡 ' + outcome.blocked,
        'playerArt',
        outcome.playerDamage > 0 ? 'damage' : 'blocked'
      );
      if (outcome.blocked > 0 && outcome.playerDamage > 0) {
        effect('格挡 ' + outcome.blocked, 'playerArt', 'blocked');
      }
    } else if (outcome.intent === 'defend') {
      if (enemy.behavior === 'boss') ui().playSound('guard');
      log(enemy.name + ' 采取防御，获得 ' + outcome.defenseGain + ' 点格挡。');
      effect('格挡 +' + outcome.defenseGain, 'blocked', 'enemyFighter');
    } else if (outcome.intent === 'charge') {
      log(enemy.name + ' 正在蓄力，下一次攻击伤害提高 ' + outcome.chargeGain + ' 点。');
      effect('蓄力', 'buff', 'enemyFighter');
    } else if (outcome.intent === 'hex') {
      log(enemy.name + ' 施放衰弱诅咒：你下一回合造成的伤害降低 25%。');
      effect('衰弱诅咒', 'magic', 'playerArt');
    }

    if (outcome.counter) {
      log('反击造成 ' + outcome.counter.hit + ' 点伤害。');
      if (outcome.counter.blocked) effect('格挡 ' + outcome.counter.blocked, 'block', 'enemyFighter');
      if (outcome.counter.hit) effect('-' + outcome.counter.hit, 'damage', 'enemyFighter');
    }

    if (enemy.behavior === 'boss' && enemy.bossMechanic === 'moon_tree' && enemy.bossRegenerated > 0) log('月蚀根脉：未受到灼烧压制，恢复 ' + enemy.bossRegenerated + ' 点生命。');
    if (enemy.behavior === 'boss' && enemy.bossMechanic === 'underworld_regent' && enemy.bossSuppressedEnergy) log('亡者敕令：下回合能量 -1。');
    if (enemy.behavior === 'boss' && enemy.bossMechanic === 'star_titan' && enemy.intentType === 'attack' && enemy.vulnerable > 0) log('星核过载结束，核心暴露：星陨巨像陷入易伤。');

    // Resolve player death before a counter-kill victory. If both sides reach
    // zero in the same enemy-turn transaction, the player's defeat takes priority.
    if (current.hp <= 0) {
      combat.turnResolution = null;
      save();
      $('deathStats').textContent = '使用 ' + heroes[current.hero].name + ' 抵达第 ' + current.floor + ' 层 · 击败 ' + current.wins + ' 个敌人';
      showScreen('dead');
      return;
    }
    if (outcome.defeated) {
      combat.turnResolution = null;
      finishBattleAfterDeath();
      return;
    }

    combat.discard.push(...combat.hand);
    combat.hand = [];
    combat.block = 0;
    log('回合结束：未保留的格挡已清除。');
    combat.turn++;
    combat.energy = Math.max(1, 3 - (combat.energyPenalty || 0));
    combat.maxEnergy = combat.energy;
    if (combat.energyPenalty) log('根须缠绕：本回合能量减少 ' + combat.energyPenalty + ' 点。');
    combat.energyPenalty = 0;
    if (combat.weakenedTurns > 0 && !outcome.hexApplied) combat.weakenedTurns--;
    combat.passiveUsed = false;
    combat.spellUsed = false;
    combat.counter = 0;
    combat.synergyCycleUsed = false;
    combat.powerSurgeUsed = false;
    combat.burnEruptionUsed = false;
    combat.bulwarkPulseUsed = false;
    combat.counterMasteryUsed = false;
    combat.cycleEnergyUsed = false;
    combat.sustainWardUsed = false;
    combat.hexAmplifiedUsed = false;
    combat.emberPrismUsed = false;
    combat.ironOathUsed = false;
    drawCards(5);
    planEnemyIntent();
    combat.turnResolution = null;
    renderBattle();
    save();
  }

  function runEnemyTurn() {
    const current = state();
    const enemy = getEnemy();
    if (battleFinishing || cardActionBusy || turnResolutionBusy || !current?.combat || !enemy || enemy.hp <= 0) return false;

    const combat = current.combat;
    if (!combat.turnResolution) {
      combat.turnResolution = { turn: combat.turn, intentType: enemy.intentType };
      save();
    }
    if (combat.turnResolution.turn !== combat.turn || combat.turnResolution.intentType !== enemy.intentType) return false;

    // Persist the intent before its presentation starts. A reload can resume this
    // exact transaction instead of replaying an already committed enemy action.
    turnResolutionBusy = true;
    cardActionBusy = true;
    const actionClass = ({
      attack: 'enemy-attacking',
      flurry: 'enemy-flurrying',
      entangle: 'enemy-entangling',
      defend: 'enemy-defending',
      charge: 'enemy-charging',
      hex: 'enemy-cursing'
    })[enemy.intentType] || 'enemy-attacking';
    playEnemyAnimation(actionClass, 720);
    const scene = $('battleScene');
    scene.classList.add('enemy-phase');
    setTimeout(() => {
      try {
        resolveEndTurn();
      } finally {
        scene.classList.remove('enemy-phase');
        turnResolutionBusy = false;
        cardActionBusy = false;
      }
    }, 360);
    return true;
  }

  function endTurn() {
    return runEnemyTurn();
  }

  function resumePendingTurn() {
    if (!state()?.combat?.turnResolution) return false;
    return runEnemyTurn();
  }

  function rarityLabel(rarity) {
    return ui().rarityLabel(rarity);
  }

  function cardMarkup(id) {
    return ui().cardMarkup(id);
  }

  return Object.freeze({
    beginBattle,
    endTurn,
    playCard,
    usePotion,
    renderBattle,
    inspectPile,
    resetLog,
    log,
    planEnemyIntent,
    resumePendingTurn,
    resumePendingVictory,
    winBattle,
    rarityLabel,
    cardMarkup,
    rollRewardCards,
    get cardActionBusy() {
      return cardActionBusy;
    }
  });
}
