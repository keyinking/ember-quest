/* Game content data. Kept separate from runtime systems so balance/content edits do not touch game flow. */
const CARD={
strike:{name:'灼热斩击',cost:1,type:'攻击',desc:'造成 8 点伤害。',damage:8,art:'sword'},
heavy:{name:'破城重击',cost:2,type:'攻击',desc:'造成 17 点伤害。',damage:17,art:'hammer'},
guard:{name:'余烬护盾',cost:1,type:'技能',desc:'获得 9 点格挡。',block:9,art:'shield'},
focus:{name:'凝神',cost:0,type:'技能',desc:'抽 1 张牌。',draw:1,art:'eye'},
flame:{name:'火球术',cost:2,type:'法术',desc:'造成 14 点伤害。',damage:14,art:'fireball'},
drain:{name:'汲取生命',cost:1,type:'法术',desc:'造成 6 点伤害，恢复 4 点生命。',damage:6,heal:4,art:'soul'},
sweep:{name:'烈焰横扫',cost:2,type:'攻击',desc:'造成 11 点伤害并获得 5 点格挡。',damage:11,block:5,art:'slash'},
iron:{name:'钢铁意志',cost:1,type:'技能',desc:'获得 7 点格挡，抽 1 张牌。',block:7,draw:1,art:'rune'},
spark:{name:'余烬飞弹',cost:0,type:'法术',desc:'造成 5 点伤害。',damage:5,art:'spark',rarity:'common'},
meteor:{name:'陨星坠落',cost:2,type:'法术',desc:'造成 22 点伤害。',damage:22,art:'fireball',rarity:'rare'},
phoenix:{name:'凤凰涅槃',cost:3,type:'法术',desc:'造成 18 点伤害，恢复 12 点生命。',damage:18,heal:12,art:'soul',rarity:'epic'},
worldfire:{name:'世界余烬',cost:3,type:'法术',desc:'造成 30 点伤害。',damage:30,art:'fireball',rarity:'legendary'},
riposte:{name:'精准反击',cost:1,type:'攻击',desc:'造成 10 点伤害，获得 8 点格挡。',damage:10,block:8,art:'slash',rarity:'rare'},
ward:{name:'星界壁垒',cost:2,type:'技能',desc:'获得 17 点格挡。',block:17,art:'shield',rarity:'rare'},
soulstorm:{name:'灵魂风暴',cost:2,type:'法术',desc:'造成 12 点伤害，抽 2 张牌。',damage:12,draw:2,art:'spark',rarity:'epic'},
ashnova:{name:'灰烬新星',cost:1,type:'法术',desc:'造成 9 点伤害，抽 1 张牌。',damage:9,draw:1,art:'fireball',rarity:'rare'},
strikePlus:{name:'灼热斩击+',cost:1,type:'攻击',desc:'造成 12 点伤害。',damage:12,art:'sword',rarity:'common',upgraded:true,base:'strike'},
guardPlus:{name:'余烬护盾+',cost:1,type:'技能',desc:'获得 13 点格挡。',block:13,art:'shield',rarity:'common',upgraded:true,base:'guard'},
heavyPlus:{name:'破城重击+',cost:2,type:'攻击',desc:'造成 23 点伤害。',damage:23,art:'hammer',rarity:'common',upgraded:true,base:'heavy'},
flamePlus:{name:'火球术+',cost:2,type:'法术',desc:'造成 19 点伤害。',damage:19,art:'fireball',rarity:'common',upgraded:true,base:'flame'},

};
const EXTRA_CARDS={
quickSlash:{name:'迅捷斩',cost:0,type:'攻击',desc:'造成 5 点伤害。',damage:5,art:'slash',rarity:'common'},shieldBash:{name:'盾击',cost:2,type:'攻击',desc:'造成 8 点伤害，获得 8 点格挡。',damage:8,block:8,art:'shield',rarity:'common'},battleTrance:{name:'战斗冥想',cost:1,type:'技能',desc:'抽 2 张牌。',draw:2,art:'eye',rarity:'uncommon'},crushingBlow:{name:'碎甲重击',cost:2,type:'攻击',desc:'造成 18 点伤害。',damage:18,art:'hammer',rarity:'uncommon'},fortify:{name:'坚壁',cost:1,type:'技能',desc:'获得 12 点格挡。',block:12,art:'shield',rarity:'common'},lastStand:{name:'背水一战',cost:3,type:'攻击',desc:'造成 28 点伤害。',damage:28,art:'sword',rarity:'rare'},doubleEdge:{name:'双刃斩',cost:1,type:'攻击',desc:'造成 7 点伤害，抽 1 张牌。',damage:7,draw:1,art:'slash',rarity:'uncommon'},emberJab:{name:'余烬刺击',cost:1,type:'法术',desc:'造成 8 点伤害。',damage:8,art:'spark',rarity:'common'},flare:{name:'炽焰',cost:1,type:'法术',desc:'造成 11 点伤害。',damage:11,art:'fireball',rarity:'uncommon'},inferno:{name:'炼狱',cost:2,type:'法术',desc:'造成 19 点伤害。',damage:19,art:'fireball',rarity:'rare'},soulSiphon:{name:'摄魂',cost:1,type:'法术',desc:'造成 5 点伤害，恢复 5 点生命。',damage:5,heal:5,art:'soul',rarity:'uncommon'},cinderRain:{name:'烬雨',cost:2,type:'法术',desc:'造成 16 点伤害。',damage:16,art:'spark',rarity:'uncommon'},arcaneGuard:{name:'奥术屏障',cost:1,type:'技能',desc:'获得 8 点格挡，抽 1 张牌。',block:8,draw:1,art:'rune',rarity:'uncommon'},meditate:{name:'静心',cost:0,type:'技能',desc:'抽 1 张牌。',draw:1,art:'eye',rarity:'common'},healingLight:{name:'治愈之光',cost:2,type:'技能',desc:'恢复 10 点生命。',heal:10,art:'soul',rarity:'uncommon'},guardianOath:{name:'守护誓约',cost:2,type:'技能',desc:'获得 18 点格挡。',block:18,art:'shield',rarity:'rare'},starfall:{name:'星陨',cost:2,type:'法术',desc:'造成 16 点伤害，抽 1 张牌。',damage:16,draw:1,art:'spark',rarity:'rare'},soulFlame:{name:'灵魂之火',cost:1,type:'法术',desc:'造成 9 点伤害，恢复 3 点生命。',damage:9,heal:3,art:'soul',rarity:'uncommon'},execution:{name:'处决',cost:3,type:'攻击',desc:'造成 32 点伤害。',damage:32,art:'hammer',rarity:'rare'},emberShield:{name:'灰烬壁垒',cost:2,type:'技能',desc:'获得 15 点格挡，恢复 3 点生命。',block:15,heal:3,art:'shield',rarity:'rare'},quickStudy:{name:'快速研习',cost:1,type:'技能',desc:'抽 3 张牌。',draw:3,art:'eye',rarity:'rare'},flameWave:{name:'烈焰波',cost:2,type:'法术',desc:'造成 14 点伤害并获得 6 点格挡。',damage:14,block:6,art:'fireball',rarity:'uncommon'},vitalStrike:{name:'汲命斩',cost:2,type:'攻击',desc:'造成 13 点伤害，恢复 6 点生命。',damage:13,heal:6,art:'sword',rarity:'rare'},runeArmor:{name:'符文铠甲',cost:1,type:'技能',desc:'获得 10 点格挡。',block:10,art:'rune',rarity:'uncommon'}
};Object.keys(CARD).forEach(id=>{let r=CARD[id].rarity||'common';CARD[id].rarity=({epic:'rare',legendary:'rare'})[r]||r});Object.assign(CARD,EXTRA_CARDS);Object.assign(CARD,{
battleFervor:{name:'战意沸腾',cost:1,type:'技能',desc:'本场战斗获得 2 点力量。',strength:2,art:'hammer',rarity:'uncommon',archetype:'力量'},
emberBrand:{name:'余烬烙印',cost:1,type:'法术',desc:'造成 6 点伤害，施加 5 点灼烧。',damage:6,burn:5,art:'fireball',rarity:'uncommon',archetype:'灼烧'},
cinderTrap:{name:'灰烬陷阱',cost:2,type:'法术',desc:'施加 9 点灼烧。',burn:9,art:'spark',rarity:'rare',archetype:'灼烧'},
infernalBrand:{name:'炼狱烙印',cost:2,type:'法术',desc:'造成 10 点伤害，施加 7 点灼烧。',damage:10,burn:7,art:'fireball',rarity:'rare',archetype:'灼烧'},
exposeWeakness:{name:'破绽洞察',cost:1,type:'技能',desc:'使敌人易伤 2 回合，抽 1 张牌。',vulnerable:2,draw:1,art:'eye',rarity:'uncommon',archetype:'易伤'},
riposteGuard:{name:'荆棘架势',cost:1,type:'技能',desc:'获得 10 点格挡，本回合受到攻击时反弹 5 点伤害。',block:10,counter:5,art:'shield',rarity:'uncommon',archetype:'格挡反击'},
battleRhythm:{name:'战斗节奏',cost:1,type:'技能',desc:'获得 1 点力量，抽 1 张牌。',strength:1,draw:1,art:'rune',rarity:'rare',archetype:'力量/过牌'},
soulHarvest:{name:'灵魂收割',cost:2,type:'法术',desc:'造成 12 点伤害，恢复 5 点生命。',damage:12,heal:5,art:'soul',rarity:'rare',archetype:'法术续航'},
flameCyclone:{name:'焰流循环',cost:1,type:'法术',desc:'造成 6 点伤害，抽 2 张牌。',damage:6,draw:2,art:'spark',rarity:'rare',archetype:'抽牌循环'},
ashenBulwark:{name:'余烬壁垒',cost:2,type:'技能',desc:'获得 20 点格挡。',block:20,art:'shield',rarity:'rare',archetype:'格挡'},
overwhelmingForce:{name:'势不可挡',cost:3,type:'攻击',desc:'造成 24 点伤害；每点力量额外增加 3 点伤害。',damage:24,strengthMultiplier:3,art:'hammer',rarity:'rare',archetype:'力量'},
phoenixSpark:{name:'凤凰火种',cost:0,type:'法术',desc:'造成 4 点伤害，施加 3 点灼烧。',damage:4,burn:3,art:'fireball',rarity:'uncommon',archetype:'灼烧'},
quickInsight:{name:'瞬息洞察',cost:1,type:'技能',desc:'抽 2 张牌。',draw:2,art:'eye',rarity:'uncommon',archetype:'抽牌循环'}
});Object.assign(CARD,{
  knightAegis:{name:'誓约壁垒',cost:1,type:'技能',desc:'获得 13 点格挡。',block:13,rarity:'uncommon',hero:'knight',archetype:'壁垒',},
  knightRampart:{name:'城垣阵列',cost:2,type:'技能',desc:'获得 17 点格挡，抽 1 张牌。',block:17,draw:1,rarity:'rare',hero:'knight',archetype:'壁垒'},
  knightBastion:{name:'不破堡垒',cost:3,type:'技能',desc:'获得 27 点格挡。',block:27,rarity:'rare',hero:'knight',archetype:'壁垒'},
  knightShieldLine:{name:'盾墙推进',cost:1,type:'攻击',desc:'造成 7 点伤害，获得 8 点格挡。',damage:7,block:8,rarity:'uncommon',hero:'knight',archetype:'壁垒'},
  knightIronWill:{name:'钢铁意志',cost:1,type:'技能',desc:'获得 1 点力量，获得 6 点格挡。',strength:1,block:6,rarity:'uncommon',hero:'knight',archetype:'坚毅'},
  knightOathfire:{name:'誓火淬刃',cost:1,type:'攻击',desc:'造成 10 点伤害，获得 1 点力量。',damage:10,strength:1,rarity:'rare',hero:'knight',archetype:'坚毅'},
  knightWarpath:{name:'征战之路',cost:2,type:'攻击',desc:'造成 13 点伤害，获得 1 点力量。',damage:13,strength:1,rarity:'rare',hero:'knight',archetype:'坚毅'},
  knightRiposte:{name:'镜面反击',cost:1,type:'技能',desc:'获得 8 点格挡，本回合反击 8 点伤害。',block:8,counter:8,rarity:'uncommon',hero:'knight',archetype:'反击'},
  knightThornCrown:{name:'荆棘王冠',cost:2,type:'技能',desc:'获得 13 点格挡，本回合反击 12 点伤害。',block:13,counter:12,rarity:'rare',hero:'knight',archetype:'反击'},
  knightDuelist:{name:'决斗誓言',cost:1,type:'攻击',desc:'造成 9 点伤害，抽 1 张牌。',damage:9,draw:1,rarity:'uncommon',hero:'knight',archetype:'反击'},
  knightExecution:{name:'王权裁决',cost:3,type:'攻击',desc:'造成 35 点伤害。',damage:35,rarity:'rare',hero:'knight',archetype:'重击'},
  knightSundering:{name:'碎岳斩',cost:2,type:'攻击',desc:'造成 21 点伤害。',damage:21,rarity:'uncommon',hero:'knight',archetype:'重击'},
  witchKindle:{name:'引火咒',cost:1,type:'法术',desc:'造成 5 点伤害，施加 6 点灼烧。',damage:5,burn:6,rarity:'uncommon',hero:'witch',archetype:'灼烧'},
  witchWildfire:{name:'野火蔓延',cost:2,type:'法术',desc:'造成 9 点伤害，施加 11 点灼烧。',damage:9,burn:11,rarity:'rare',hero:'witch',archetype:'灼烧'},
  witchAshenSigil:{name:'灰烬秘印',cost:1,type:'法术',desc:'施加 8 点灼烧，抽 1 张牌。',burn:8,draw:1,rarity:'uncommon',hero:'witch',archetype:'灼烧'},
  witchCinderSoul:{name:'烬魂回响',cost:2,type:'法术',desc:'造成 12 点伤害，恢复 7 点生命。',damage:12,heal:7,rarity:'rare',hero:'witch',archetype:'灵魂'},
  witchSoulMend:{name:'灵魂缝合',cost:1,type:'技能',desc:'恢复 7 点生命，抽 1 张牌。',heal:7,draw:1,rarity:'uncommon',hero:'witch',archetype:'灵魂'},
  witchMoonWell:{name:'月井祈愿',cost:2,type:'技能',desc:'恢复 15 点生命。',heal:15,rarity:'rare',hero:'witch',archetype:'灵魂'},
  witchHex:{name:'衰朽诅咒',cost:1,type:'技能',desc:'使敌人易伤 2 回合。',vulnerable:2,rarity:'uncommon',hero:'witch',archetype:'诅咒'},
  witchEclipse:{name:'蚀月咒',cost:2,type:'法术',desc:'造成 10 点伤害，使敌人易伤 2 回合。',damage:10,vulnerable:2,rarity:'rare',hero:'witch',archetype:'诅咒'},
  witchOracle:{name:'星盘启示',cost:1,type:'技能',desc:'抽 2 张牌。',draw:2,rarity:'uncommon',hero:'witch',archetype:'秘仪'},
  witchComet:{name:'彗星密语',cost:1,type:'法术',desc:'造成 6 点伤害，抽 2 张牌。',damage:6,draw:2,rarity:'rare',hero:'witch',archetype:'秘仪'},
  witchStarVeil:{name:'星纱护体',cost:1,type:'技能',desc:'获得 11 点格挡，抽 1 张牌。',block:11,draw:1,rarity:'uncommon',hero:'witch',archetype:'秘仪'},
  witchNova:{name:'群星坠落',cost:3,type:'法术',desc:'造成 27 点伤害。',damage:27,rarity:'rare',hero:'witch',archetype:'秘仪'},
  witchHexBrand:{name:'噬心咒印',cost:1,type:'技能',desc:'使敌人易伤 2 回合，施加 4 点灼烧。',vulnerable:2,burn:4,rarity:'uncommon',hero:'witch',archetype:'诅咒'},
  witchNightmare:{name:'梦魇缠身',cost:2,type:'技能',desc:'使敌人易伤 3 回合，造成 8 点伤害。',vulnerable:3,damage:8,rarity:'rare',hero:'witch',archetype:'诅咒'}
});
Object.keys(CARD).forEach(id=>{CARD[id].art='card-'+id;});

