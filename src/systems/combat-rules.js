/* Deterministic combat rules; DOM animation and presentation remain in the UI layer. */
(() => {
  function shuffleCards(cards, random = Math.random) {
    const result = [...cards];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function drawCards(combat, count, random = Math.random) {
    for (let i = 0; i < count; i++) {
      if (combat.hand.length >= 10) break;
      if (!combat.draw.length) {
        combat.draw = shuffleCards(combat.discard, random);
        combat.discard = [];
        if (!combat.draw.length) break;
      }
      combat.hand.push(combat.draw.pop());
    }
  }

  function planEnemyIntent(enemy, random = Math.random) {
    const roll = random();
    if (enemy.kind === 'warlock' && roll < 0.35) {
      enemy.intentType = 'charge';
      enemy.damage = 8;
    } else if (roll < 0.22) {
      enemy.intentType = 'defend';
      enemy.damage = 0;
    } else if (roll < 0.38) {
      enemy.intentType = 'charge';
      enemy.damage = enemy.baseDamage;
    } else {
      enemy.intentType = 'attack';
      enemy.damage = enemy.baseDamage + (enemy.nextAttackBonus || 0);
      enemy.nextAttackBonus = 0;
    }
    return enemy.intentType;
  }

  function calculateCardDamage({ card, hero, combat }) {
    let damage = card.damage || 0;
    if (card.type === '攻击') damage += combat.strength || 0;
    if (card.strengthMultiplier) damage += (combat.strength || 0) * card.strengthMultiplier;
    const resonance = Boolean(damage && hero === 'witch' && !combat.spellUsed && card.type === '法术');
    if (resonance) damage += 2;
    return { damage, resonance };
  }

  function applyDamage(enemy, amount) {
    let damage = amount;
    if (enemy.vulnerable > 0) damage = Math.ceil(damage * 1.5);
    const blocked = Math.min(enemy.block, damage);
    const hit = Math.max(0, damage - blocked);
    enemy.block = Math.max(0, enemy.block - damage);
    enemy.hp = Math.max(0, enemy.hp - hit);
    return { blocked, hit, damage, defeated: enemy.hp <= 0 };
  }

  function resolveEnemyTurn({ enemy, combat, playerHp }) {
    let burnDamage = 0;
    if (enemy.burn > 0) {
      burnDamage = enemy.burn;
      enemy.hp -= burnDamage;
      enemy.burn = Math.max(0, enemy.burn - 3);
      if (enemy.hp <= 0) return { burnDamage, playerHp, playerDamage: 0, blocked: 0, counter: null, defeated: true, defeatedByBurn: true, intent: enemy.intentType };
    }

    let playerDamage = 0;
    let blocked = 0;
    let defenseGain = 0;
    let chargeGain = 0;
    if (enemy.intentType === 'attack') {
      const incoming = enemy.damage;
      blocked = Math.min(combat.block, incoming);
      playerDamage = Math.max(0, incoming - combat.block);
      combat.block = Math.max(0, combat.block - incoming);
      playerHp -= playerDamage;
    } else if (enemy.intentType === 'defend') {
      defenseGain = 9;
      enemy.block += defenseGain;
    } else {
      chargeGain = 5;
      enemy.nextAttackBonus = (enemy.nextAttackBonus || 0) + chargeGain;
    }

    const counter = enemy.intentType === 'attack' && combat.counter > 0 ? applyDamage(enemy, combat.counter) : null;
    if (enemy.vulnerable > 0) enemy.vulnerable--;
    return {
      burnDamage, playerHp, playerDamage, blocked, defenseGain, chargeGain,
      counter, defeated: enemy.hp <= 0, defeatedByBurn: false, intent: enemy.intentType
    };
  }

  window.EmberQuestCombatRules = Object.freeze({
    shuffleCards,
    drawCards,
    planEnemyIntent,
    calculateCardDamage,
    applyDamage,
    resolveEnemyTurn
  });
})();
