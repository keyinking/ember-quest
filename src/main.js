import { CARD, BASE_CARD_DATA, HEROES, ENEMIES } from './data/game-data.js';
import { createSaveService } from './core/save-service.js';
import { buildRoute, canSelectNode, completeNode } from './systems/route-system.js';
import { shuffleCards, drawCards as drawCombatCards, planEnemyIntent as planCombatIntent, calculateCardDamage, applyDamage, resolveEnemyTurn } from './systems/combat-rules.js';
import { createRewardSystem } from './systems/reward-system.js';
import { createEventPool } from './systems/event-system.js';
import { createGameUI } from './ui/game-ui.js';
import { bindGameEvents } from './ui/event-bindings.js';

const $=id=>document.getElementById(id),SAVE_KEY='emberQuestSave_v2';
function svgArt(kind){
const start='<svg viewBox="0 0 220 190" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#a75d55"/><stop offset="1" stop-color="#211827"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffcf85" stop-opacity=".9"/><stop offset="1" stop-color="#e45c43" stop-opacity="0"/></radialGradient></defs>';
const end='</svg>';
const art={
sword:'<rect width="220" height="190" fill="#392a37"/><circle cx="116" cy="85" r="82" fill="url(#glow)" opacity=".7"/><path d="M142 18 163 36 85 132 69 119Z" fill="#d8e2df" stroke="#fff0ce" stroke-width="3"/><path d="m69 119 16 13-26 28-13-12Z" fill="#986345"/><path d="m53 146 6 9-17 13 1-18Z" fill="#e2b36d"/><path d="M20 172q48-40 90-18" fill="none" stroke="#e88b55" stroke-width="6" opacity=".8"/>',
hammer:'<rect width="220" height="190" fill="#382c38"/><circle cx="112" cy="83" r="88" fill="url(#glow)" opacity=".55"/><path d="m90 33 24 4-16 112-24-4Z" fill="#a87956"/><path d="m42 27 105 12-7 44L35 71Z" fill="#87949a" stroke="#d5c8b4" stroke-width="4"/><path d="m42 27 18-13 99 10-12 15Z" fill="#c3c9c1"/><path d="M35 78q55 20 117-2" fill="none" stroke="#ef8c58" stroke-width="7"/>',
shield:'<rect width="220" height="190" fill="#28333c"/><circle cx="110" cy="88" r="90" fill="url(#glow)" opacity=".4"/><path d="M110 17 177 43 165 117Q145 158 110 177 75 158 55 117L43 43Z" fill="#557b85" stroke="#d4c49c" stroke-width="6"/><path d="M110 32 160 51 151 112Q136 140 110 155 84 140 69 112L60 51Z" fill="#283e50" stroke="#9dc3c0" stroke-width="3"/><path d="m110 50 10 37 34 2-27 21 10 34-27-21-27 21 10-34-27-21 34-2Z" fill="#f3c77b"/>',
eye:'<rect width="220" height="190" fill="#28243b"/><circle cx="110" cy="90" r="90" fill="url(#glow)" opacity=".38"/><path d="M18 94Q110 8 202 94 110 180 18 94Z" fill="#766b91" stroke="#d4c2c0" stroke-width="4"/><circle cx="110" cy="94" r="43" fill="#c5a66f"/><circle cx="110" cy="94" r="23" fill="#253d53"/><circle cx="110" cy="94" r="10" fill="#e8e5d5"/><path d="M110 34v-18m0 156v-18M44 94H25m170 0h-19" stroke="#e4bd80" stroke-width="4"/>',
fireball:'<rect width="220" height="190" fill="#3c202c"/><circle cx="110" cy="95" r="94" fill="url(#glow)"/><path d="M112 170Q40 139 82 78q7-16 8-48 41 38 42 70 17-14 20-34 40 75-40 104Z" fill="#f5a34f"/><path d="M111 151Q76 125 105 82q2 25 24 30 21 20-18 39Z" fill="#fff0b1"/><g fill="#ffc47a"><circle cx="45" cy="52" r="4"/><circle cx="177" cy="58" r="3"/><circle cx="55" cy="143" r="3"/></g>',
soul:'<rect width="220" height="190" fill="#29243a"/><circle cx="110" cy="90" r="92" fill="url(#glow)" opacity=".5"/><path d="M110 27Q166 64 148 113q-9 25-38 48-29-23-38-48-18-49 38-86Z" fill="#8e6c9d" stroke="#d5a9c7" stroke-width="4"/><path d="M109 48q-35 35-9 70 15 20 34 9-14 36-48 17-37-25-12-70Z" fill="#d8b3df"/><path d="M35 153q75-48 150 0" fill="none" stroke="#92b9a9" stroke-width="5" opacity=".8"/>',
slash:'<rect width="220" height="190" fill="#3b2430"/><circle cx="110" cy="95" r="88" fill="url(#glow)" opacity=".6"/><path d="M17 139Q92 14 204 45 125 57 55 167Z" fill="#f6b46a" opacity=".9"/><path d="M15 157Q104 45 199 73" fill="none" stroke="#fff0b8" stroke-width="8"/><path d="M27 174Q110 86 184 91" fill="none" stroke="#e65f48" stroke-width="6"/>',
rune:'<rect width="220" height="190" fill="#28313c"/><circle cx="110" cy="92" r="88" fill="url(#glow)" opacity=".35"/><circle cx="110" cy="92" r="57" fill="none" stroke="#a7c8bd" stroke-width="5"/><circle cx="110" cy="92" r="39" fill="none" stroke="#d7b87b" stroke-width="3"/><path d="m110 43 13 35 36 14-36 14-13 36-13-36-36-14 36-14Z" fill="#d7b87b"/><path d="M110 18v20m0 108v25M36 92h22m104 0h22" stroke="#c9ded0" stroke-width="4"/>',
spark:'<rect width="220" height="190" fill="#26303d"/><circle cx="110" cy="90" r="90" fill="url(#glow)" opacity=".45"/><path d="m114 19 15 54 43-20-30 47 39 22-55-3-16 53-12-54-52 7 42-31-31-42 48 24Z" fill="#f2d78d" stroke="#fff0c5" stroke-width="3"/><g fill="#f3d38a"><circle cx="38" cy="42" r="4"/><circle cx="183" cy="155" r="5"/><circle cx="50" cy="151" r="3"/></g>'
};
return start+(art[kind]||art.spark)+end;
}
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
let s=null,enemy=null,logLines=[],selectedHero='knight',activeNode=null;
const NODE_INFO={combat:{icon:'⚔',name:'普通战斗',desc:'普通战斗，胜利获得金币与卡牌。'},elite:{icon:'✧',name:'精英战斗',desc:'高风险战斗，奖励更丰厚。'},rest:{icon:'♨',name:'营火',desc:'恢复生命或锻造卡牌。'},event:{icon:'✦',name:'随机事件',desc:'未知事件与抉择。'},shop:{icon:'⌘',name:'流浪商店',desc:'购买卡牌与补给。'},treasure:{icon:'◈',name:'宝箱',desc:'获得金币与珍贵奖励。'},boss:{icon:'☠',name:'幕末守关者',desc:'击败守关者，完成本幕远征。'}};
const ACTS=[{name:'灰烬之径',subtitle:'被遗忘的王国',boss:'灰烬君王',bossKind:'warlock',hue:'#d58b65'},{name:'月蚀圣林',subtitle:'沉睡的古老森林',boss:'月蚀古树',bossKind:'tree',hue:'#83ad8a'},{name:'幽冥王庭',subtitle:'亡者的冠冕',boss:'冥府执政官',bossKind:'knight',hue:'#9c88c8'},{name:'星陨神殿',subtitle:'世界尽头的神谕',boss:'星陨巨像',bossKind:'warlock',hue:'#d5b36c'}];