const CARD_BUILD_IDS = Object.freeze({
  power: ['battleFervor','battleRhythm','overwhelmingForce','knightIronWill','knightOathfire','knightWarpath'],
  burn: ['emberBrand','cinderTrap','infernalBrand','phoenixSpark','witchKindle','witchWildfire','witchAshenSigil'],
  bulwark: ['ashenBulwark','knightAegis','knightRampart','knightBastion','knightShieldLine','guardianOath','emberShield','runeArmor','fortify','arcaneGuard'],
  counter: ['riposteGuard','knightRiposte','knightThornCrown','knightDuelist'],
  cycle: ['focus','meditate','battleTrance','doubleEdge','quickStudy','flameCyclone','quickInsight','witchOracle','witchComet','witchStarVeil'],
  sustain: ['soulHarvest','witchSoulMend','witchMoonWell','witchCinderSoul','soulSiphon','healingLight','vitalStrike','phoenix','drain'],
  hex: ['witchHex','witchEclipse','exposeWeakness','witchHexBrand','witchNightmare']
});
Object.entries(CARD_BUILD_IDS).forEach(([build, ids]) => {
  ids.forEach(id => {
    if (!CARD[id]) return;
    const builds = CARD[id].builds || [];
    if (!builds.includes(build)) CARD[id].builds = [...builds, build];
  });
});

