import { CARD, BASE_CARD_DATA, HEROES, ENEMIES } from '../data/game-data.js';
import { createSaveService } from '../core/save-service.js';
import { createProfileService } from '../core/profile-service.js';
import { createAscensionSystem, TROPHY_TIERS, HERO_ASCENSION_RULES, getHeroTrophy } from '../systems/ascension-system.js';
import { buildRoute, canSelectNode, completeNode } from '../systems/route-system.js';
import { shuffleCards, drawCards as drawCombatCards, planEnemyIntent as planCombatIntent, calculateCardDamage, applyDamage, resolveEnemyTurn } from '../systems/combat-rules.js';
import { createRewardSystem } from '../systems/reward-system.js';
import { createBuildSynergySystem } from '../systems/build-synergy-system.js';
import { createEventPool } from '../systems/event-system.js';
import { createGameUI } from '../ui/game-ui.js';
import { renderCardArt } from '../ui/card-art.js';
import { createNodeUI } from '../ui/node-ui.js';
import { bindGameEvents } from '../ui/event-bindings.js';
import { createCombatController } from '../controllers/combat-controller.js';
import { createRouteController } from '../controllers/route-controller.js';
import { createDeveloperCardEditor } from '../controllers/developer-card-editor.js';

export function createGameApp({ document: documentRef = globalThis.document, window: windowRef = globalThis.window } = {}) {
  const document = documentRef;
  const window = windowRef;
const $=id=>document.getElementById(id),SAVE_KEY='emberQuestSave_v2';
function svgArt(kind){ return renderCardArt(kind); }
function heroArt(kind){
 const portraits={
  knight:['portrait-hero-knight','灰烬骑士'],
  witch:['portrait-hero-witch','焰语巫女']
 };
 const item=portraits[kind]||portraits.knight;
 return '<div class="character-portrait '+item[0]+'" role="img" aria-label="'+item[1]+'"></div>';
}
function enemyArt(kind){
 const portraits={
  tree:['portrait-tree','腐化树妖'],
  wolf:['portrait-wolf','灰烬狼'],
  knight:['portrait-enemy-knight','墓穴骑士'],
  warlock:['portrait-warlock','深渊术士']
 };
 const item=portraits[kind]||portraits.knight;
 return '<div class="character-portrait '+item[0]+'" role="img" aria-label="'+item[1]+'"></div>';
}
let s=null,enemy=null,selectedHero='knight',activeNode=null,activeProfile=null,selectedSlotId='',highlightedSlotId='';
const profileService=createProfileService({storage:window.localStorage,heroes:HEROES});
profileService.migrateLegacy();
function renderProfiles(){
 const host=$('profileList'); if(!host)return;
 host.hidden=false;
 $('slotDetail').hidden=true;
 host.innerHTML='';
 profileService.list().forEach(slot=>{
  const hero=slot.hero?HEROES[slot.hero]:null;
  const card=document.createElement('article');
  card.className='profile-card save-slot-card'+(slot.occupied?' occupied':' empty')+(highlightedSlotId===slot.id?' selected':'');
  card.setAttribute('role','button');card.setAttribute('tabindex','0');card.setAttribute('aria-pressed',String(highlightedSlotId===slot.id));
  const status=slot.occupied?(slot.valid?((hero?.name||'未知角色')+' · 第 '+Math.min(60,readSlotFloor(slot.id))+' 层'):'存档数据异常 · 请删除后重新使用'):'空存档 · 可创建新远征';
  card.innerHTML='<div class="profile-avatar">'+(slot.hero==='witch'?'✦':slot.hero==='knight'?'⚔':'＋')+'</div><div class="profile-info"><b>'+slot.name+'</b><span>'+status+'</span></div><button type="button" class="profile-continue menu-secondary">'+(highlightedSlotId===slot.id?'已选中':'查看存档')+'</button>'+(slot.occupied?'<button type="button" class="profile-delete menu-secondary">删除</button>':'');
  const select=()=>showSlotDetail(slot);
  card.addEventListener('click',event=>{if(event.target.closest('.profile-delete'))return;select();});
  card.querySelector('.profile-continue').addEventListener('click',event=>{event.stopPropagation();select();});
  card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select();}});
  card.querySelector('.profile-delete')?.addEventListener('click',event=>{event.stopPropagation();deleteProfile(slot);});
  host.appendChild(card);
 });
}
function showSlotDetail(slot){
 highlightedSlotId=slot.id;
 $('profileList').hidden=true;
 const detail=$('slotDetail');detail.hidden=false;
 $('slotTitle').textContent=slot.name;
 const hero=slot.hero?HEROES[slot.hero]:null;
 $('slotSummary').textContent=slot.occupied?(slot.valid?((hero?.name||'未知角色')+' · 第 '+Math.min(60,readSlotFloor(slot.id))+' 层 · 远征进行中'):'存档数据异常，请删除后重新开始。'):'空存档 · 选择英雄后开始一场新远征。';
 $('selectSlot').textContent=slot.occupied?'继续旅途':'开始新旅途';
 $('selectSlot').disabled=slot.occupied&&!slot.valid;
 $('restartJourney').hidden=!slot.occupied;
 $('restartJourney').disabled=!slot.valid;
}
function chooseSelectedSlot(){
 const slot=profileService.get(highlightedSlotId);
 if(!slot)return;
 if(slot.occupied){if(slot.valid)continueProfile(slot.id);else window.alert('该存档数据异常，请删除后重新开始。');}
 else beginSlotRun(slot.id);
}
function restartSelectedJourney(){
 const slot=profileService.get(highlightedSlotId);
 if(!slot?.occupied||!slot.valid)return;
 if(!window.confirm('重新开始'+slot.name+'？当前旅途进度将被新旅途覆盖。'))return;
 profileService.remove(slot.id);
 activeProfile=null;selectedSlotId='';
 beginSlotRun(slot.id);
}
function readSlotFloor(id){
 try{const value=JSON.parse(window.localStorage.getItem(profileService.getSaveKey(id))||'null');return value?.game?.floor||1;}catch{return 1;}
}
function openProfiles(){highlightedSlotId='';renderProfiles();show('profiles')}
function beginSlotRun(id){
 if(!id||profileService.hasStoredSave(id))return;
 selectedSlotId=id;selectedHero='knight';nodeUI.characterSelect();
}
function continueProfile(id){
 if(!profileService.setActive(id))return;
 activeProfile=profileService.get(id);selectedSlotId=id;selectedHero=activeProfile.hero;
 s=null;enemy=null;activeNode=null;combatController.resetLog();
 if(saveService.load()){
  if(s.combat&&enemy){combatController.resetLog();show('battle');renderBattle();log('已恢复该存档的上次战斗。');}else show('map');
  return;
 }
 if(profileService.hasStoredSave(id)){window.alert('该存档无法读取。为避免覆盖数据，已停止继续操作。');return;}
}
function deleteProfile(slot){
 if(!window.confirm('确定删除'+slot.name+'及其中的全部冒险进度？此操作无法撤销。'))return;
 profileService.remove(slot.id);
 if(highlightedSlotId===slot.id)highlightedSlotId='';
 if(activeProfile?.id===slot.id){activeProfile=null;selectedSlotId='';s=null;enemy=null;activeNode=null;}
 renderProfiles();refreshTitleMenu();
}

