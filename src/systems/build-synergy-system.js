/* Explicit deck-build milestones. Basic cards never count merely because they share a stat. */
export const BUILD_ARCHETYPES = Object.freeze({
  power: Object.freeze({ name: '破势', threshold: 3, advancedThreshold: 5, effect: '攻击牌伤害 +2', advancedEffect: '每回合首次攻击额外造成 3 点伤害' }),
  burn: Object.freeze({ name: '余烬', threshold: 3, advancedThreshold: 5, effect: '施加灼烧 +2', advancedEffect: '每回合首次施加灼烧额外 +3' }),
  bulwark: Object.freeze({ name: '壁垒', threshold: 3, advancedThreshold: 5, effect: '卡牌格挡 +2', advancedEffect: '每回合首次获得格挡额外 +4' }),
  counter: Object.freeze({ name: '反击', threshold: 3, advancedThreshold: 5, effect: '反击伤害 +2', advancedEffect: '每回合首次架势反击额外 +3' }),
  cycle: Object.freeze({ name: '循环', threshold: 3, advancedThreshold: 5, effect: '每回合首次抽牌效果额外抽 1 张', advancedEffect: '触发循环时额外回复 1 点能量' }),
  sustain: Object.freeze({ name: '续航', threshold: 3, advancedThreshold: 5, effect: '治疗效果 +2', advancedEffect: '每回合首次治疗额外获得 4 点格挡' }),
  hex: Object.freeze({ name: '诅咒', threshold: 3, advancedThreshold: 5, effect: '施加易伤 +1 回合', advancedEffect: '每回合首次施加易伤再额外 +1 回合' })
});

export function createBuildSynergySystem({ cards }) {
  function getDeckProfile(deck = []) {
    const counts = Object.fromEntries(Object.keys(BUILD_ARCHETYPES).map(key => [key, 0]));
    for (const id of deck) {
      const card = cards[id];
      if (!card || !Array.isArray(card.builds)) continue;
      for (const build of card.builds) {
        if (Object.hasOwn(counts, build)) counts[build]++;
      }
    }
    return Object.freeze(Object.fromEntries(Object.entries(BUILD_ARCHETYPES).map(([key, definition]) => {
      const count = counts[key];
      const tier = count >= definition.advancedThreshold ? 2 : count >= definition.threshold ? 1 : 0;
      const nextThreshold = tier === 0 ? definition.threshold : tier === 1 ? definition.advancedThreshold : null;
      return [key, Object.freeze({
        ...definition, count, tier, active: tier > 0, nextThreshold,
        nextEffect: tier === 0 ? definition.effect : tier === 1 ? definition.advancedEffect : '已达到最高构筑阶段'
      })];
    })));
  }

  function getCardSynergy({ cardId, deck = [], combat = {} }) {
    const card = cards[cardId];
    if (!card) return Object.freeze({});
    const profile = getDeckProfile(deck);
    const result = {
      damageBonus: 0, burnBonus: 0, blockBonus: 0, counterBonus: 0,
      drawBonus: 0, healBonus: 0, energyBonus: 0, healBlockBonus: 0, vulnerableBonus: 0,
      consumeFlags: [], triggered: []
    };
    if (profile.power.tier > 0 && card.type === '攻击' && card.damage) {
      result.damageBonus = 2;
      if (profile.power.tier >= 2 && !combat.powerSurgeUsed) {
        result.damageBonus += 3;
        result.consumeFlags.push('powerSurgeUsed');
        result.triggered.push('破势 II：本回合首次攻击额外 +3');
      } else result.triggered.push('破势：攻击伤害 +2');
    }
    if (profile.burn.tier > 0 && card.burn) {
      result.burnBonus = 2;
      if (profile.burn.tier >= 2 && !combat.burnEruptionUsed) {
        result.burnBonus += 3;
        result.consumeFlags.push('burnEruptionUsed');
        result.triggered.push('余烬 II：本回合首次施加灼烧额外 +3');
      } else result.triggered.push('余烬：灼烧 +2');
    }
    if (profile.bulwark.tier > 0 && card.block) {
      result.blockBonus = 2;
      if (profile.bulwark.tier >= 2 && !combat.bulwarkPulseUsed) {
        result.blockBonus += 4;
        result.consumeFlags.push('bulwarkPulseUsed');
        result.triggered.push('壁垒 II：本回合首次格挡额外 +4');
      } else result.triggered.push('壁垒：格挡 +2');
    }
    if (profile.counter.tier > 0 && card.counter) {
      result.counterBonus = 2;
      if (profile.counter.tier >= 2 && !combat.counterMasteryUsed) {
        result.counterBonus += 3;
        result.consumeFlags.push('counterMasteryUsed');
        result.triggered.push('反击 II：本回合首次反击额外 +3');
      } else result.triggered.push('反击：反伤 +2');
    }
    if (profile.cycle.tier > 0 && card.draw && !combat.synergyCycleUsed) {
      result.drawBonus = 1;
      result.consumeFlags.push('synergyCycleUsed');
      if (profile.cycle.tier >= 2 && !combat.cycleEnergyUsed) {
        result.energyBonus = 1;
        result.consumeFlags.push('cycleEnergyUsed');
        result.triggered.push('循环 II：额外抽 1 张并回复 1 点能量');
      } else result.triggered.push('循环：额外抽 1 张');
    }
    if (profile.sustain.tier > 0 && card.heal) {
      result.healBonus = 2;
      if (profile.sustain.tier >= 2 && !combat.sustainWardUsed) {
        result.healBlockBonus = 4;
        result.consumeFlags.push('sustainWardUsed');
        result.triggered.push('续航 II：本回合首次治疗额外获得 4 点格挡');
      } else result.triggered.push('续航：治疗 +2');
    }
    if (profile.hex.tier > 0 && card.vulnerable) {
      result.vulnerableBonus = 1;
      if (profile.hex.tier >= 2 && !combat.hexAmplifiedUsed) {
        result.vulnerableBonus += 1;
        result.consumeFlags.push('hexAmplifiedUsed');
        result.triggered.push('诅咒 II：本回合首次施加易伤额外 +1 回合');
      } else result.triggered.push('诅咒：易伤持续时间 +1 回合');
    }
    return Object.freeze(result);
  }
  return Object.freeze({ getDeckProfile, getCardSynergy });
}
