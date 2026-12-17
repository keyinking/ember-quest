/* Event choices are created against the current state through an injected accessor. */
(() => {
  function createEventPool({ getState, addRandomCard, grantPotion, grantRelic }) {
    const state = () => getState();
    return [
      { title: '灰烬泉眼', desc: '一眼古泉在废墟深处涌动，泉水映出你尚未走过的道路。', choices: [
        { title: '以金币换取疗愈', desc: '支付 20 金币，恢复 20 点生命。', can: () => state().gold >= 20, apply: () => { const s = state(); s.gold -= 20; s.hp = Math.min(s.maxHp, s.hp + 20); } },
        { title: '饮下灼热泉水', desc: '失去 8 点生命，获得 35 金币。', can: () => state().hp > 8, apply: () => { const s = state(); s.hp -= 8; s.gold += 35; } },
        { title: '收集泉边余烬', desc: '获得 15 金币，不付出其他代价。', can: () => true, apply: () => { state().gold += 15; } }
      ]},
      { title: '流亡者的交易', desc: '一名戴着灰色兜帽的旅人拦住你。他的货物来自禁区。', choices: [
        { title: '购买秘传卡牌', desc: '支付 25 金币，获得一张罕见卡牌。', can: () => state().gold >= 25, apply: () => { const s = state(); s.gold -= 25; addRandomCard(s, 'uncommon'); } },
        { title: '以血换取知识', desc: '失去 10 点生命，获得一张稀有卡牌。', can: () => state().hp > 10, apply: () => { const s = state(); s.hp -= 10; addRandomCard(s, 'rare'); } },
        { title: '交换补给', desc: '支付 15 金币，获得一瓶随机药水。', can: () => state().gold >= 15 && state().potions.length < 2, apply: () => { const s = state(); s.gold -= 15; grantPotion(s); } }
      ]},
      { title: '破碎的圣坛', desc: '圣坛中残留着骑士誓约与巫女咒文。你可以从中取走一样力量。', choices: [
        { title: '铭刻战斗符文', desc: '获得一张随机攻击牌，并失去 6 点生命。', can: () => state().hp > 6, apply: () => { const s = state(); s.hp -= 6; addRandomCard(s, 'attack'); } },
        { title: '铭刻守护符文', desc: '获得一张随机技能牌，并支付 12 金币。', can: () => state().gold >= 12, apply: () => { const s = state(); s.gold -= 12; addRandomCard(s, 'skill'); } },
        { title: '带走祭坛供品', desc: '获得 22 金币。', can: () => true, apply: () => { state().gold += 22; } }
      ]},
      { title: '镜中低语', desc: '镜面映出另一个自己。它承诺力量，但要求你交出一些东西。', choices: [
        { title: '接受力量', desc: '获得一件随机遗物，失去 12 点生命。', can: () => state().hp > 12, apply: () => { const s = state(); s.hp -= 12; if (!grantRelic(s)) s.gold += 30; } },
        { title: '交换记忆', desc: '移除一张基础打击或防御牌，获得 30 金币。', can: () => state().deck.some(id => id === 'strike' || id === 'guard'), apply: () => { const s = state(); const i = s.deck.findIndex(id => id === 'strike' || id === 'guard'); if (i >= 0) s.deck.splice(i, 1); s.gold += 30; } },
        { title: '拒绝镜中诱惑', desc: '安全离开，获得 8 金币。', can: () => true, apply: () => { state().gold += 8; } }
      ]},
      { title: '坠落的星火', desc: '一颗星火坠入地面，周围的灰烬开始回应你的存在。', choices: [
        { title: '吸收星火', desc: '恢复 10 点生命，并增加 1 点最大生命。', can: () => true, apply: () => { const s = state(); s.maxHp += 1; s.hp = Math.min(s.maxHp, s.hp + 10); } },
        { title: '封存星火', desc: '获得一张随机稀有法术牌。', can: () => true, apply: () => { addRandomCard(state(), 'spell'); } },
        { title: '出售星火', desc: '获得 28 金币。', can: () => true, apply: () => { state().gold += 28; } }
      ]}
    ];
  }
  window.EmberQuestEvents = Object.freeze({ createEventPool });
})();