const ascensionSystem = createAscensionSystem({ heroes: HEROES, storage: window.localStorage });
const NODE_INFO={combat:{icon:'⚔',name:'普通战斗',desc:'普通战斗，胜利获得金币与卡牌。'},elite:{icon:'✧',name:'精英战斗',desc:'高风险战斗，奖励更丰厚。'},rest:{icon:'♨',name:'营火',desc:'恢复生命或锻造卡牌。'},event:{icon:'✦',name:'随机事件',desc:'未知事件与抉择。'},shop:{icon:'⌘',name:'流浪商店',desc:'购买卡牌与补给。'},treasure:{icon:'◈',name:'宝箱',desc:'获得金币与珍贵奖励。'},boss:{icon:'☠',name:'幕末守关者',desc:'击败守关者，完成本幕远征。'}};
const ACTS=[{name:'灰烬之径',subtitle:'被遗忘的王国',boss:'灰烬君王',bossKind:'warlock',bossMechanic:'ash_king',hue:'#d58b65'},{name:'月蚀圣林',subtitle:'沉睡的古老森林',boss:'月蚀古树',bossKind:'tree',bossMechanic:'moon_tree',hue:'#83ad8a'},{name:'幽冥王庭',subtitle:'亡者的冠冕',boss:'冥府执政官',bossKind:'knight',bossMechanic:'underworld_regent',hue:'#9c88c8'},{name:'星陨神殿',subtitle:'世界尽头的神谕',boss:'星陨巨像',bossKind:'warlock',bossMechanic:'star_titan',hue:'#d5b36c'}];