function createUpgradedCard(id, card) {
  const upgradedId = id + 'Plus';
  const upgraded = { ...card, name: card.name + '+', upgraded: true, base: id, art: 'card-' + upgradedId };
  const gains = [];
  const increase = (field, amount, label) => {
    if (!Number.isFinite(card[field]) || card[field] <= 0) return;
    upgraded[field] = card[field] + amount;
    gains.push(label + ' +' + amount);
  };
  increase('damage', Math.max(2, Math.ceil(card.damage * 0.2)), '伤害');
  increase('block', Math.max(2, Math.ceil(card.block * 0.2)), '格挡');
  increase('heal', Math.max(2, Math.ceil(card.heal * 0.2)), '治疗');
  if (card.cost === 0 && card.draw > 0) {
    upgraded.block = (upgraded.block || 0) + 3;
    gains.push('格挡 +3');
  } else {
    increase('draw', 1, '抽牌');
  }
  increase('burn', Math.max(2, Math.ceil(card.burn * 0.2)), '灼烧');
  increase('vulnerable', 1, '易伤回合');
  increase('strength', 1, '力量');
  increase('counter', 2, '反击');
  increase('strengthMultiplier', 1, '力量倍率');
  if (!gains.length && card.cost > 0) {
    upgraded.cost = card.cost - 1;
    gains.push('能量消耗 -1');
  }
  upgraded.desc = card.desc + ' 强化后：' + gains.join('、') + '。';
  return upgraded;
}

