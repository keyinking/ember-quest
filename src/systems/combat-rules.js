/* Deterministic combat rules; DOM animation and presentation remain in the UI layer. */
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
  const behavior = enemy.behavior;
  if (behavior === 'boss') {
    enemy.bossTurn = (enemy.bossTurn || 0) + 1;
    const turn = enemy.bossTurn;
    const phaseTwo = (enemy.bossPhase || 1) >= 2;
    const patterns = phaseTwo ? {
      ash_king: ['charge', 'attack', 'attack', 'hex'],
      moon_tree: ['attack', 'entangle', 'attack', 'defend'],
      underworld_regent: ['attack', 'defend', 'attack', 'charge'],
      star_titan: ['charge', 'attack', 'attack']
    } : {
      ash_king: ['charge', 'attack', 'hex'],
      moon_tree: ['entangle', 'defend', 'attack'],
      underworld_regent: ['defend', 'attack', 'charge'],
      star_titan: ['charge', 'attack']
    };
    const pattern = patterns[enemy.bossMechanic];
    if (pattern) enemy.intentType = pattern[(turn - 1) % pattern.length];
    else enemy.intentType = roll < 0.3 ? 'defend' : roll < 0.6 ? 'charge' : 'attack';
  } else if (behavior === 'root') {
    enemy.intentType = roll < 0.32 ? 'entangle' : roll < 0.58 ? 'defend' : 'attack';
  } else if (behavior === 'pack') {
    enemy.intentType = roll < 0.42 ? 'flurry' : 'attack';
  } else if (behavior === 'sentinel') {
    enemy.intentType = roll < 0.42 ? 'defend' : roll < 0.68 ? 'charge' : 'attack';
  } else if (behavior === 'hexer') {
    enemy.intentType = roll < 0.38 ? 'hex' : roll < 0.64 ? 'charge' : 'attack';
  } else if (enemy.kind === 'warlock' && roll < 0.35) {
    enemy.intentType = 'charge';
  } else if (roll < 0.22) {
    enemy.intentType = 'defend';
  } else if (roll < 0.38) {
    enemy.intentType = 'charge';
  } else {
    enemy.intentType = 'attack';
  }

  if (enemy.intentType === 'defend') {
    enemy.damage = 0;
  } else if (enemy.intentType === 'charge') {
    enemy.damage = enemy.baseDamage;
  } else if (enemy.intentType === 'flurry') {
    enemy.damage = enemy.baseDamage * 2;
  } else if (enemy.intentType === 'entangle') {
    enemy.damage = Math.max(3, Math.ceil(enemy.baseDamage * 0.7));
  } else if (enemy.intentType === 'hex') {
    enemy.damage = 0;
  } else {
    enemy.damage = enemy.baseDamage + (enemy.nextAttackBonus || 0);
    enemy.nextAttackBonus = 0;
  }
  return enemy.intentType;
}

function calculateCardDamage({ card, hero, combat }) {
  let damage = card.damage || 0;
  if (card.strengthMultiplier) damage += (combat.strength || 0) * card.strengthMultiplier;
  else if (card.type === '攻击') damage += combat.strength || 0;
  const resonance = Boolean(damage && hero === 'witch' && !combat.spellUsed && card.type === '法术');
  if (resonance) damage += 2;
  const damageBeforeWeakness = damage;
  const weakened = combat.weakenedTurns > 0;
  if (weakened) damage = Math.floor(damage * 0.75);
  return { damage, damageBeforeWeakness, resonance, weakened };
}

function resolveCardInteractions({ card, enemy = {}, combat = {} }) {
  let damageBonus = 0;
  let burnConsumed = 0;
  const messages = [];
  if (card.consumeBurn && (enemy.burn || 0) > 0) {
    burnConsumed = enemy.burn;
    damageBonus += burnConsumed;
    messages.push('引爆灼烧：消耗 ' + burnConsumed + ' 层灼烧，转化为即时伤害。');
  }
  if (card.bonusDamageVsVulnerable && (enemy.vulnerable || 0) > 0) {
    damageBonus += card.bonusDamageVsVulnerable;
    messages.push('破绽追击：目标处于易伤状态，造成额外伤害。');
  }
  if (card.blockScaling && (combat.block || 0) > 0) {
    const { threshold, damage, maxBonus } = card.blockScaling;
    const bonus = Math.min(maxBonus, Math.floor(combat.block / threshold) * damage);
    if (bonus > 0) {
      damageBonus += bonus;
      messages.push('蓄势盾击：根据当前格挡造成额外伤害。');
    }
  }
  return Object.freeze({ damageBonus, burnConsumed, messages: Object.freeze(messages) });
}