function fresh(hero){let h=HEROES[hero],ascensionLevel=ascensionSystem.getProgress(hero).completedRuns,modifiers=ascensionSystem.getRunModifiers(hero,h.hp,ascensionLevel);return {hero:hero,floor:1,routeStep:0,routeVersion:7,route:buildRoute(),gold:0,hp:modifiers.maxHp,maxHp:modifiers.maxHp,startingHandSize:modifiers.startingHandSize,ascensionLevel,deck:[...h.deck],wins:0,relics:[],potions:[],combat:null};}
function refreshTitleMenu(){ui.refreshTitleMenu(profileService.list().some(slot=>slot.occupied))}
const saveService = createSaveService({saveKey:()=>profileService.getSaveKey(activeProfile?.id),heroes:HEROES,buildRoute,getState:()=>s,setState:value=>{s=value},getEnemy:()=>enemy,setEnemy:value=>{enemy=value},getActiveNode:()=>activeNode,setActiveNode:value=>{activeNode=value},refreshTitleMenu,onSaveError:reason=>{ui.setSaveHint(reason==='invalid-state'?'存档失败：当前游戏状态无效，已保留上一次有效存档。':'存档失败：浏览器本地存储空间不足或不可用。')}});
function save(){const ok=saveService.save();if(ok&&activeProfile)profileService.touch(activeProfile.id);return ok}
function hasSave(){return saveService.hasSave()}
function load(){return saveService.load()}
function saveAndQuit(){
 if(!s)return;
 if(!save())return;
 show('title');
}
function abandonRun(){
 if(!s && !hasSave())return;
 if(!window.confirm('放弃本次远征？当前角色、地图进度与战斗存档将被删除，已解锁的奖杯和永久记录不会受影响。'))return;
 if(!saveService.clear())return;
 s=null;enemy=null;activeNode=null;combatController.resetLog();
 show('title');
}


function show(id){return ui.show(id)}
function updateTop(){return ui.updateTop()}
function characterSelect(){nodeUI.characterSelect()}
function start(){
 if(!selectedSlotId){openProfiles();return;}
 activeProfile=profileService.create(selectedSlotId,selectedHero);
 if(!activeProfile){window.alert('该存档槽无法创建新远征，请确认槽位为空。');openProfiles();return;}
 activeNode=null;enemy=null;combatController.resetLog();s=fresh(selectedHero);s.currentLane=null;
 if(!save())window.alert('角色已创建，但冒险存档写入失败。本次游玩将无法保存。');
 show('map');
}

const RELICS={emberHeart:{name:'余烬之心',desc:'每场战斗胜利后恢复 4 点生命。',icon:'♥'},ironAnchor:{name:'铁锚',desc:'每场战斗开始时获得 8 点格挡。',icon:'⚓'},firstLight:{name:'初光灯盏',desc:'每场战斗第一回合获得 1 点额外能量。',icon:'☼'},warDrum:{name:'战鼓',desc:'每打出 3 张攻击牌，获得 4 点格挡。',icon:'♬'},goldenCompass:{name:'黄金罗盘',desc:'获得金币时额外获得 5 枚金币。',icon:'✦'},bloodVial:{name:'鲜血圣杯',desc:'每场战斗胜利后恢复 2 点生命。',icon:'♜'},ashPendant:{name:'灰烬吊坠',desc:'战斗开始时抽 1 张牌。',icon:'◇'},merchantSeal:{name:'商人徽记',desc:'商店卡牌价格降低 15%。',icon:'▣'}};
const POTIONS={fire:{name:'烈焰药水',desc:'对敌人造成 15 点伤害。',icon:'🔥'},guard:{name:'磐石药水',desc:'获得 12 点格挡。',icon:'🛡'},heal:{name:'生命药水',desc:'恢复 12 点生命。',icon:'✚'}};
const rewardSystem=createRewardSystem({cards:CARD,relics:RELICS,potions:POTIONS});
const buildSynergySystem=createBuildSynergySystem({cards:CARD});
function grantRelic(){return rewardSystem.grantRelic(s)}
function grantPotion(){return rewardSystem.grantPotion(s)}
function renderRelics(){ui.renderRelics()}
let ui,nodeUI,combatController;
const routeController = createRouteController({
 getState:()=>s,
 getActiveNode:()=>activeNode,
 setActiveNode:value=>{activeNode=value},
 routeRules:{canSelectNode,completeNode},
 ascensionSystem,
 rewardSystem,
 getNodeUI:()=>nodeUI,
 getCombatController:()=>combatController,
 getUI:()=>ui,
 getById:$,
 save,
 showScreen:id=>show(id),
 notify:message=>window.alert(message)
});
const selectRouteNode=node=>routeController.selectRouteNode(node);
const finishRouteNode=()=>routeController.finishRouteNode();
combatController = createCombatController({
 getState:()=>s,
 getEnemy:()=>enemy,
 setEnemy:value=>{enemy=value},
 getActiveNode:()=>activeNode,
 cards:CARD,
 heroes:HEROES,
 enemies:ENEMIES,
 acts:ACTS,
 relics:RELICS,
 getAscensionEnemyMultiplier:ascensionSystem.getEnemyMultiplier,
 rewardSystem,
 buildSynergySystem,
 combatRules:{shuffleCards,drawCards:drawCombatCards,planEnemyIntent:planCombatIntent,calculateCardDamage,applyDamage,resolveEnemyTurn},
 getUI:()=>ui,
 getById:id=>document.getElementById(id),
 document,
 showScreen:id=>show(id),
 save,
 finishRouteNode
});
const beginBattle=()=>combatController.beginBattle();
const usePotion=index=>combatController.usePotion(index);
const playCard=index=>combatController.playCard(index);
const renderBattle=()=>combatController.renderBattle();
const inspectPile=type=>combatController.inspectPile(type);
const endTurn=()=>combatController.endTurn();
const rarityLabel=rarity=>combatController.rarityLabel(rarity);
const cardMarkup=id=>combatController.cardMarkup(id);
const rollRewardCards=type=>combatController.rollRewardCards(type);