function fresh(hero){let h=HEROES[hero];return {hero:hero,floor:1,routeStep:0,routeVersion:7,route:buildRoute(),gold:0,hp:h.hp,maxHp:h.hp,deck:[...h.deck],wins:0,relics:[],potions:[],combat:null};}
function refreshTitleMenu(){let b=$('continueRun');if(!b)return;let ready=hasSave();b.disabled=!ready;$('saveHint').textContent=ready?'已检测到本地冒险存档 · 进度自动保存':'暂无冒险存档 · 开始游戏后自动保存'}
const saveService = createSaveService({saveKey:SAVE_KEY,heroes:HEROES,buildRoute,getState:()=>s,setState:value=>{s=value},getEnemy:()=>enemy,setEnemy:value=>{enemy=value},getActiveNode:()=>activeNode,setActiveNode:value=>{activeNode=value},refreshTitleMenu,onSaveError:()=>{$('saveHint').textContent='存档失败：浏览器本地存储空间不足。'}});
function save(){saveService.save()}
function hasSave(){return saveService.hasSave()}
function load(){return saveService.load()}


function show(id){return ui.show(id)}
function updateTop(){return ui.updateTop()}
function characterSelect(){if(!HEROES[selectedHero])selectedHero='knight';$('characterChoices').innerHTML='';Object.keys(HEROES).forEach(id=>{let h=HEROES[id],el=document.createElement('div');el.className='panel choice'+(id===selectedHero?' selected':'');el.innerHTML='<div class="character-art">'+heroArt(id)+'</div><div class="character-name">'+h.name+'</div><div class="muted">'+h.title+'</div><span class="tag">'+h.role+'</span><p>'+h.desc+'</p><p class="muted" style="font-size:12px">'+h.passive+'</p><b class="gold">初始生命 '+h.hp+'</b>';el.onclick=()=>{selectedHero=id;characterSelect()};$('characterChoices').appendChild(el)});$('confirmCharacter').disabled=false;show('characters')}
function start(){activeNode=null;enemy=null;logLines=[];s=fresh(selectedHero);s.currentLane=null;save();show('map')}
function shuffle(cards){return shuffleCards(cards)}
const RELICS={emberHeart:{name:'余烬之心',desc:'每场战斗胜利后恢复 4 点生命。',icon:'♥'},ironAnchor:{name:'铁锚',desc:'每场战斗开始时获得 8 点格挡。',icon:'⚓'},firstLight:{name:'初光灯盏',desc:'每场战斗第一回合获得 1 点额外能量。',icon:'☼'},warDrum:{name:'战鼓',desc:'每打出 3 张攻击牌，获得 4 点格挡。',icon:'♬'},goldenCompass:{name:'黄金罗盘',desc:'获得金币时额外获得 5 枚金币。',icon:'✦'},bloodVial:{name:'鲜血圣杯',desc:'每场战斗胜利后恢复 2 点生命。',icon:'♜'},ashPendant:{name:'灰烬吊坠',desc:'战斗开始时抽 1 张牌。',icon:'◇'},merchantSeal:{name:'商人徽记',desc:'商店卡牌价格降低 15%。',icon:'▣'}};
const POTIONS={fire:{name:'烈焰药水',desc:'对敌人造成 15 点伤害。',icon:'🔥'},guard:{name:'磐石药水',desc:'获得 12 点格挡。',icon:'🛡'},heal:{name:'生命药水',desc:'恢复 12 点生命。',icon:'✚'}};
const rewardSystem=createRewardSystem({cards:CARD,relics:RELICS,potions:POTIONS});
function grantRelic(){return rewardSystem.grantRelic(s)}
function grantPotion(){return rewardSystem.grantPotion(s)}
function renderRelics(){let r=$('relicInventory'),p=$('potionInventory');if(!r||!p)return;r.innerHTML=(s.relics||[]).map(id=>'<span class="relic-chip" title="'+(RELICS[id]?.desc||'')+'">'+(RELICS[id]?.icon||'◇')+' '+(RELICS[id]?.name||id)+'</span>').join('')||'<span class="muted">尚无遗物</span>';p.innerHTML='';(s.potions||[]).forEach((id,i)=>{let d=POTIONS[id],b=document.createElement('button');b.className='potion-chip';b.textContent=(d?.icon||'✦')+' '+(d?.name||id);b.title=d?.desc||'';b.onclick=()=>usePotion(i);p.appendChild(b)});if(!s.potions.length)p.innerHTML='<span class="muted">空药水槽（最多 2 瓶）</span>'}
function usePotion(i){if(!s?.combat||!s.potions?.[i])return;let id=s.potions[i];if(id==='fire'){damageEnemy(15);log('使用烈焰药水，造成 15 点伤害。')}else if(id==='guard'){s.combat.block+=12;log('使用磐石药水，获得 12 点格挡。')}else if(id==='heal'){let n=Math.min(12,s.maxHp-s.hp);s.hp+=n;log('使用生命药水，恢复 '+n+' 点生命。')}s.potions.splice(i,1);if(enemy.hp<=0){winBattle();return}renderBattle();save()}
function planEnemyIntent(){return planCombatIntent(enemy)}
function chooseEnemy(){let act=ACTS[Math.min(3,Math.floor(((activeNode?.floor||1)-1)/15))],scale=1+Math.floor(((activeNode?.floor||1)-1)/15)*.34;let e=activeNode?.type==='boss'?{name:act.boss,hp:150+Math.floor(((activeNode.floor-1)/15)*48),damage:16+Math.floor(((activeNode.floor-1)/15)*4),kind:act.bossKind}:ENEMIES[Math.floor(Math.random()*ENEMIES.length)];if(activeNode?.type!=='boss')e={...e,hp:Math.round(e.hp*scale),damage:Math.round(e.damage*scale)};if(activeNode?.type==='elite'){e={...e,name:'精英 · '+e.name,hp:Math.round(e.hp*1.8),damage:Math.round(e.damage*1.45)}}enemy={...e,maxHp:e.hp,block:0,baseDamage:e.damage,nextAttackBonus:0,burn:0,vulnerable:0};planEnemyIntent()}
function beginBattle(){chooseEnemy();s.combat={turn:1,energy:3+(s.relics.includes('firstLight')?1:0),block:s.relics.includes('ironAnchor')?8:0,draw:shuffle([...s.deck]),discard:[],hand:[],passiveUsed:false,spellUsed:false,attackCount:0,strength:0,counter:0};logLines=[];drawCards(5);if(s.relics.includes('ashPendant'))drawCards(1);show('battle');renderBattle();log('遭遇 '+enemy.name+'！'+(activeNode?.type==='elite'?'精英敌人拥有更高生命与攻击力。':activeNode?.type==='boss'?'最终守关者现身！':'观察敌人的意图，规划你的出牌顺序。'));save()}
function drawCards(count){drawCombatCards(s.combat,count)}
function log(t){logLines.unshift(t);$('battleLog').innerHTML=logLines.slice(0,5).map(x=>'<div>› '+x+'</div>').join('')}
function renderBattle(){return ui.renderBattle()}
function inspectPile(type){if(!s?.combat)return;let cards=type==='draw'?s.combat.draw:s.combat.discard;$('pileTitle').textContent=(type==='draw'?'抽牌堆':'弃牌堆')+' · '+cards.length+' 张';$('pileCards').innerHTML='';if(!cards.length){$('pileCards').innerHTML='<p class="muted">这里暂时没有卡牌。</p>'}else cards.forEach((id,i)=>{let d=CARD[id],el=document.createElement('div');el.className='pile-card';el.innerHTML='<b>'+d.name+'</b><small>'+d.desc+'</small><small>'+d.type+' · '+d.cost+' 能量 · '+(i+1)+'</small>';$('pileCards').appendChild(el)});$('pileModal').hidden=false}
function effect(text,type='damage',target='enemyFighter'){let h=$(target)||$('battleScene'),e=document.createElement('div');e.className='fx '+type;e.textContent=text;h.appendChild(e);setTimeout(()=>e.remove(),1050)}
function damageEnemy(amount){
 const result=applyDamage(enemy,amount);
 if(result.blocked)effect('格挡 '+result.blocked,'block','enemyFighter');
 if(result.hit){effect('-'+result.hit,'damage','enemyFighter');let fighter=$('enemyFighter');fighter.classList.remove('shake');void fighter.offsetWidth;fighter.classList.add('shake','impact');setTimeout(()=>fighter.classList.remove('impact'),420)}
 log('对 '+enemy.name+' 造成 '+result.hit+' 点伤害。');
 $('enemyHp').textContent='生命 '+enemy.hp+'/'+enemy.maxHp;
 $('enemyBar').style.width=Math.max(0,enemy.hp/enemy.maxHp*100)+'%';
 return result;
}
function resolveCardPlay(i){let c=s.combat,id=c.hand[i],d=CARD[id];if(!d||c.energy<d.cost)return;c.energy-=d.cost;c.hand.splice(i,1);c.discard.push(id);let {damage:dmg,resonance}=calculateCardDamage({card:d,hero:s.hero,combat:c});if(resonance){c.spellUsed=true;log('余烬共鸣：法术伤害 +2。')}if(dmg){$('battleScene').classList.add('impact-player');setTimeout(()=>$('battleScene').classList.remove('impact-player'),320);damageEnemy(dmg)}if(d.burn){enemy.burn=(enemy.burn||0)+d.burn;effect('灼烧 +'+d.burn,'magic','enemyFighter');log('施加 '+d.burn+' 点灼烧。')}if(d.vulnerable){enemy.vulnerable=Math.max(enemy.vulnerable||0,d.vulnerable);effect('易伤','magic','enemyFighter');log('敌人陷入易伤状态。')}if(d.strength){c.strength=(c.strength||0)+d.strength;effect('力量 +'+d.strength,'buff','playerArt');log('力量提高 '+d.strength+' 点。')}if(d.counter){c.counter=Math.max(c.counter||0,d.counter);effect('反击架势','buff','playerArt');log('进入反击架势。')}if(d.type==='攻击'){c.attackCount=(c.attackCount||0)+1;if(s.relics.includes('warDrum')&&c.attackCount%3===0){c.block+=4;effect('格挡 +4','block','playerArt');log('战鼓：获得 4 点格挡。')}}if(d.block){let v=d.block;if(s.hero==='knight'&&!c.passiveUsed){v+=2;c.passiveUsed=true;log('坚守：额外获得 2 点格挡。')}c.block+=v;effect('格挡 +'+v,'block','playerArt');log('获得 '+v+' 点格挡。')}if(d.heal){let v=Math.min(d.heal,s.maxHp-s.hp);s.hp+=v;effect('+'+v,'heal','playerArt');log('恢复 '+v+' 点生命。')}if(d.draw)drawCards(d.draw);if(enemy.hp<=0){setTimeout(winBattle,240);return}renderBattle();save()}
let cardActionBusy=false;function playCard(i){if(cardActionBusy||!s?.combat)return;let c=s.combat,id=c.hand[i],d=CARD[id];if(!d||c.energy<d.cost)return;cardActionBusy=true;let el=$('hand').children[i];if(el){el.classList.add('selected','playing');el.style.setProperty('--play-lift','-26px')}let target=d.type==='攻击'?'enemyFighter':'playerArt';$('battleScene').classList.add(d.type==='攻击'?'player-casting':'player-channeling');setTimeout(()=>{try{resolveCardPlay(i)}finally{cardActionBusy=false;$('battleScene').classList.remove('player-casting','player-channeling')}},210)}
function endTurn(){
 if(cardActionBusy||!s?.combat||!enemy||enemy.hp<=0)return;
 cardActionBusy=true;
 const fighter=$('enemyFighter'),scene=$('battleScene');
 fighter.classList.add('enemy-attacking');
 scene.classList.add('enemy-phase');
 setTimeout(()=>{
  try{resolveEndTurn(true)}
  finally{
   fighter.classList.remove('enemy-attacking');
   scene.classList.remove('enemy-phase');
   cardActionBusy=false;
  }
 },360);
}
function resolveEndTurn(fromEndTurn=false){
 if((cardActionBusy&&!fromEndTurn)||!s?.combat||!enemy)return;
 const c=s.combat;
 const outcome=resolveEnemyTurn({enemy,combat:c,playerHp:s.hp});
 s.hp=outcome.playerHp;
 if(outcome.burnDamage){
  log('灼烧造成 '+outcome.burnDamage+' 点伤害。');
  effect('-'+outcome.burnDamage,'damage','enemyFighter');
  $('enemyFighter').classList.add('impact');
 }
 if(outcome.defeatedByBurn){winBattle();return}
 if(outcome.intent==='attack'){
  const player=document.querySelector('.fighter.player');
  player.classList.remove('player-hit','player-guard');void player.offsetWidth;
  player.classList.add(outcome.blocked?'player-guard':'player-hit');
  log(enemy.name+' 发动攻击，造成 '+outcome.playerDamage+' 点伤害。');
  effect(outcome.playerDamage>0?'-'+outcome.playerDamage:'格挡 '+outcome.blocked,'playerArt',outcome.playerDamage>0?'damage':'blocked');
  if(outcome.blocked>0&&outcome.playerDamage>0)effect('格挡 '+outcome.blocked,'playerArt','blocked');
  if(outcome.counter){log('反击造成 '+outcome.counter.hit+' 点伤害。');if(outcome.counter.blocked)effect('格挡 '+outcome.counter.blocked,'block','enemyFighter');if(outcome.counter.hit)effect('-'+outcome.counter.hit,'damage','enemyFighter')}
 }else if(outcome.intent==='defend'){
  log(enemy.name+' 采取防御，获得 9 点格挡。');effect('格挡 +9','enemyFighter','blocked');
 }else{
  log(enemy.name+' 正在蓄力，下一次攻击伤害提高 5 点。');effect('蓄力','enemyFighter','buff');
 }
 if(outcome.defeated){winBattle();return}
 if(s.hp<=0){save();$('deathStats').textContent='使用 '+HEROES[s.hero].name+' 抵达第 '+s.floor+' 层 · 击败 '+s.wins+' 个敌人';show('dead');return}
 c.discard.push(...c.hand);c.hand=[];c.block=0;log('回合结束：未保留的格挡已清除。');
 c.turn++;c.energy=3;c.passiveUsed=false;c.spellUsed=false;c.counter=0;
 drawCards(5);planEnemyIntent();renderBattle();save();
}
function rarityLabel(r){return ({common:'普通',uncommon:'罕见',rare:'稀有',epic:'稀有',legendary:'稀有'})[r||'common']}
function cardMarkup(id,extra=''){let d=CARD[id],r=d.rarity||'common';return '<div class="card-art">'+svgArt(d.art)+'</div><div class="card-cost">'+d.cost+'</div><div class="card-title">'+d.name+'</div><p class="card-desc">'+d.desc+'</p><div class="card-type">'+d.type+' · <span class="rarity rarity-'+r+'">'+rarityLabel(r)+'</span></div>'}
function rollRewardCards(type){return rewardSystem.rollRewardCards(type)}
function winBattle(){
 const {earned,relicDrop,potionDrop}=rewardSystem.applyVictoryRewards(s,activeNode?.type);save();
 $('rewardText').textContent='击败 '+enemy.name+'！获得金币 '+earned+'。'+(relicDrop?'获得遗物：'+relicDrop+'。':'')+(potionDrop?'额外获得一瓶随机药水。':'')+'选择一张卡牌加入牌组。';
 let ids=rollRewardCards(activeNode?.type);$('rewardCards').innerHTML='';
 ids.forEach(id=>{let d=CARD[id],r=d.rarity||'common',el=document.createElement('div');el.className='panel choice reward-card rarity-'+r;
 el.innerHTML='<div style="max-width:175px;margin:auto">'+svgArt(d.art)+'</div><h3 class="gold">'+d.name+'</h3><p>'+d.desc+'</p><span class="rarity rarity-'+r+'">'+rarityLabel(r)+'</span> <span class="tag">'+d.type+' · 能量 '+d.cost+'</span>';
 el.onclick=()=>{s.deck.push(id);finishRouteNode()};$('rewardCards').appendChild(el)});
 $('skipReward').textContent=activeNode?.type==='boss'?(activeNode.floor===60?'完成远征':'进入下一幕'):'跳过奖励';show('reward');
}
function showCamp(){ $('forgeChoices').innerHTML='';show('camp')}
function forgeable(id){return rewardSystem.forgeable(id)}
function showForgeChoices(){
 let box=$('forgeChoices');box.innerHTML='<h3 class="gold" style="grid-column:1/-1">选择要锻造的卡牌</h3>';
 let found=0;s.deck.forEach((id,index)=>{if(!forgeable(id))return;found++;let d=CARD[id],upgrade=({strike:'strikePlus',guard:'guardPlus',heavy:'heavyPlus',flame:'flamePlus'})[id],u=CARD[upgrade],el=document.createElement('button');el.className='panel choice';el.innerHTML='<div style="max-width:145px;margin:auto">'+svgArt(d.art)+'</div><b>'+d.name+' → '+u.name+'</b><p class="muted">'+d.desc+'</p><p class="gold">强化后：'+u.desc+'</p>';el.onclick=()=>{const upgraded=rewardSystem.upgradeCard(s,index);if(!upgraded)return;save();alert('锻造完成：'+u.name);finishRouteNode();};box.appendChild(el)});
 if(!found)box.innerHTML+='<p class="muted">当前牌组没有可锻造的卡牌。打击、防御、重击和火球术可以进行强化。</p>';
}
function toastGame(t){let old=$('forgeToast');if(!old){old=document.createElement('p');old.id='forgeToast';old.className='gold';$('forgeChoices').appendChild(old)}old.textContent=t}
function showShop(){rewardSystem.createShopStock(s);renderShop();show('shop')}
function renderShop(){
 $('shopGold').textContent='金币：'+s.gold;$('shopCards').innerHTML='';
 s.shopStock.forEach((item,i)=>{
  let d=CARD[item.id],r=d.rarity||'common',el=document.createElement('button');
  el.className='panel shop-card rarity-'+r+(s.shopSelected===i?' selected':'');el.disabled=item.sold;
  el.innerHTML=cardMarkup(item.id)+'<p class="price">'+(item.sold?'已售出':item.price+' 金币')+'</p>';
  el.onclick=()=>{s.shopSelected=i;renderShop()};
  $('shopCards').appendChild(el);
 });
 let buy=$('shopBuySelected'),chosen=s.shopStock[s.shopSelected];
 buy.disabled=!chosen||chosen.sold||s.gold<chosen.price;
 buy.textContent=chosen&&!chosen.sold?'购买 '+CARD[chosen.id].name+' · '+chosen.price+' 金币':'选择一张卡牌后购买';
 buy.onclick=()=>{let item=s.shopStock[s.shopSelected];if(!item||item.sold)return;if(s.gold<item.price){alert('金币不足。');return}if(!confirm('确认购买「'+CARD[item.id].name+'」？价格：'+item.price+' 金币。'))return;const result=rewardSystem.purchaseCard(s,s.shopSelected);if(!result.ok){alert(result.reason==='gold'?'金币不足。':'商品不可购买。');return}save();renderShop()};
 const services=[{id:'heal',name:'恢复 20 点生命',price:35},{id:'remove',name:'移除一张牌',price:60},{id:'vitality',name:'强化体魄（最大生命 +4）',price:75},{id:'potion',name:'购买随机药水',price:45}];
 $('shopServices').innerHTML='';
 services.forEach((item)=>{let b=document.createElement('button');b.className='panel choice';b.innerHTML='<b class="gold">'+item.name+'</b><p class="muted">'+item.price+' 金币</p>';b.onclick=()=>{if(item.id==='remove'){if(s.gold<item.price){alert('金币不足。');return}showRemoveCards();return}if(!confirm('确认购买 '+item.name+'？'))return;const result=rewardSystem.purchaseService(s,item.id);if(!result.ok){alert(result.reason==='potion-capacity'?'药水槽已满，最多携带两瓶。':'金币不足。');return}save();renderShop()};$('shopServices').appendChild(b)});
}
function showRemoveCards(){
 let box=$('shopServices');box.innerHTML='<h3 class="gold" style="grid-column:1/-1">选择一张要移除的卡牌（60 金币）</h3>';
 s.deck.forEach((id,i)=>{let d=CARD[id],b=document.createElement('button');b.className='panel choice';b.innerHTML='<b>'+d.name+'</b><p class="muted">'+d.desc+'</p>';b.onclick=()=>{if(s.gold<60){alert('金币不足。');return}if(!confirm('花费 60 金币移除 '+d.name+'？'))return;const result=rewardSystem.removeCard(s,i,60);if(!result.ok){alert('无法移除这张卡牌。');return}save();renderShop()};box.appendChild(b)});
}
function renderRouteMap(){return ui.renderRouteMap()}