function applyDamage(enemy, amount) {
  let damage = amount;
  if (enemy.vulnerable > 0) damage = Math.ceil(damage * 1.5);
  const blocked = Math.min(enemy.block, damage);
  const hit = Math.max(0, damage - blocked);
  enemy.block = Math.max(0, enemy.block - damage);
  enemy.hp = Math.max(0, enemy.hp - hit);
  let phaseChanged = false;
  if (enemy.behavior === 'boss' && (enemy.bossPhase || 1) === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
    enemy.bossPhase = 2;
    enemy.baseDamage += 2;
    enemy.damage = enemy.baseDamage + (enemy.nextAttackBonus || 0);
    enemy.block = 0;
    // If the phase break happens during a telegraphed charge, that charge
    // already belongs to the transition turn. Do not schedule a second
    // consecutive charge when the phase-two pattern begins.
    enemy.bossTurn = enemy.intentType === 'charge' ? 1 : 0;
    phaseChanged = true;
  }
  return { blocked, hit, damage, defeated: enemy.hp <= 0, phaseChanged };
}

function resolveEnemyTurn({ enemy, combat, playerHp }) {
  const previousChargeBonus = enemy.nextAttackBonus || 0;
  let burnDamage = 0;
  if (enemy.burn > 0) {
    burnDamage = enemy.burn;
    enemy.hp = Math.max(0, enemy.hp - burnDamage);
    enemy.burn = Math.max(0, enemy.burn - 3);
    if (enemy.hp <= 0) {
      return { burnDamage, playerHp, playerDamage: 0, blocked: 0, counter: null, defeated: true, defeatedByBurn: true, intent: enemy.intentType };
    }
  }

  let playerDamage = 0;
  let blocked = 0;
  let defenseGain = 0;
  let chargeGain = 0;
  let energySnare = false;
  let hexApplied = false;
  let attacks = 0;

  const absorbHit = incoming => {
    const absorbed = Math.min(combat.block, incoming);
    blocked += absorbed;
    playerDamage += Math.max(0, incoming - absorbed);
    combat.block = Math.max(0, combat.block - incoming);
  };

  if (enemy.intentType === 'attack') {
    attacks = 1;
    absorbHit(enemy.damage);
  } else if (enemy.intentType === 'flurry') {
    attacks = 2;
    const firstHit = Math.ceil(enemy.damage / 2);
    absorbHit(firstHit);
    absorbHit(enemy.damage - firstHit);
  } else if (enemy.intentType === 'entangle') {
    attacks = 1;
    absorbHit(enemy.damage);
    combat.energyPenalty = Math.max(combat.energyPenalty || 0, 1);
    energySnare = true;
  } else if (enemy.intentType === 'hex') {
    combat.weakenedTurns = Math.max(combat.weakenedTurns || 0, 1);
    hexApplied = true;
  } else if (enemy.intentType === 'defend') {
    defenseGain = enemy.behavior === 'boss' && enemy.bossMechanic === 'underworld_regent' ? 18 : enemy.behavior === 'sentinel' ? 12 : 9;
    enemy.block += defenseGain;
    if (enemy.behavior === 'sentinel') enemy.counterDamage = 5;
    if (enemy.behavior === 'boss' && enemy.bossMechanic === 'underworld_regent') enemy.counterDamage = 8;
  } else if (enemy.intentType === 'charge') {
    chargeGain = 5;
    enemy.nextAttackBonus = Math.min(10, (enemy.nextAttackBonus || 0) + chargeGain);
  }

  if (enemy.behavior === 'boss') {
    if (enemy.bossMechanic === 'ash_king' && enemy.intentType === 'charge') enemy.nextAttackBonus = Math.min(22, (enemy.nextAttackBonus || 0) + 8);
    if (enemy.bossMechanic === 'moon_tree' && burnDamage === 0 && enemy.hp > 0) {
      const regeneration = Math.min(7, enemy.maxHp - enemy.hp);
      enemy.hp += regeneration;
      enemy.bossRegenerated = regeneration;
    } else enemy.bossRegenerated = 0;
    if (enemy.bossMechanic === 'underworld_regent' && enemy.intentType === 'attack') {
      combat.energyPenalty = Math.max(combat.energyPenalty || 0, 1);
      enemy.bossSuppressedEnergy = true;
    } else enemy.bossSuppressedEnergy = false;
    if (enemy.bossMechanic === 'star_titan' && enemy.intentType === 'charge') enemy.nextAttackBonus = Math.min(20, (enemy.nextAttackBonus || 0) + 5);
    else if (enemy.bossMechanic === 'star_titan' && enemy.intentType === 'attack' && (enemy.nextAttackBonus || 0) === 0) enemy.vulnerable = Math.max(enemy.vulnerable || 0, 2);
  }

  playerHp = Math.max(0, playerHp - playerDamage);
  const canCounter = ['attack', 'flurry', 'entangle'].includes(enemy.intentType);
  const counter = canCounter && combat.counter > 0 ? applyDamage(enemy, combat.counter) : null;
  if (enemy.vulnerable > 0) enemy.vulnerable--;
  chargeGain = Math.max(0, (enemy.nextAttackBonus || 0) - previousChargeBonus);
  return {
    burnDamage, playerHp, playerDamage, blocked, defenseGain, chargeGain,
    energySnare, hexApplied, attacks, counter, defeated: enemy.hp <= 0,
    defeatedByBurn: false, intent: enemy.intentType
  };
}

export { shuffleCards, drawCards, planEnemyIntent, calculateCardDamage, resolveCardInteractions, applyDamage, resolveEnemyTurn };