const log=message=>combatController.log(message);
function forgeable(id){return rewardSystem.forgeable(id)}
function renderRouteMap(){return ui.renderRouteMap()}



const EVENT_POOL=createEventPool({getState:()=>s,addRandomCard:(state,kind)=>rewardSystem.addRandomCard(state,kind),grantPotion:state=>rewardSystem.grantPotion(state),grantRelic:state=>rewardSystem.grantRelic(state)});
function addRandomCard(kind){return rewardSystem.addRandomCard(s,kind)}
const DEX_ARCHETYPE={strike:'力量/进攻',heavy:'力量/进攻',strikePlus:'力量/进攻',heavyPlus:'力量/进攻',riposte:'防御反击',guard:'防御/格挡',guardPlus:'防御/格挡',ward:'防御/格挡',sweep:'攻防一体',iron:'防御/过牌',focus:'过牌/循环',flame:'法术爆发',flamePlus:'法术爆发',spark:'法术/低费',meteor:'法术爆发',ashnova:'法术/过牌',soulstorm:'法术/过牌',worldfire:'法术终结',drain:'法术/续航',phoenix:'法术/续航',battleFervor:'力量成长',emberBrand:'灼烧持续伤害',cinderTrap:'灼烧持续伤害',infernalBrand:'灼烧爆发',exposeWeakness:'易伤/过牌',riposteGuard:'格挡反击',battleRhythm:'力量/过牌',soulHarvest:'法术续航',flameCyclone:'抽牌循环',ashenBulwark:'高额格挡',overwhelmingForce:'力量终结',phoenixSpark:'灼烧低费',quickInsight:'抽牌循环'};function renderCardDex(filter='all'){return ui.renderCardDex(filter)}
const developerCardEditor = createDeveloperCardEditor({
 cards:CARD,
 baseCards:BASE_CARD_DATA,
 document,
 getById:$,
 getStorage:()=>window.localStorage,
 rarityLabel,
 confirmAction:message=>window.confirm(message)
});
const renderDevLibrary=()=>developerCardEditor.render();
const saveDevCard=()=>developerCardEditor.save();
const resetDevEditor=()=>developerCardEditor.reset();
const openDeveloper=()=>{developerCardEditor.open();show('developer')};
const deckView=()=>ui.deckView();