Object.entries({ ...CARD }).forEach(([id, card]) => {
  if (card.upgraded) return;
  const upgradedId = id + 'Plus';
  if (CARD[upgradedId]) return;
  CARD[upgradedId] = createUpgradedCard(id, card);
});

const BASE_CARD_DATA=JSON.parse(JSON.stringify(CARD));
const HEROES={
knight:{name:'灰烬骑士',title:'不屈的守誓者',role:'近战 · 格挡 · 重击',hp:72,icon:'knight',desc:'以古老誓约守护残存的火种。擅长格挡、蓄势与高额单体伤害。',deck:['strike','strike','strike','strike','guard','guard','guard','heavy','iron','sweep'],passive:'坚守：每场战斗首次获得格挡时，额外获得 2 点格挡。'},
witch:{name:'焰语巫女',title:'灰烬的引路人',role:'法术 · 抽牌 · 灼烧',hp:54,icon:'witch',desc:'聆听余烬深处的低语，将火焰与灵魂化为武器。擅长法术连击与灵活过牌。',deck:['strike','strike','guard','focus','focus','flame','flame','drain','spark','spark'],passive:'余烬共鸣：每回合第一张法术牌造成伤害时，额外造成 2 点伤害。'}
};
HEROES.knight.sleeve={name:'灰烬誓约',theme:'knight',crest:'✦',description:'黑铁、赤铜与守誓纹章'};
HEROES.knight.archetypes=['壁垒','坚毅','反击','重击'];
HEROES.knight.deck=['strike','strike','strike','strike','guard','guard','guard','heavy','iron','knightShieldLine'];
HEROES.witch.sleeve={name:'月蚀秘仪',theme:'witch',crest:'☾',description:'深紫、星银与月蚀符文'};
HEROES.witch.archetypes=['灼烧','灵魂','诅咒','秘仪'];
HEROES.witch.deck=['strike','strike','guard','focus','focus','flame','flame','drain','spark','witchKindle'];
const ENEMIES=[
{name:'腐化树妖',hp:38,damage:7,kind:'tree',behavior:'root',desc:'盘根错节的古树吞噬了森林的生机；根须缠绕会压制你的下一回合能量。'},
{name:'灰烬狼',hp:32,damage:8,kind:'wolf',behavior:'pack',desc:'在火山灰中追逐猎物的凶兽；会连续扑击，考验你的格挡分配。'},
{name:'墓穴骑士',hp:48,damage:9,kind:'knight',behavior:'sentinel',desc:'沉睡王朝的铠甲中只剩执念；擅长架盾并以反击惩罚贸然进攻。'},
{name:'深渊术士',hp:42,damage:6,kind:'warlock',behavior:'hexer',desc:'以禁忌咒文操纵黑焰；诅咒会削弱你下一回合的攻击。'}
];
export { CARD, BASE_CARD_DATA, HEROES, ENEMIES };
