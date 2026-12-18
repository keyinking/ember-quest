/* Six deterministic deck-build synergies. No DOM or persistence dependencies. */
export const BUILD_ARCHETYPES = Object.freeze({
  power: Object.freeze({ name: '力量流', threshold: 3, effect: '攻击牌伤害 +2' }),
  burn: Object.freeze({ name: '灼烧流', threshold: 3, effect: '施加灼烧 +2' }),
  bulwark: Object.freeze({ name: '壁垒流', threshold: 3, effect: '获得格挡 +2' }),
  counter: Object.freeze({ name: '反击流', threshold: 3, effect: '反击伤害 +2' }),
  cycle: Object.freeze({ name: '循环流', threshold: 3, effect: '每回合首次抽牌效果额外抽 1 张' }),
  sustain: Object.freeze({ name: '续航流', threshold: 3, effect: '治疗效果 +2' })
});

function cardBelongsTo(card, archetype) {
  const label = String(card.archetype || '');
  if (archetype === 'power') return Boolean(card.strength || card.strengthMultiplier || label.includes('力量'));
  if (archetype === 'burn') return Boolean(card.burn || label.includes('灼烧'));
  if (archetype === 'bulwark') return Boolean(card.block || label.includes('壁垒') || label.includes('格挡'));
  if (archetype === 'counter') return Boolean(card.counter || label.includes('反击'));
  if (archetype === 'cycle') return Boolean(card.draw || label.includes('过牌') || label.includes('循环'));
  if (archetype === 'sustain') return Boolean(card.heal || label.includes('续航') || label.includes('灵魂'));
  return false;
}

export function createBuildSynergySystem({ cards }) {
  function getDeckProfile(deck = []) {
    const counts = Object.fromEntries(Object.keys(BUILD_ARCHETYPES).map(key => [key, 0]));
    for (const id of deck) {
      const card = cards[id];
      if (!card) continue;
      for (const key of Object.keys(BUILD_ARCHETYPES)) {
        if (cardBelongsTo(card, key)) counts[key]++;
      }
    }
    return Object.freeze(Object.fromEntries(Object.entries(BUILD_ARCHETYPES).map(([key, definition]) => [
      key,
      Object.freeze({ ...definition, count: counts[key], active: counts[key] >= definition.threshold })
    ])));
  }

  function getCardSynergy({ cardId, deck = [], combat = {} }) {
    const card = cards[cardId];
    if (!card) return Object.freeze({});
    const profile = getDeckProfile(deck);
    const triggered = [];
    const result = {
      damageBonus: 0, burnBonus: 0, blockBonus: 0,
      counterBonus: 0, drawBonus: 0, healBonus: 0
    };
    if (profile.power.active && card.type === '攻击' && card.damage) {
      result.damageBonus = 2;
      triggered.push('力量流：攻击伤害 +2');
    }
    if (profile.burn.active && card.burn) {
      result.burnBonus = 2;
      triggered.push('灼烧流：灼烧 +2');
    }
    if (profile.bulwark.active && card.block) {
      result.blockBonus = 2;
      triggered.push('壁垒流：格挡 +2');
    }
    if (profile.counter.active && card.counter) {
      result.counterBonus = 2;
      triggered.push('反击流：反击 +2');
    }
    if (profile.cycle.active && card.draw && !combat.synergyCycleUsed) {
      result.drawBonus = 1;
      triggered.push('循环流：额外抽 1 张');
    }
    if (profile.sustain.active && card.heal) {
      result.healBonus = 2;
      triggered.push('续航流：治疗 +2');
    }
    result.triggered = triggered;
    return Object.freeze(result);
  }

  return Object.freeze({ getDeckProfile, getCardSynergy });
}
