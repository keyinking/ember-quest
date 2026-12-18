/* UI controller for route-node screens. Domain mutations are injected as callbacks. */
import { HERO_ASCENSION_RULES } from '../systems/ascension-system.js';
function createNodeUI({
  document: documentRef,
  window: windowRef,
  getById,
  getState,
  getSelectedHero,
  setSelectedHero,
  getAscensionProgress = () => ({ completedRuns: 0, unlockedTrophies: 0 }),
  getAscensionModifiers = (hero, hp) => ({ maxHp: hp, startingHandSize: 5 }),
  heroes,
  cards,
  heroArt,
  svgArt,
  cardMarkup,
  isForgeable,
  getUpgradeId,
  getRandomEvent,
  showScreen,
  onOpenShop,
  onUpgradeCard,
  onPurchaseCard,
  onPurchaseService,
  onRemoveCard,
  onChooseEvent
}) {
  const document = documentRef;
  const window = windowRef;
  const $ = getById;

  function characterSelect() {
    const selectedHero = getSelectedHero();
    if (!heroes[selectedHero]) setSelectedHero('knight');
    $('characterChoices').innerHTML = '';
    Object.keys(heroes).forEach(id => {
      const hero = heroes[id];
      const progress = getAscensionProgress(id);
      const modifiers = getAscensionModifiers(id, hero.hp, progress.completedRuns);
      const rule = HERO_ASCENSION_RULES[id];
      const challengePreview = progress.completedRuns === 0
        ? '首次通关后生效：' + (rule?.description || '挑战难度提升。')
        : '本次挑战：' + (id === 'knight' ? '初始生命 ' + modifiers.maxHp : '初始手牌 ' + modifiers.startingHandSize + ' 张');
      const element = document.createElement('div');
      element.className = 'panel choice' + (id === getSelectedHero() ? ' selected' : '');
      element.innerHTML = '<div class="character-art">' + heroArt(id) + '</div><div class="character-name">' + hero.name + '</div><div class="muted">' + hero.title + '</div><div class="hero-sleeve-preview sleeve-' + hero.sleeve.theme + '"><span class="sleeve-crest">' + hero.sleeve.crest + '</span><b>' + hero.sleeve.name + '卡套</b><small>' + hero.sleeve.description + '</small></div><span class="tag">' + hero.role + '</span><p>' + hero.desc + '</p><p class="muted" style="font-size:12px">' + hero.passive + '</p><div class="ascension-preview"><b>' + (rule?.title || '进阶试炼') + ' · 已通关 ' + progress.completedRuns + ' 次</b><small>' + challengePreview + '</small></div><b class="gold">基础生命 ' + hero.hp + '</b>';
      element.onclick = () => {
        setSelectedHero(id);
        characterSelect();
      };
      $('characterChoices').appendChild(element);
    });
    $('confirmCharacter').disabled = false;
    showScreen('characters');
  }

  function showCamp() {
    $('forgeChoices').innerHTML = '';
    showScreen('camp');
  }

  function showForgeChoices() {
    const state = getState();
    const box = $('forgeChoices');
    box.innerHTML = '<h3 class="gold" style="grid-column:1/-1">选择要锻造的卡牌</h3>';
    let found = 0;
    state.deck.forEach((id, index) => {
      if (!isForgeable(id)) return;
      found += 1;
      const card = cards[id];
      const upgradedId = getUpgradeId(id);
      const upgraded = cards[upgradedId];
      if (!upgraded) return;
      const element = document.createElement('button');
      element.className = 'panel choice';
      element.innerHTML = '<div style="max-width:145px;margin:auto">' + svgArt(card.art) + '</div><b>' + card.name + ' → ' + upgraded.name + '</b><p class="muted">' + card.desc + '</p><p class="gold">强化后：' + upgraded.desc + '</p>';
      element.onclick = () => onUpgradeCard(index, upgraded.name);
      box.appendChild(element);
    });
    if (!found) box.innerHTML += '<p class="muted">当前牌组没有可锻造的卡牌。打击、防御、重击和火球术可以进行强化。</p>';
  }

  function toast(message) {
    let element = $('forgeToast');
    if (!element) {
      element = document.createElement('p');
      element.id = 'forgeToast';
      element.className = 'gold';
      $('forgeChoices').appendChild(element);
    }
    element.textContent = message;
  }

  function showShop() {
    onOpenShop();
    renderShop();
    showScreen('shop');
  }

  function renderShop() {
    const state = getState();
    $('shopGold').textContent = '金币：' + state.gold;
    $('shopCards').innerHTML = '';
    state.shopStock.forEach((item, index) => {
      const card = cards[item.id];
      const rarity = card.rarity || 'common';
      const element = document.createElement('button');
      element.className = 'panel shop-card rarity-' + rarity + (state.shopSelected === index ? ' selected' : '');
      element.disabled = item.sold;
      element.innerHTML = cardMarkup(item.id) + '<p class="price">' + (item.sold ? '已售出' : item.price + ' 金币') + '</p>';
      element.onclick = () => {
        state.shopSelected = index;
        renderShop();
      };
      $('shopCards').appendChild(element);
    });

    const buy = $('shopBuySelected');
    const selected = state.shopStock[state.shopSelected];
    buy.disabled = !selected || selected.sold || state.gold < selected.price;
    buy.textContent = selected && !selected.sold
      ? '购买 ' + cards[selected.id].name + ' · ' + selected.price + ' 金币'
      : '选择一张卡牌后购买';
    buy.onclick = () => {
      const item = state.shopStock[state.shopSelected];
      if (!item || item.sold) return;
      if (state.gold < item.price) {
        window.alert('金币不足。');
        return;
      }
      if (!window.confirm('确认购买「' + cards[item.id].name + '」？价格：' + item.price + ' 金币。')) return;
      const result = onPurchaseCard(state.shopSelected);
      if (!result.ok) {
        window.alert(result.reason === 'gold' ? '金币不足。' : '商品不可购买。');
        return;
      }
      renderShop();
    };

    const services = [
      { id: 'heal', name: '恢复 20 点生命', price: 35 },
      { id: 'remove', name: '移除一张牌', price: 60 },
      { id: 'vitality', name: '强化体魄（最大生命 +4）', price: 75 },
      { id: 'potion', name: '购买随机药水', price: 45 }
    ];
    $('shopServices').innerHTML = '';
    services.forEach(item => {
      const button = document.createElement('button');
      button.className = 'panel choice';
      button.innerHTML = '<b class="gold">' + item.name + '</b><p class="muted">' + item.price + ' 金币</p>';
      button.onclick = () => {
        if (item.id === 'remove') {
          if (state.gold < item.price) {
            window.alert('金币不足。');
            return;
          }
          showRemoveCards();
          return;
        }
        if (!window.confirm('确认购买 ' + item.name + '？')) return;
        const result = onPurchaseService(item.id);
        if (!result.ok) {
          window.alert(result.reason === 'potion-capacity' ? '药水槽已满，最多携带两瓶。' : '金币不足。');
          return;
        }
        renderShop();
      };
      $('shopServices').appendChild(button);
    });
  }

  function showRemoveCards() {
    const state = getState();
    const box = $('shopServices');
    box.innerHTML = '<h3 class="gold" style="grid-column:1/-1">选择一张要移除的卡牌（60 金币）</h3>';
    state.deck.forEach((id, index) => {
      const card = cards[id];
      const button = document.createElement('button');
      button.className = 'panel choice';
      button.innerHTML = '<b>' + card.name + '</b><p class="muted">' + card.desc + '</p>';
      button.onclick = () => {
        if (state.gold < 60) {
          window.alert('金币不足。');
          return;
        }
        if (!window.confirm('花费 60 金币移除 ' + card.name + '？')) return;
        const result = onRemoveCard(index, 60);
        if (!result.ok) {
          window.alert('无法移除这张卡牌。');
          return;
        }
        renderShop();
      };
      box.appendChild(button);
    });
  }

  function showRandomEvent() {
    const event = getRandomEvent();
    $('eventTitle').textContent = event.title;
    $('eventDescription').textContent = event.desc;
    $('eventChoices').innerHTML = '';
    event.choices.forEach(choice => {
      const button = document.createElement('button');
      button.className = 'panel choice event-choice';
      button.disabled = !choice.can();
      button.innerHTML = '<strong>' + choice.title + '</strong><small>' + choice.desc + '</small><span class="tag">' + (button.disabled ? '当前条件不满足' : '选择此项') + '</span>';
      button.onclick = () => onChooseEvent(choice);
      $('eventChoices').appendChild(button);
    });
    const state = getState();
    $('eventFootnote').textContent = '生命 ' + state.hp + '/' + state.maxHp + ' · 金币 ' + state.gold + ' · 药水 ' + state.potions.length + '/2';
    showScreen('event');
  }

  return Object.freeze({
    characterSelect,
    showCamp,
    showForgeChoices,
    toast,
    showShop,
    renderShop,
    showRemoveCards,
    showRandomEvent
  });
}

export { createNodeUI };
