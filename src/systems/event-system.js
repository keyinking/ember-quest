/* Event choices are created against the current state through an injected accessor. */
export function createEventPool({ getState, addRandomCard, grantPotion, grantRelic }) {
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
    ]},
    { title: '旧王国军械库', desc: '尘封的军械库仍残留着守军留下的装备与誓约。你可以带走力量，也可以拆解旧物。', choices: [
      { title: '重铸一件武器', desc: '支付 20 金币，获得一张随机攻击牌。', can: () => state().gold >= 20, apply: () => { const s = state(); s.gold -= 20; addRandomCard(s, 'attack'); } },
      { title: '以伤换取秘传', desc: '失去 7 点生命，获得一张罕见卡牌。', can: () => state().hp > 7, apply: () => { const s = state(); s.hp -= 7; addRandomCard(s, 'uncommon'); } },
      { title: '拆解旧盾', desc: '移除一张基础打击或防御牌，获得 18 金币。', can: () => state().deck.some(id => id === 'strike' || id === 'guard'), apply: () => { const s = state(); const index = s.deck.findIndex(id => id === 'strike' || id === 'guard'); if (index >= 0) s.deck.splice(index, 1); s.gold += 18; } }
    ]},
    { title: '沉眠的守护灵', desc: '古老石像在火光中睁开双眼。它愿意庇护旅人，但不会无偿施予力量。', choices: [
      { title: '接受守护契约', desc: '失去 8 点生命，获得一件随机遗物。', can: () => state().hp > 8, apply: () => { const s = state(); s.hp -= 8; if (!grantRelic(s)) s.gold += 25; } },
      { title: '献上旅途积蓄', desc: '支付 30 金币，恢复 20 点生命。', can: () => state().gold >= 30, apply: () => { const s = state(); s.gold -= 30; s.hp = Math.min(s.maxHp, s.hp + 20); } },
      { title: '向石像致意', desc: '不付出代价，获得 12 金币。', can: () => true, apply: () => { state().gold += 12; } }
    ]},
    { title: '失控的炼金炉', desc: '炉膛中的炼金火焰忽明忽暗，金属与药剂在其中不断重组。', choices: [
      { title: '稳定炉火', desc: '支付 18 金币，获得一瓶随机药水。', can: () => state().gold >= 18 && state().potions.length < 2, apply: () => { const s = state(); s.gold -= 18; grantPotion(s); } },
      { title: '吸收炼金蒸汽', desc: '失去 5 点生命，获得一张随机法术牌。', can: () => state().hp > 5, apply: () => { const s = state(); s.hp -= 5; addRandomCard(s, 'spell'); } },
      { title: '封存余热', desc: '增加 2 点最大生命，并恢复 2 点生命。', can: () => true, apply: () => { const s = state(); s.maxHp += 2; s.hp = Math.min(s.maxHp, s.hp + 2); } }
    ]},
    { title: '星陨裂隙', desc: '天空裂开一道细缝，星尘从另一侧缓缓坠落。裂隙正在索取代价。', choices: [
      { title: '捕获星尘', desc: '支付 25 金币，获得一张随机稀有卡牌。', can: () => state().gold >= 25, apply: () => { const s = state(); s.gold -= 25; addRandomCard(s, 'rare'); } },
      { title: '穿越裂隙', desc: '失去 10 点生命，获得一件随机遗物。', can: () => state().hp > 10, apply: () => { const s = state(); s.hp -= 10; if (!grantRelic(s)) s.gold += 30; } },
      { title: '收集散落星尘', desc: '获得 20 金币。', can: () => true, apply: () => { state().gold += 20; } }
    ]},
    { title: '流浪者的篝火', desc: '几名旅人围坐在篝火旁。他们愿意分享补给，但每个人都在寻找交换。', choices: [
      { title: '共享食物', desc: '恢复 12 点生命。', can: () => state().hp < state().maxHp, apply: () => { const s = state(); s.hp = Math.min(s.maxHp, s.hp + 12); } },
      { title: '交换补给', desc: '支付 15 金币，获得一瓶随机药水。', can: () => state().gold >= 15 && state().potions.length < 2, apply: () => { const s = state(); s.gold -= 15; grantPotion(s); } },
      { title: '出售多余装备', desc: '移除一张基础打击或防御牌，获得 22 金币。', can: () => state().deck.some(id => id === 'strike' || id === 'guard'), apply: () => { const s = state(); const index = s.deck.findIndex(id => id === 'strike' || id === 'guard'); if (index >= 0) s.deck.splice(index, 1); s.gold += 22; } }
    ]},
  ];
}

export function chooseEventForAct(events, seenTitles = [], random = Math.random) {
  if (!Array.isArray(events) || events.length === 0) return { event: null, seenTitles: [] };
  const seen = new Set(seenTitles);
  const remaining = events.filter(event => !seen.has(event.title));
  const pool = remaining.length ? remaining : events;
  const index = Math.max(0, Math.min(pool.length - 1, Math.floor(random() * pool.length)));
  const selected = pool[index];
  return {
    event: selected,
    seenTitles: remaining.length ? [...seenTitles, selected.title] : [selected.title]
  };
}
