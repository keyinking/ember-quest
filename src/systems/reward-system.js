/* Reward, shop, potion, relic and camp rules without DOM dependencies. */
export function createRewardSystem({ cards, availableCardIds = null, relics, potions, random = Math.random }) {
  const availableIds = availableCardIds ? new Set(availableCardIds) : null;
  const rarityPools = Object.freeze({
    normal: ['common', 'uncommon', 'common'],
    elite: ['uncommon', 'rare', 'uncommon'],
    boss: ['rare', 'rare', 'uncommon'],
    shop: ['common', 'uncommon', 'rare', 'uncommon']
  });
  const prices = Object.freeze({ common: 35, uncommon: 65, rare: 100, epic: 100, legendary: 100 });
  const explicitUpgrades = Object.freeze({ strike: 'strikePlus', guard: 'guardPlus', heavy: 'heavyPlus', flame: 'flamePlus' });

  function choose(ids) {
    if (!ids.length) return null;
    const index = Math.max(0, Math.min(ids.length - 1, Math.floor(random() * ids.length)));
    return ids[index];
  }

  function eligibleCards(hero, excluded = new Set()) {
    return Object.keys(cards).filter(id => {
      const card = cards[id];
      return (!availableIds || availableIds.has(id)) && !card.upgraded && (!card.hero || !hero || card.hero === hero) && !excluded.has(id);
    });
  }

  function rollRewardCards(type, hero) {
    const pools = rarityPools[type] || rarityPools.normal;
    const selected = [];
    const used = new Set();
    pools.forEach(rarity => {
      const candidates = eligibleCards(hero, used).filter(id => (cards[id].rarity || 'common') === rarity);
      const id = choose(candidates);
      if (id) { selected.push(id); used.add(id); }
    });
    while (selected.length < pools.length) {
      const id = choose(eligibleCards(hero, used));
      if (!id) break;
      selected.push(id);
      used.add(id);
    }
    return selected;
  }

  function grantRelic(state) {
    const ids = Object.keys(relics).filter(id => !state.relics.includes(id));
    if (!ids.length) return null;
    const id = choose(ids);
    state.relics.push(id);
    return relics[id].name;
  }

  function grantPotion(state) {
    if (state.potions.length >= 2) return false;
    const id = choose(Object.keys(potions));
    if (!id) return false;
    state.potions.push(id);
    return true;
  }

  function addRandomCard(state, kind) {
    const predicates = {
      attack: card => card.type === '攻击',
      skill: card => card.type === '技能',
      spell: card => card.type === '法术'
    };
    const eligible = eligibleCards(state.hero);
    let ids = predicates[kind]
      ? eligible.filter(id => predicates[kind](cards[id]))
      : eligible.filter(id => (cards[id].rarity || 'common') === kind);
    if (!ids.length) ids = eligible;
    const id = choose(ids);
    if (id) state.deck.push(id);
    return id;
  }

  function applyVictoryRewards(state, nodeType) {
    state.wins++;
    let earned = nodeType === 'elite' ? 35 : nodeType === 'boss' ? 80 : 12 + Math.floor(random() * 9);
    if (state.relics.includes('goldenCompass')) earned += 5;
    if (['elite', 'boss'].includes(nodeType) && state.relics.includes('goldenTalisman')) earned += 10;
    state.gold += earned;
    const relicDrop = ['elite', 'boss'].includes(nodeType) ? grantRelic(state) : null;
    const potionDrop = nodeType === 'elite' && random() < 0.5 && grantPotion(state);
    if (state.relics.includes('emberHeart')) state.hp = Math.min(state.maxHp, state.hp + 4);
    if (state.relics.includes('bloodVial')) state.hp = Math.min(state.maxHp, state.hp + 2);
    state.combat = null;
    return { earned, relicDrop, potionDrop: Boolean(potionDrop) };
  }

  function createShopStock(state) {
    const stock = rollRewardCards('shop', state.hero);
    state.shopStock = stock.map((id, index) => ({
      id,
      price: Math.ceil(((prices[cards[id].rarity || 'common'] || prices.common) + index * 3) * (state.relics.includes('merchantSeal') ? 0.85 : 1)),
      sold: false
    }));
    state.shopSelected = null;
    return state.shopStock;
  }

  function purchaseCard(state, index) {
    const item = state.shopStock?.[index];
    if (!item || item.sold) return { ok: false, reason: 'unavailable' };
    if (state.gold < item.price) return { ok: false, reason: 'gold' };
    state.gold -= item.price;
    state.deck.push(item.id);
    item.sold = true;
    state.shopSelected = null;
    return { ok: true, cardId: item.id };
  }

  function purchaseService(state, service) {
    const servicePrices = { heal: 35, vitality: 75, potion: 45 };
    if (!(service in servicePrices)) return { ok: false, reason: 'unavailable' };
    if (state.gold < servicePrices[service]) return { ok: false, reason: 'gold' };
    if (service === 'potion' && state.potions.length >= 2) return { ok: false, reason: 'potion-capacity' };
    if (service === 'heal') state.hp = Math.min(state.maxHp, state.hp + 20);
    if (service === 'vitality') { state.maxHp += 4; state.hp += 4; }
    if (service === 'potion' && !grantPotion(state)) return { ok: false, reason: 'unavailable' };
    state.gold -= servicePrices[service];
    return { ok: true };
  }

  function removeCard(state, index, price = 60) {
    if (!Number.isInteger(index) || index < 0 || index >= state.deck.length) return { ok: false, reason: 'unavailable' };
    if (state.gold < price) return { ok: false, reason: 'gold' };
    const [cardId] = state.deck.splice(index, 1);
    state.gold -= price;
    return { ok: true, cardId };
  }

  function rest(state, fraction = 0.3) {
    const healed = Math.min(state.maxHp - state.hp, Math.ceil(state.maxHp * fraction));
    state.hp += healed;
    return healed;
  }

  function getUpgradeId(id) {
    const card = cards[id];
    if (!card || card.upgraded) return null;
    const explicit = explicitUpgrades[id];
    if (explicit && cards[explicit]) return explicit;
    const generated = id + 'Plus';
    return cards[generated]?.upgraded && cards[generated]?.base === id ? generated : null;
  }

  function forgeable(id) {
    return Boolean(getUpgradeId(id));
  }

  function upgradeCard(state, index) {
    if (!Number.isInteger(index) || index < 0 || index >= state.deck.length) return null;
    const upgraded = getUpgradeId(state.deck[index]);
    if (!upgraded) return null;
    state.deck[index] = upgraded;
    return upgraded;
  }

  return Object.freeze({
    rollRewardCards, grantRelic, grantPotion, addRandomCard, applyVictoryRewards,
    createShopStock, purchaseCard, purchaseService, removeCard, rest,
    getUpgradeId, forgeable, upgradeCard
  });
}