const EVENT_POOL=createEventPool({getState:()=>s,addRandomCard:(state,kind)=>rewardSystem.addRandomCard(state,kind),grantPotion:state=>rewardSystem.grantPotion(state),grantRelic:state=>rewardSystem.grantRelic(state)});
function addRandomCard(kind){return rewardSystem.addRandomCard(s,kind)}
function showRandomEvent(){let ev=EVENT_POOL[Math.floor(Math.random()*EVENT_POOL.length)];$('eventTitle').textContent=ev.title;$('eventDescription').textContent=ev.desc;$('eventChoices').innerHTML='';ev.choices.forEach(choice=>{let b=document.createElement('button');b.className='panel choice event-choice';b.disabled=!choice.can();b.innerHTML='<strong>'+choice.title+'</strong><small>'+choice.desc+'</small><span class="tag">'+(b.disabled?'当前条件不满足':'选择此项')+'</span>';b.onclick=()=>{choice.apply();save();finishRouteNode()};$('eventChoices').appendChild(b)});$('eventFootnote').textContent='生命 '+s.hp+'/'+s.maxHp+' · 金币 '+s.gold+' · 药水 '+s.potions.length+'/2';show('event')}
function selectRouteNode(node){
 if(!canSelectNode(s,node))return;
 activeNode=node;save();
 if(['combat','elite','boss'].includes(node.type)){beginBattle();return}
 if(node.type==='rest'){showCamp();return}
 if(node.type==='event'){showRandomEvent();return}
 if(node.type==='shop'){showShop();return}
 if(node.type==='treasure'){s.gold+=45;alert('打开宝箱，获得 45 枚金币。');finishRouteNode();return}
}
function finishRouteNode(){if(!activeNode)return;const progress=completeNode(s,activeNode);let boss=progress.boss,ai=progress.actIndex;if(boss&&ai<3){let heal=Math.ceil(s.maxHp*.22);s.hp=Math.min(s.maxHp,s.hp+heal);s.gold+=50;$('routeNotice').textContent='幕间休整：获得 50 金币，恢复 '+heal+' 点生命。新的区域已经开启。'}else if(boss){save();$('deathStats').textContent='征服四幕 · 击败 '+s.wins+' 个敌人 · 剩余生命 '+s.hp+'/'+s.maxHp;$('dead').querySelector('h1').textContent='远征胜利';$('dead').querySelector('.hero p').textContent='四枚灰烬印记已集齐，世界的火种重归你手。';show('dead');return}save();activeNode=null;show('map')}

