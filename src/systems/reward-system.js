/* Reward, shop, potion, relic and camp rules without DOM dependencies. */
(() => {
  function createRewardSystem({ cards, relics, potions, random = Math.random }) {
    function rollRewardCards(type) {
      const pools = type === 'boss' ? ['rare', 'rare', 'uncommon'] : type === 'elite' ? ['uncommon', 'rare', 'uncommon'] : ['common', 'uncommon', 'common'];
      return pools.map(rarity => {
        const ids = Object.keys(cards).filter(id => !cards[id].upgraded && (cards[id].rarity || 'common') === rarity);
        return ids[Math.floor(random() * ids.length)];
      }).filter(Boolean);
    }

    function grantRelic(state) {
      const ids = Object.keys(relics).filter(id => !state.relics.includes(id));
      if (!ids.length) return null;
      const id = ids[Math.floor(random() * ids.length)];
      state.relics.push(id);
      return relics[id].name;
    }

    function grantPotion(state) {
      if (state.potions.length >= 2) return false;
      const ids = Object.keys(potions);
      const id = ids[Math.floor(random() * ids.length)];
      state.potions.push(id);
      return true;
    }

    function addRandomCard(state, kind) {
      let ids = Object.keys(cards).filter(id => !cards[id].upgraded && (
        (kind === 'attack' && cards[id].type === '攻击') ||
        (kind === 'skill' && cards[id].type === '技能') ||
        (kind === 'spell' && cards[id].type === '法术') ||
        (cards[id].rarity || 'common') === kind
      ));
      if (!ids.length) ids = Object.keys(cards).filter(id => !cards[id].upgraded);
      const id = ids[Math.floor(random() * ids.length)];
      if (id) state.deck.push(id);
      return id;
    }

    function applyVictoryRewards(state, nodeType) {
      state.wins++;
      let earned = nodeType === 'elite' ? 35 : nodeType === 'boss' ? 80 : 12 + Math.floor(random() * 9);
      if (state.relics.includes('goldenCompass')) earned += 5;
      state.gold += earned;
      const relicDrop = ['elite', 'boss'].includes(nodeType) ? grantRelic(state) : null;
      const potionDrop = nodeType === 'elite' && random() < 0.5 && grantPotion(state);
      if (state.relics.includes('emberHeart')) state.hp = Math.min(state.maxHp, state.hp + 4);
      if (state.relics.includes('bloodVial')) state.hp = Math.min(state.maxHp, state.hp + 2);
      state.combat = null;
      return { earned, relicDrop, potionDrop: Boolean(potionDrop) };
    }

    function createShopStock(state) {
      let stock = rollRewardCards('shop').concat(rollRewardCards('shop')).slice(0, 4);
      if (stock.length < 4) stock = stock.concat(['meteor', 'riposte', 'ward', 'ashnova'].slice(0, 4 - stock.length));
      state.shopStock = stock.map((id, i) => ({
        id,
        price: Math.ceil((({ common: 35, uncommon: 65, rare: 100, epic: 100, legendary: 100 })[cards[id].rarity || 'common'] + i * 3) * (state.relics.includes('merchantSeal') ? 0.85 : 1)),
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
      const prices = { heal: 35, vitality: 75, potion: 45 };
      if (!(service in prices)) return { ok: false, reason: 'unavailable' };
      if (state.gold < prices[service]) return { ok: false, reason: 'gold' };
      if (service === 'potion' && state.potions.length >= 2) return { ok: false, reason: 'potion-capacity' };
      if (service === 'heal') state.hp = Math.min(state.maxHp, state.hp + 20);
      if (service === 'vitality') { state.maxHp += 4; state.hp += 4; }
      if (service === 'potion') grantPotion(state);
      state.gold -= prices[service];
      return { ok: true };
    }

    function removeCard(state, index, price = 60) {
      if (state.gold < price) return { ok: false, reason: 'gold' };
      if (!Number.isInteger(index) || index < 0 || index >= state.deck.length) return { ok: false, reason: 'unavailable' };
      const [cardId] = state.deck.splice(index, 1);
      state.gold -= price;
      return { ok: true, cardId };
    }

    function rest(state, fraction = 0.3) {
      const healed = Math.min(state.maxHp - state.hp, Math.ceil(state.maxHp * fraction));
      state.hp += healed;
      return healed;
    }

    const upgrades = Object.freeze({ strike: 'strikePlus', guard: 'guardPlus', heavy: 'heavyPlus', flame: 'flamePlus' });
    function forgeable(id) { return Boolean(cards[id] && !cards[id].upgraded && upgrades[id]); }
    function upgradeCard(state, index) {
      const current = state.deck[index];
      const upgraded = upgrades[current];
      if (!upgraded || !cards[upgraded]) return null;
      state.deck[index] = upgraded;
      return upgraded;
    }

    return Object.freeze({
      rollRewardCards, grantRelic, grantPotion, addRandomCard, applyVictoryRewards,
      createShopStock, purchaseCard, purchaseService, removeCard, rest, forgeable, upgradeCard
    });
  }

  window.EmberQuestRewards = Object.freeze({ createRewardSystem });
})();