ui=createGameUI({
 document,window,getById:id=>document.getElementById(id),getState:()=>s,getEnemy:()=>enemy,
 heroes:HEROES,cards:CARD,acts:ACTS,nodeInfo:NODE_INFO,dexArchetype:DEX_ARCHETYPE,
 getAscensionProgress:ascensionSystem.getProgress,
 trophyTiers:TROPHY_TIERS,
 ascensionRules:HERO_ASCENSION_RULES,
 getHeroTrophy,
 relics:RELICS,potions:POTIONS,enemyArt,heroArt,svgArt,usePotion,playCard,selectRouteNode,buildRoute,canSelectNode
});
nodeUI = createNodeUI({
 document, window, getById: id => document.getElementById(id), getState: () => s,
 getSelectedHero: () => selectedHero, setSelectedHero: id => { selectedHero = id; },
 getAscensionProgress:ascensionSystem.getProgress,
 getAscensionModifiers:ascensionSystem.getRunModifiers,
 ascensionRules:HERO_ASCENSION_RULES,
 heroes: HEROES, cards: CARD, heroArt, svgArt, cardMarkup,
 isForgeable: forgeable,
 getUpgradeId: id => ({ strike: 'strikePlus', guard: 'guardPlus', heavy: 'heavyPlus', flame: 'flamePlus' })[id],
 getRandomEvent: () => EVENT_POOL[Math.floor(Math.random() * EVENT_POOL.length)],
 showScreen: id => ui.show(id),
 onOpenShop: routeController.openShopStock,
 onUpgradeCard: routeController.upgradeCard,
 onPurchaseCard: routeController.purchaseCard,
 onPurchaseService: routeController.purchaseService,
 onRemoveCard: routeController.removeCard,
 onChooseEvent: routeController.chooseEvent
});
const debugApi = {};
Object.defineProperties(debugApi, {
 state: { get: () => s, set: value => { s = value; } },
 enemy: { get: () => enemy, set: value => { enemy = value; } },
 cardActionBusy: { get: () => combatController.cardActionBusy }
});
Object.assign(debugApi, {
 data: Object.freeze({ CARD, BASE_CARD_DATA, HEROES, ENEMIES }),
 buildSynergies: Object.freeze(buildSynergySystem),
 route: Object.freeze({ buildRoute, canSelectNode, completeNode }),
 combatRules: Object.freeze({ shuffleCards, drawCards: drawCombatCards, planEnemyIntent: planCombatIntent, calculateCardDamage, applyDamage, resolveEnemyTurn }),
 rewards: Object.freeze({ createRewardSystem }),
 events: Object.freeze({ createEventPool }),
 save, load, hasSave, renderBattle, renderRouteMap, playCard, endTurn, enemyArt,
 ascension: Object.freeze({ getProgress:ascensionSystem.getProgress, getRunModifiers:ascensionSystem.getRunModifiers, getEnemyMultiplier:ascensionSystem.getEnemyMultiplier }),
 nodeScreens: Object.freeze({ openShop: nodeUI.showShop, openCamp: nodeUI.showCamp, showForgeChoices: nodeUI.showForgeChoices, showRandomEvent: nodeUI.showRandomEvent })
});
window.EmberQuestDebug = Object.freeze(debugApi);
developerCardEditor.load();
bindGameEvents({
 document,window,
 clicks:{
  openDeveloper:openDeveloper,
  developerBack:()=>show('title'),
  devSaveCard:saveDevCard,
  devNewCard:resetDevEditor,
  openCardDex:()=>{renderCardDex('all');show('cardDex')},
  openTrophyRoom:()=>show('trophies'),
  trophyRoomBack:()=>show('title'),
  openTrophyRoomVictory:()=>show('trophies'),
  cardDexBack:()=>show('title'),
  newRun:openProfiles,
  profilesBack:()=>show('title'),
  backToSlots:()=>{highlightedSlotId='';renderProfiles();},
  selectSlot:chooseSelectedSlot,
  restartJourney:restartSelectedJourney,
  confirmCharacter:start,
  continueRun:openProfiles,
  saveBtn:saveAndQuit,
  abandonRun:abandonRun,
  
  deckNode:deckView,
  endTurn:endTurn,
  soundToggle:()=>ui.toggleSound(),
  drawPileBtn:()=>inspectPile('draw'),
  discardPileBtn:()=>inspectPile('discard'),
  closePileModal:()=>{$('pileModal').hidden=true},
  campBack:routeController.leaveNode,
  campRest:routeController.restAtCamp,
  campForge:nodeUI.showForgeChoices,
  shopBack:routeController.leaveNode,
  skipReward:()=>finishRouteNode(),
  backMap:()=>show('map'),
  restart:()=>characterSelect(),
  toTitle:()=>show('title')
 },
 inputs:{devSearch:renderDevLibrary},
 dexFilter:filter=>renderCardDex(filter),
 pileModalClick:event=>{if(event.target===$('pileModal'))$('pileModal').hidden=true},
 pagehide:()=>save(),
 visibilitychange:()=>{if(document.visibilityState==='hidden')save()}
});
refreshTitleMenu();
if(profileService.getActiveId()&&profileService.hasSave(profileService.getActiveId()))activeProfile=profileService.get(profileService.getActiveId());
return Object.freeze({ start, show, save, load, hasSave, openProfiles });

}
