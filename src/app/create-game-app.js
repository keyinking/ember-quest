import { CARD, BASE_CARD_DATA, HEROES, ENEMIES } from '../data/game-data.js';
import { NODE_INFO, ACTS, RELICS, POTIONS, DEX_ARCHETYPE } from '../data/game-config.js';
import { createSaveService } from '../core/save-service.js';
import { createProfileService } from '../core/profile-service.js';
import { createAscensionSystem, TROPHY_TIERS, HERO_ASCENSION_RULES, getHeroTrophy } from '../systems/ascension-system.js';
import { buildRoute, canSelectNode, completeNode } from '../systems/route-system.js';
import { shuffleCards, drawCards as drawCombatCards, planEnemyIntent as planCombatIntent, calculateCardDamage, applyDamage, resolveEnemyTurn } from '../systems/combat-rules.js';
import { createRewardSystem } from '../systems/reward-system.js';
import { createBuildSynergySystem } from '../systems/build-synergy-system.js';
import { createEventPool, chooseEventForAct } from '../systems/event-system.js';
import { createGameUI } from '../ui/game-ui.js';
import { renderCardArt } from '../ui/card-art.js';
import { createNodeUI } from '../ui/node-ui.js';
import { bindGameEvents } from '../ui/event-bindings.js';
import { createCombatController } from '../controllers/combat-controller.js';
import { createRouteController } from '../controllers/route-controller.js';
import { createDeveloperCardEditor } from '../controllers/developer-card-editor.js';
import { createProfileController } from '../controllers/profile-controller.js';
import { createDungeonController } from '../controllers/dungeon-controller.js';