const DEX_ARCHETYPE={strike:'力量/进攻',heavy:'力量/进攻',strikePlus:'力量/进攻',heavyPlus:'力量/进攻',riposte:'防御反击',guard:'防御/格挡',guardPlus:'防御/格挡',ward:'防御/格挡',sweep:'攻防一体',iron:'防御/过牌',focus:'过牌/循环',flame:'法术爆发',flamePlus:'法术爆发',spark:'法术/低费',meteor:'法术爆发',ashnova:'法术/过牌',soulstorm:'法术/过牌',worldfire:'法术终结',drain:'法术/续航',phoenix:'法术/续航',battleFervor:'力量成长',emberBrand:'灼烧持续伤害',cinderTrap:'灼烧持续伤害',infernalBrand:'灼烧爆发',exposeWeakness:'易伤/过牌',riposteGuard:'格挡反击',battleRhythm:'力量/过牌',soulHarvest:'法术续航',flameCyclone:'抽牌循环',ashenBulwark:'高额格挡',overwhelmingForce:'力量终结',phoenixSpark:'灼烧低费',quickInsight:'抽牌循环'};function renderCardDex(filter='all'){return ui.renderCardDex(filter)}const DEV_OVERRIDES_KEY='emberQuestDevOverrides_v1',DEV_CUSTOM_KEY='emberQuestDevCustom_v1';let devOverrides={},devCustom={},devEditingId=null;function loadDeveloperCards(){try{devOverrides=JSON.parse(localStorage.getItem(DEV_OVERRIDES_KEY)||'{}');devCustom=JSON.parse(localStorage.getItem(DEV_CUSTOM_KEY)||'{}');Object.entries(devCustom).forEach(([id,d])=>CARD[id]=d);Object.entries(devOverrides).forEach(([id,d])=>{if(CARD[id])CARD[id]=d})}catch(e){devOverrides={};devCustom={}}}function persistDeveloperCards(){localStorage.setItem(DEV_OVERRIDES_KEY,JSON.stringify(devOverrides));localStorage.setItem(DEV_CUSTOM_KEY,JSON.stringify(devCustom))}function resetDevEditor(){devEditingId=null;let del=$('devDeleteCard');if(del)del.remove();$('devCardId').disabled=false;['devCardId','devCardName','devCardDesc'].forEach(id=>$(id).value='');$('devCost').value=1;$('devType').value='攻击';$('devRarity').value='common';['devDamage','devBlock','devDraw','devHeal'].forEach(id=>$(id).value=0);$('devArt').value='sword';$('devStatus').textContent='填写信息后保存新卡牌。'}function editDevCard(id){let d=CARD[id];if(!d)return;devEditingId=id;$('devCardId').value=id;$('devCardId').disabled=true;$('devCardName').value=d.name;$('devCardDesc').value=d.desc;$('devCost').value=d.cost;$('devType').value=d.type;$('devRarity').value=d.rarity||'common';$('devDamage').value=d.damage||0;$('devBlock').value=d.block||0;$('devDraw').value=d.draw||0;$('devHeal').value=d.heal||0;$('devArt').value=d.art||'spark';$('devStatus').textContent='正在编辑：'+d.name;let del=$('devDeleteCard');if(!del){del=document.createElement('button');del.id='devDeleteCard';del.textContent='删除自定义卡 / 恢复默认';$('devSaveCard').parentNode.appendChild(del)}del.onclick=()=>deleteDevCard(id)}function renderDevLibrary(){let q=($('devSearch').value||'').trim().toLowerCase(),ids=Object.keys(CARD).filter(id=>(id+' '+CARD[id].name).toLowerCase().includes(q)).sort((a,b)=>CARD[a].name.localeCompare(CARD[b].name));$('devCardCount').textContent='（'+ids.length+' 张）';$('devCardList').innerHTML='';ids.forEach(id=>{let d=CARD[id],el=document.createElement('button');el.className='panel dev-card-item';el.innerHTML='<b>'+d.name+'</b><small>'+id+' · '+rarityLabel(d.rarity)+' · '+d.cost+' 能量</small><small>'+d.desc+'</small>';el.onclick=()=>editDevCard(id);$('devCardList').appendChild(el)})}function saveDevCard(){let id=devEditingId||$('devCardId').value.trim()||('custom_'+Date.now().toString(36)),name=$('devCardName').value.trim(),desc=$('devCardDesc').value.trim();if(!name||!desc){$('devStatus').textContent='卡牌名称和描述不能为空。';return}let d={name,cost:Math.max(0,Math.min(5,Number($('devCost').value)||0)),type:$('devType').value,desc,rarity:$('devRarity').value,damage:Math.max(0,Number($('devDamage').value)||0),block:Math.max(0,Number($('devBlock').value)||0),draw:Math.max(0,Math.min(10,Number($('devDraw').value)||0)),heal:Math.max(0,Number($('devHeal').value)||0),art:$('devArt').value};if(devEditingId||BASE_CARD_DATA[id])devOverrides[id]=d;else devCustom[id]=d;CARD[id]=d;persistDeveloperCards();$('devCardId').disabled=false;$('devStatus').textContent='已保存：'+name+'。图鉴、奖励和商店已同步。';renderDevLibrary()}function deleteDevCard(id){if(BASE_CARD_DATA[id]){if(!confirm('恢复「'+CARD[id].name+'」的默认数值？'))return;delete devOverrides[id];CARD[id]=BASE_CARD_DATA[id]}else{if(!confirm('删除自定义卡牌「'+CARD[id].name+'」？'))return;delete devCustom[id];delete CARD[id]}persistDeveloperCards();resetDevEditor();renderDevLibrary()}function openDeveloper(){resetDevEditor();renderDevLibrary();show('developer')}function deckView(){return ui.deckView()}
const ui=createGameUI({
 document,window,getById:id=>document.getElementById(id),getState:()=>s,getEnemy:()=>enemy,
 heroes:HEROES,cards:CARD,acts:ACTS,nodeInfo:NODE_INFO,dexArchetype:DEX_ARCHETYPE,
 renderRelics,enemyArt,heroArt,cardMarkup,rarityLabel,svgArt,playCard,selectRouteNode,buildRoute,canSelectNode
});
const debugApi = {};
Object.defineProperties(debugApi, {
 state: { get: () => s, set: value => { s = value; } },
 enemy: { get: () => enemy, set: value => { enemy = value; } },
 cardActionBusy: { get: () => cardActionBusy }
});
Object.assign(debugApi, {
 data: Object.freeze({ CARD, BASE_CARD_DATA, HEROES, ENEMIES }),
 route: Object.freeze({ buildRoute, canSelectNode, completeNode }),
 combatRules: Object.freeze({ shuffleCards, drawCards: drawCombatCards, planEnemyIntent: planCombatIntent, calculateCardDamage, applyDamage, resolveEnemyTurn }),
 rewards: Object.freeze({ createRewardSystem }),
 events: Object.freeze({ createEventPool }),
 save, load, hasSave, renderBattle, renderRouteMap, playCard, endTurn, enemyArt
});
window.EmberQuestDebug = Object.freeze(debugApi);
loadDeveloperCards();
bindGameEvents({
 document,window,
 clicks:{
  openDeveloper:openDeveloper,
  developerBack:()=>show('title'),
  devSaveCard:saveDevCard,
  devNewCard:resetDevEditor,
  openCardDex:()=>{renderCardDex('all');show('cardDex')},
  cardDexBack:()=>show('title'),
  newRun:()=>{if(s&&!confirm('开始新远征将覆盖当前进度，确定吗？'))return;characterSelect()},
  confirmCharacter:start,
  continueRun:()=>{if(!load()){refreshTitleMenu();return}if(s.combat&&enemy){logLines=[];show('battle');renderBattle();log('已恢复上次战斗。')}else show('map')},
  saveBtn:()=>{if(s){save();alert('存档已保存到当前浏览器。')}else alert('当前没有进行中的远征。')},
  loadBtn:()=>{if(load()){show('map');alert('存档读取成功。')}else alert('没有找到有效存档。')},
  deckNode:deckView,
  endTurn:endTurn,
  drawPileBtn:()=>inspectPile('draw'),
  discardPileBtn:()=>inspectPile('discard'),
  closePileModal:()=>{$('pileModal').hidden=true},
  campBack:()=>finishRouteNode(),
  campRest:()=>{rewardSystem.rest(s);finishRouteNode()},
  campForge:showForgeChoices,
  shopBack:()=>finishRouteNode(),
  fleeBtn:()=>{if(confirm('确定撤退？本次战斗不会获得奖励。')){s.combat=null;save();show('map')}},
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