export function createGameApp({ document: documentRef = globalThis.document, window: windowRef = globalThis.window } = {}) {
  const document = documentRef;
  const window = windowRef;
const $=id=>document.getElementById(id),SAVE_KEY='emberQuestSave_v2';
function svgArt(kind){ return renderCardArt(kind); }
function heroArt(kind){
 const portraits={
  knight:['portrait-hero-knight','灰烬骑士','./assets/characters/ash-knight.png','pixel-sprite'],
  witch:['portrait-hero-witch','焰语巫女','./assets/characters/witch-pixel.png','pixel-sprite']
 };
 const item=portraits[kind]||portraits.knight;
 return '<div class="character-portrait '+item[0]+'" role="img" aria-label="'+item[1]+'"><img class="character-sprite-image '+item[3]+'" src="'+item[2]+'" alt="" aria-hidden="true"></div>';
}
function enemyArt(kind){
 const portraits={
  tree:['portrait-tree','腐化树妖','./assets/characters/tree-pixel.png','pixel-sprite'],
  wolf:['portrait-wolf','灰烬狼','./assets/characters/wolf-pixel.png','pixel-sprite'],
  knight:['portrait-enemy-knight','墓穴骑士','./assets/characters/tomb-knight.png','pixel-sprite'],
  warlock:['portrait-warlock','深渊术士','./assets/characters/warlock-pixel.png','pixel-sprite']
 };
 const item=portraits[kind]||portraits.knight;
 return '<div class="character-portrait '+item[0]+'" role="img" aria-label="'+item[1]+'"><img class="character-sprite-image '+(item[3]||'')+'" src="'+item[2]+'" alt="" aria-hidden="true"></div>';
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
  $('slotSummary').textContent=slot.occupied?(slot.valid?((hero?.name||'未知角色')+' · 第 '+Math.min(60,readSlotFloor(slot.id))+' 层 · 远征进行中'):'存档数据异常。可先备份原始数据，再重新使用此槽位。'):'空存档 · 选择英雄后开始一场新远征。';
  $('selectSlot').textContent=slot.occupied?'继续旅途':'开始新旅途';
  $('selectSlot').disabled=slot.occupied&&!slot.valid;
  $('restartJourney').hidden=!slot.occupied;
  $('restartJourney').disabled=false;
  $('restartJourney').textContent=slot.valid?'重新开始旅途':'备份损坏存档并重新开始';
}
function openProfiles(){profileController.openProfiles()}
function beginSlotRun(id){profileController.beginSlotRun(id)}
function continueProfile(id){profileController.continueProfile(id)}
function chooseSelectedSlot(){profileController.chooseSelectedSlot()}
function restartSelectedJourney(){profileController.restartSelectedJourney()}
function deleteProfile(slot){profileController.deleteProfile(slot)}
function readSlotFloor(id){return profileController.readSlotFloor(id)}

const ascensionSystem = createAscensionSystem({ heroes: HEROES, storage: window.localStorage });



function fresh(hero){let h=HEROES[hero],ascensionLevel=ascensionSystem.getProgress(hero).completedRuns,modifiers=ascensionSystem.getRunModifiers(hero,h.hp,ascensionLevel);return {hero:hero,runId:'run-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),floor:1,routeStep:0,routeVersion:7,route:buildRoute(),gold:0,hp:modifiers.maxHp,maxHp:modifiers.maxHp,startingHandSize:modifiers.startingHandSize,ascensionLevel,deck:[...h.deck],wins:0,relics:[],potions:[],combat:null};}
function refreshTitleMenu(){ui.refreshTitleMenu(profileService.list().some(slot=>slot.occupied))}
const saveService = createSaveService({saveKey:()=>profileService.getSaveKey(activeProfile?.id),heroes:HEROES,buildRoute,getState:()=>s,setState:value=>{s=value},getEnemy:()=>enemy,setEnemy:value=>{enemy=value},getActiveNode:()=>activeNode,setActiveNode:value=>{activeNode=value},refreshTitleMenu,onSaveError:reason=>{ui.setSaveHint(reason==='invalid-state'?'存档失败：当前游戏状态无效，已保留上一次有效存档。':'存档失败：浏览器本地存储空间不足或不可用。')}});
profileService.setPayloadValidator(saveService.isValidPayload);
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



const rewardSystem=createRewardSystem({cards:CARD,relics:RELICS,potions:POTIONS});
const buildSynergySystem=createBuildSynergySystem({cards:CARD});
function grantRelic(){return rewardSystem.grantRelic(s)}
function grantPotion(){return rewardSystem.grantPotion(s)}
function renderRelics(){ui.renderRelics()}
let ui,nodeUI,combatController,profileController;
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
const finishRouteNode=()=>{if(s)s.pendingRewards=null;routeController.finishRouteNode();};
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
function renderCardDex(filter='all'){return ui.renderCardDex(filter)}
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
 heroes:HEROES,cards:CARD,acts:ACTS,nodeInfo:NODE_INFO,dexArchetype:DEX_ARCHETYPE,buildSynergySystem,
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
 getUpgradeId: rewardSystem.getUpgradeId,
 getRandomEvent: () => {
   const current = s;
   const act = activeNode?.act ?? Math.floor(((current?.routeStep || 0) + 1) / 15);
   current.eventsSeenByAct = current.eventsSeenByAct && typeof current.eventsSeenByAct === 'object' ? current.eventsSeenByAct : {};
   const selection = chooseEventForAct(EVENT_POOL, current.eventsSeenByAct[act] || []);
   if (!selection.event) throw new Error('No random events are available.');
   current.eventsSeenByAct[act] = selection.seenTitles;
   save();
   return selection.event;
 },
 showScreen: id => ui.show(id),
 onOpenShop: routeController.openShopStock,
 onUpgradeCard: routeController.upgradeCard,
 onPurchaseCard: routeController.purchaseCard,
 onPurchaseService: routeController.purchaseService,
 onRemoveCard: routeController.removeCard,
 onChooseEvent: routeController.chooseEvent
});
profileController = createProfileController({
 profileService,
 heroes: HEROES,
 storage: window.localStorage,
 window,
 getHighlightedSlotId: () => highlightedSlotId,
 setHighlightedSlotId: value => { highlightedSlotId = value; },
 getSelectedSlotId: () => selectedSlotId,
 setSelectedSlotId: value => { selectedSlotId = value; },
 getSelectedHero: () => selectedHero,
 setSelectedHero: value => { selectedHero = value; },
 getActiveProfile: () => activeProfile,
 setActiveProfile: value => { activeProfile = value; },
 getState: () => s,
 setState: value => { s = value; },
 setEnemy: value => { enemy = value; },
 setActiveNode: value => { activeNode = value; },
 saveService,
 getRouteController: () => routeController,
 getCombatController: () => combatController,
 getNodeUI: () => nodeUI,
 showScreen: id => show(id),
 renderProfiles,
 refreshTitleMenu
});
const dungeonController = createDungeonController({ document, window });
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
 events: Object.freeze({ createEventPool, chooseEventForAct }),
 save, load, hasSave, inspectSave:saveService.inspect, renderBattle, renderRouteMap, playCard, endTurn, enemyArt,
 ascension: Object.freeze({ getProgress:ascensionSystem.getProgress, getRunModifiers:ascensionSystem.getRunModifiers, getEnemyMultiplier:ascensionSystem.getEnemyMultiplier }),
 nodeScreens: Object.freeze({ openShop: nodeUI.showShop, openCamp: nodeUI.showCamp, showForgeChoices: nodeUI.showForgeChoices, showRandomEvent: nodeUI.showRandomEvent })
});
window.EmberQuestDebug = Object.freeze(debugApi);
developerCardEditor.load();
bindGameEvents({
 document,window,
 clicks:{
  openDeveloper:openDeveloper,
  openDungeonMode:()=>{show('dungeonMode');dungeonController.open()},
  startDungeon:()=>dungeonController.start(),
  dungeonAttack:()=>dungeonController.attack(),
  dungeonDodge:()=>dungeonController.dodge(),
  dungeonExit:()=>{dungeonController.stop();show('title')},
  dungeonRestart:()=>dungeonController.start(),
  dungeonResultExit:()=>{dungeonController.stop();show('title')},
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
