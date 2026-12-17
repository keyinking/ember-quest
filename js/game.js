function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function renderPendingReward(){let r=s?.pendingReward;if(!r||!activeNode)return false;$('rewardText').textContent='击败 '+r.enemyName+'！获得金币 '+r.earned+'。'+(r.relicDrop?'获得遗物：'+r.relicDrop+'。':'')+(r.potionDrop?'额外获得一瓶随机药水。':'')+'选择一张卡牌加入牌组。';$('rewardCards').innerHTML='';r.cards.filter(id=>CARD[id]).forEach(id=>{let d=CARD[id],rarity=d.rarity||'common',el=document.createElement('div');el.className='panel choice reward-card rarity-'+rarity;el.innerHTML='<div style="max-width:175px;margin:auto">'+svgArt(d.art)+'</div><h3 class="gold">'+escapeHtml(d.name)+'</h3><p>'+escapeHtml(d.desc)+'</p><span class="rarity rarity-'+rarity+'">'+rarityLabel(rarity)+'</span> <span class="tag">'+escapeHtml(d.type)+' · 能量 '+d.cost+'</span>';el.onclick=()=>{s.deck.push(id);s.pendingReward=null;finishRouteNode()};$('rewardCards').appendChild(el)});$('skipReward').textContent=activeNode.type==='boss'?(activeNode.floor===60?'完成远征':'进入下一幕'):'跳过奖励';show('reward');return true}

const $=id=>document.getElementById(id),SAVE_KEY='emberQuestSave_v2',SETTINGS_KEY='emberQuestSettings_v1',gameStorage=window.emberQuestDesktop?.storage||localStorage;
const DEFAULT_SETTINGS=Object.freeze({soundEnabled:true,sfxVolume:65,uiScale:100,reduceMotion:false});
let gameSettings={...DEFAULT_SETTINGS},audioContext=null,settingsReturnScreen='title';
function loadSettings(){try{let saved=JSON.parse(gameStorage.getItem(SETTINGS_KEY)||'{}');gameSettings={soundEnabled:typeof saved.soundEnabled==='boolean'?saved.soundEnabled:DEFAULT_SETTINGS.soundEnabled,sfxVolume:Math.max(0,Math.min(100,Number.isFinite(Number(saved.sfxVolume))?Number(saved.sfxVolume):DEFAULT_SETTINGS.sfxVolume)),uiScale:[90,100,110,120].includes(Number(saved.uiScale))?Number(saved.uiScale):DEFAULT_SETTINGS.uiScale,reduceMotion:typeof saved.reduceMotion==='boolean'?saved.reduceMotion:DEFAULT_SETTINGS.reduceMotion}}catch(e){gameSettings={...DEFAULT_SETTINGS}}}
function saveSettings(){try{gameStorage.setItem(SETTINGS_KEY,JSON.stringify(gameSettings));$('settingSaveStatus').textContent='设置已保存在本机'}catch(e){$('settingSaveStatus').textContent='设置保存失败：'+e.message}}
function applySettings(){document.documentElement.style.setProperty('--ui-zoom',String(gameSettings.uiScale/100));document.documentElement.classList.toggle('reduce-motion',gameSettings.reduceMotion);if($('settingSoundEnabled'))$('settingSoundEnabled').checked=gameSettings.soundEnabled;if($('settingSfxVolume'))$('settingSfxVolume').value=gameSettings.sfxVolume;if($('settingSfxValue'))$('settingSfxValue').textContent=gameSettings.sfxVolume+'%';if($('settingUiScale'))$('settingUiScale').value=String(gameSettings.uiScale);if($('settingReducedMotion'))$('settingReducedMotion').checked=gameSettings.reduceMotion}
function updateSetting(key,value){gameSettings={...gameSettings,[key]:value};applySettings();saveSettings()}
function openSettings(){const current=document.body.dataset.screen;settingsReturnScreen=current&&current!=='settings'?current:'title';applySettings();show('settings')}
function closeSettings(){saveSettings();show(settingsReturnScreen||'title')}
function playSfx(kind='ui'){if(!gameSettings.soundEnabled||gameSettings.sfxVolume<=0)return;try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;if(!audioContext)audioContext=new Ctx();if(audioContext.state==='suspended')audioContext.resume();const presets={ui:[520,760,.07,'sine'],attack:[190,74,.16,'sawtooth'],spell:[360,900,.24,'triangle'],buff:[460,980,.2,'sine'],hit:[125,48,.12,'square'],enemy:[145,62,.18,'sawtooth'],victory:[420,980,.38,'sine']};const [from,to,duration,wave]=presets[kind]||presets.ui,now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(Math.max(24,to),now+duration);gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime((gameSettings.sfxVolume/100)*.075,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+duration+.015)}catch(e){/* Audio is optional; gameplay must continue if it is unavailable. */}}
function bindSettings(){loadSettings();applySettings();$('openSettings').onclick=openSettings;$('openSettingsHome').onclick=openSettings;$('settingsBack').onclick=closeSettings;$('settingSoundEnabled').onchange=v=>updateSetting('soundEnabled',v.target.checked);$('settingSfxVolume').oninput=v=>updateSetting('sfxVolume',Number(v.target.value));$('settingUiScale').onchange=v=>updateSetting('uiScale',Number(v.target.value));$('settingReducedMotion').onchange=v=>updateSetting('reduceMotion',v.target.checked);$('settingSoundPreview').onclick=()=>playSfx('victory');$('settingReset').onclick=()=>{gameSettings={...DEFAULT_SETTINGS};applySettings();saveSettings();playSfx('ui')}}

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
};Object.keys(CARD).forEach(id=>{let r=CARD[id].rarity||'common';CARD[id].rarity=({epic:'rare',legendary:'rare',rare:'uncommon'})[r]||r});Object.assign(CARD,EXTRA_CARDS);Object.assign(CARD,{
battleFervor:{name:'战意沸腾',cost:1,type:'技能',desc:'本场战斗获得 2 点力量。',strength:2,art:'hammer',rarity:'uncommon',archetype:'力量'},
emberBrand:{name:'余烬烙印',cost:1,type:'法术',desc:'造成 6 点伤害，施加 5 点灼烧。',damage:6,burn:5,art:'fireball',rarity:'uncommon',archetype:'灼烧'},
cinderTrap:{name:'灰烬陷阱',cost:2,type:'法术',desc:'施加 9 点灼烧。',burn:9,art:'spark',rarity:'rare',archetype:'灼烧'},
infernalBrand:{name:'炼狱烙印',cost:2,type:'法术',desc:'造成 10 点伤害，施加 7 点灼烧。',damage:10,burn:7,art:'fireball',rarity:'rare',archetype:'灼烧'},
exposeWeakness:{name:'破绽洞察',cost:1,type:'技能',desc:'使敌人易伤 2 回合，抽 1 张牌。',vulnerable:2,draw:1,art:'eye',rarity:'uncommon',archetype:'易伤'},
riposteGuard:{name:'荆棘架势',cost:1,type:'技能',desc:'获得 10 点格挡，本回合受到攻击时反弹 5 点伤害。',block:10,counter:5,art:'shield',rarity:'uncommon',archetype:'格挡反击'},
battleRhythm:{name:'战斗节奏',cost:1,type:'技能',desc:'获得 1 点力量，抽 1 张牌。',strength:1,draw:1,art:'rune',rarity:'rare',archetype:'力量/过牌'},
soulHarvest:{name:'灵魂收割',cost:2,type:'法术',desc:'造成 12 点伤害，恢复 5 点生命。',damage:12,heal:5,art:'soul',rarity:'rare',archetype:'法术续航'},
flameCyclone:{name:'焰流循环',cost:1,type:'法术',desc:'造成 7 点伤害，抽 2 张牌。',damage:7,draw:2,art:'spark',rarity:'rare',archetype:'抽牌循环'},
ashenBulwark:{name:'余烬壁垒',cost:2,type:'技能',desc:'获得 20 点格挡。',block:20,art:'shield',rarity:'rare',archetype:'格挡'},
overwhelmingForce:{name:'势不可挡',cost:3,type:'攻击',desc:'造成 24 点伤害；每点力量额外增加 3 点伤害。',damage:24,strengthMultiplier:3,art:'hammer',rarity:'rare',archetype:'力量'},
phoenixSpark:{name:'凤凰火种',cost:0,type:'法术',desc:'造成 4 点伤害，施加 3 点灼烧。',damage:4,burn:3,art:'fireball',rarity:'uncommon',archetype:'灼烧'},
quickInsight:{name:'瞬息洞察',cost:0,type:'技能',desc:'抽 2 张牌。',draw:2,art:'eye',rarity:'uncommon',archetype:'抽牌循环'}
});const BASE_CARD_DATA=JSON.parse(JSON.stringify(CARD));
const HEROES={
knight:{name:'灰烬骑士',title:'不屈的守誓者',role:'近战 · 格挡 · 重击',hp:72,icon:'knight',desc:'以古老誓约守护残存的火种。擅长格挡、蓄势与高额单体伤害。',deck:['strike','strike','strike','strike','guard','guard','guard','heavy','iron','sweep'],passive:'坚守：每场战斗首次获得格挡时，额外获得 2 点格挡。'},
witch:{name:'焰语巫女',title:'灰烬的引路人',role:'法术 · 抽牌 · 灼烧',hp:54,icon:'witch',desc:'聆听余烬深处的低语，将火焰与灵魂化为武器。擅长法术连击与灵活过牌。',deck:['strike','strike','guard','focus','focus','flame','flame','drain','spark','spark'],passive:'余烬共鸣：每回合第一张法术牌造成伤害时，额外造成 2 点伤害。'}
};
const ENEMIES=[
{name:'腐化树妖',hp:38,damage:7,kind:'tree',desc:'盘根错节的古树吞噬了森林的生机。'},
{name:'灰烬狼',hp:32,damage:8,kind:'wolf',desc:'在火山灰中追逐猎物的凶兽。'},
{name:'墓穴骑士',hp:48,damage:9,kind:'knight',desc:'沉睡王朝的铠甲中只剩执念。'},
{name:'深渊术士',hp:42,damage:6,kind:'warlock',desc:'以禁忌咒文操纵黑焰。'}
];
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
if(kind==='knight')return '<svg viewBox="0 0 220 210"><defs><linearGradient id="armor" x2="1" y2="1"><stop stop-color="#c7c7bd"/><stop offset=".5" stop-color="#526574"/><stop offset="1" stop-color="#242b3c"/></linearGradient></defs><ellipse cx="110" cy="197" rx="72" ry="9" fill="#090910" opacity=".5"/><path d="M52 190q5-70 26-91l32-10 34 10q24 30 27 91Z" fill="url(#armor)" stroke="#d2bd99" stroke-width="3"/><path d="M79 101 110 80l31 21-12 48h-38Z" fill="#394956" stroke="#e2c28d" stroke-width="3"/><path d="M75 67q0-48 35-52 38 4 37 52l-12 29h-48Z" fill="url(#armor)" stroke="#e1c69b" stroke-width="4"/><path d="M80 58q30-20 61 0l-7 21-48 0Z" fill="#1b202b"/><path d="M87 66h45" stroke="#f0b36c" stroke-width="5"/><path d="M52 108 20 178l18 9 45-66m82-13 34 65-18 12-48-64" fill="#647985" stroke="#d2bd99" stroke-width="4"/><path d="m26 20 13 9-15 151-12-1Z" fill="#d6ded9" stroke="#9b774e" stroke-width="4"/><path d="m15 173 12 2-4 22-14-2Z" fill="#a16c48"/><path d="M110 95v52" stroke="#e8c98b" stroke-width="4"/></svg>';
return '<svg viewBox="0 0 220 210"><defs><linearGradient id="robe" x2="1" y2="1"><stop stop-color="#bd7b83"/><stop offset=".55" stop-color="#62415f"/><stop offset="1" stop-color="#292139"/></linearGradient></defs><ellipse cx="110" cy="197" rx="72" ry="9" fill="#090910" opacity=".5"/><path d="M42 190q17-82 42-93h52q29 22 42 93Z" fill="url(#robe)" stroke="#c9a276" stroke-width="3"/><path d="M76 105 110 86l34 19-10 85H86Z" fill="#332a49"/><path d="M74 65q0-48 36-50 37 2 37 50l-14 31H88Z" fill="#d0a78d" stroke="#e4c7a4" stroke-width="3"/><path d="M70 65Q52 9 110 4q59 4 43 65l-24-21-16-25-18 27Z" fill="#3a263f" stroke="#c49a70" stroke-width="4"/><path d="M88 68h44" stroke="#e8a66f" stroke-width="4"/><path d="M55 116 23 169l15 12 47-53m80-12 31 53-16 12-46-53" fill="#69445f" stroke="#c9a276" stroke-width="3"/><path d="M185 25v125" stroke="#c6a16d" stroke-width="5"/><path d="m185 12 14 23-14 22-14-22Z" fill="#f5a45c" stroke="#f5d69b" stroke-width="3"/><circle cx="110" cy="119" r="12" fill="#e4a55f" opacity=".9"/></svg>';
}
function enemyArt(kind){
const heads={
tree:'<path d="M110 25Q70-8 55 35 15 27 27 70 0 96 48 112l-6 75h137l-8-78q52-25 22-63 5-50-40-42-18-42-43 21Z" fill="#50694d" stroke="#9db17a" stroke-width="5"/><path d="M105 73q-30-25-48 4 20 25 48 7 27 20 52-4-20-28-52-7Z" fill="#c6a16c"/><path d="M108 90v84m-20-60 20 22 21-22" stroke="#9b7650" stroke-width="10" fill="none"/><path d="M35 155 4 188m180-34 27 35" stroke="#688057" stroke-width="13"/>',
wolf:'<path d="M36 87 12 25l55 29q38-35 79 0l57-30-20 67q18 50-27 84H62Q20 146 36 87Z" fill="#77717a" stroke="#c2a9a0" stroke-width="4"/><path d="m68 91 25 8-19 10m55-18-23 8 20 11" stroke="#f3c779" stroke-width="7"/><path d="M87 125q23 18 47 0" stroke="#2a1722" stroke-width="7" fill="none"/><path d="m96 132 13 25 14-25" fill="#e9c7b5"/><path d="M55 152 32 187m115-35 35 34" stroke="#7a6670" stroke-width="14"/>',
knight:'<path d="M57 42 110 10l53 32-10 93-43 49-43-49Z" fill="#64717c" stroke="#c8c3ae" stroke-width="5"/><path d="M68 64q42-24 84 0l-8 35H76Z" fill="#252d3b"/><path d="M80 81h60" stroke="#f3bd75" stroke-width="7"/><path d="m110 111 0 48m-25-28 25 17 25-17" stroke="#c6b18a" stroke-width="8" fill="none"/><path d="M42 130 13 184m165-54 29 54" stroke="#667987" stroke-width="18"/>',
warlock:'<path d="M48 190Q34 90 65 50l45-38 45 38q31 40 17 140Z" fill="#55415f" stroke="#b88caa" stroke-width="4"/><path d="M56 67 110 8l54 59-30 25H86Z" fill="#30263b"/><path d="M82 79h56" stroke="#f1a36c" stroke-width="7"/><circle cx="110" cy="117" r="28" fill="#db7759" opacity=".8"/><path d="M110 90q-25 28 0 54 25-26 0-54Z" fill="#ffe0a0"/><path d="M45 119 9 177m166-58 36 58" stroke="#80628a" stroke-width="15"/>'
};
return '<svg viewBox="0 0 220 210">'+heads[kind]+'</svg>';
}
let s=null,enemy=null,logLines=[],selectedHero='knight',activeNode=null,endTurnCooldown=false;
const NODE_INFO={combat:{icon:'⚔',name:'普通战斗',desc:'普通战斗，胜利获得金币与卡牌。'},elite:{icon:'✧',name:'精英战斗',desc:'高风险战斗，奖励更丰厚。'},rest:{icon:'♨',name:'营火',desc:'恢复生命或锻造卡牌。'},event:{icon:'✦',name:'随机事件',desc:'未知事件与抉择。'},shop:{icon:'⌘',name:'流浪商店',desc:'购买卡牌与补给。'},treasure:{icon:'◈',name:'宝箱',desc:'获得金币与珍贵奖励。'},boss:{icon:'☠',name:'幕末守关者',desc:'击败守关者，完成本幕远征。'}};
const ACTS=[{name:'灰烬之径',subtitle:'被遗忘的王国',boss:'灰烬君王',bossKind:'warlock',hue:'#d58b65'},{name:'月蚀圣林',subtitle:'沉睡的古老森林',boss:'月蚀古树',bossKind:'tree',hue:'#83ad8a'},{name:'幽冥王庭',subtitle:'亡者的冠冕',boss:'冥府执政官',bossKind:'knight',hue:'#9c88c8'},{name:'星陨神殿',subtitle:'世界尽头的神谕',boss:'星陨巨像',bossKind:'warlock',hue:'#d5b36c'}];
function buildRoute(){
 const route=Array.from({length:60},(_,i)=>({floor:i+1,act:Math.floor(i/15),nodes:[]}));
 const combinations=[];
 for(let a=0;a<=4;a++)for(let b=a+1;b<=4;b++)for(let d=b+1;d<=4;d++)combinations.push([a,b,d]);
 for(let act=0;act<4;act++){
  const base=act*15;
  let lanes=[0,2,4];
  for(let local=1;local<=14;local++){
   if(local>1){
    const valid=combinations.filter(next=>next.every((lane,index)=>Math.abs(lane-lanes[index])<=1));
    const candidates=valid.filter(next=>next.some((lane,index)=>lane!==lanes[index]));
    const options=candidates.length&&Math.random()<.78?candidates:valid;
    lanes=options[Math.floor(Math.random()*options.length)]||lanes;
   }
   const row=route[base+local-1];
   lanes.forEach((lane,index)=>{
    const roll=Math.random();
    let type='combat';
    if(local===1)type='combat';
    else if(local===14)type=roll<.52?'rest':roll<.78?'elite':'combat';
    else if(local===5||local===10)type=roll<.28?'elite':roll<.62?'rest':roll<.82?'event':'combat';
    else type=roll<.13?'rest':roll<.25?'shop':roll<.44?'event':roll<.49?'treasure':roll<.57?'elite':'combat';
    row.nodes.push({id:(base+local)+'-'+lane,floor:base+local,act,lane,type,done:false,links:[]});
   });
   if(local>1){
    const previous=route[base+local-2];
    previous.nodes.forEach((node,index)=>{
     const targets=[row.nodes[index].id];
     if(index<2&&Math.abs(row.nodes[index+1].lane-node.lane)<=1&&Math.random()<.55)targets.push(row.nodes[index+1].id);
     node.links=targets;
    });
   }
  }
  const boss={id:(base+15)+'-2',floor:base+15,act,lane:2,type:'boss',done:false,links:[]};
  route[base+14].nodes=[boss];
  route[base+13].nodes.forEach(node=>node.links=[boss.id]);
 }
 for(let act=0;act<3;act++){
  const boss=route[(act+1)*15-1].nodes[0];
  boss.links=route[(act+1)*15].nodes.map(node=>node.id);
 }
 return route;
}

function fresh(hero){let h=HEROES[hero];return {hero:hero,floor:1,routeStep:0,routeVersion:8,route:buildRoute(),gold:0,hp:h.hp,maxHp:h.hp,deck:[...h.deck],wins:0,relics:[],potions:[],combat:null};}
function save(){if(!s)return;s.activeNodeId=activeNode?.id||s.activeNodeId||null;if(s.combat&&enemy)s.combat.enemy={...enemy};try{gameStorage.setItem(SAVE_KEY,JSON.stringify({version:2,game:s}));refreshTitleMenu()}catch(e){$('saveHint').textContent='存档失败：浏览器本地存储空间不足。'}}
function hasSave(){try{let x=JSON.parse(gameStorage.getItem(SAVE_KEY));return !!(x&&x.game&&HEROES[x.game.hero]&&Array.isArray(x.game.deck))}catch(e){return false}}
function refreshTitleMenu(){let b=$('continueRun');if(!b)return;let ready=hasSave();b.disabled=!ready;$('saveHint').textContent=ready?'已检测到本地冒险存档 · 进度自动保存':'暂无冒险存档 · 开始游戏后自动保存'}
function load(){try{let x=JSON.parse(gameStorage.getItem(SAVE_KEY));if(!x||!x.game||!HEROES[x.game.hero])return false;s=x.game;s.relics=Array.isArray(s.relics)?s.relics:[];s.potions=Array.isArray(s.potions)?s.potions:[];if(s.routeVersion!==8||!Array.isArray(s.route)||s.route.length!==60){let p=Math.max(0,Math.min(60,Number(s.routeStep)||0));if(s.routeVersion===5&&p>=20)p=15;s.route=buildRoute();s.routeStep=p;s.currentNodeId=null;s.combat=null;s.activeNodeId=null;for(let k=1;k<=p;k++){let row=s.route[k-1],prev=k===1?null:s.route[k-2].nodes.find(n=>n.id===s.currentNodeId),opts=k===1?row.nodes:row.nodes.filter(n=>prev&&prev.links.includes(n.id)),pick=opts[0]||row.nodes[0];pick.done=true;s.currentNodeId=pick.id}s.floor=p+1;s.routeVersion=8}activeNode=s.activeNodeId?s.route.flatMap(r=>r.nodes).find(n=>n.id===s.activeNodeId)||null:null;enemy=s.combat&&s.combat.enemy?{...s.combat.enemy}:null;if(s.combat&&!s.combat.phase)s.combat.phase='player';if(s.combat&&s.combat.phase==='enemy-turn-pending')s.combat.phase='resolving-enemy-turn';if(s.combat&&(!activeNode||!enemy)){s.combat=null;enemy=null;activeNode=null;s.activeNodeId=null}return true}catch(e){return false}}


function show(id){document.querySelectorAll('main .screen').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-hidden','true')});const target=$(id);if(!target)throw new Error('Unknown screen: '+id);target.classList.add('active');target.setAttribute('aria-hidden','false');$('gameTop').style.display=id==='title'?'none':'flex';document.querySelector('.footer').style.display=id==='title'?'none':'flex';document.body.dataset.screen=id;updateTop();window.scrollTo({top:0,left:0,behavior:'instant'});if(id==='map'){renderRouteMap();$('mapHp').textContent='生命 '+s.hp+'/'+s.maxHp;$('characterLabel').textContent=HEROES[s.hero].name+' · '+HEROES[s.hero].role}}
function updateTop(){if(!s)return;$('floorTop').textContent=Math.min(60,(s.routeStep||0)+1);$('goldTop').textContent=s.gold;$('hpTop').textContent=s.hp+'/'+s.maxHp}
function characterSelect(){if(!HEROES[selectedHero])selectedHero='knight';$('characterChoices').innerHTML='';Object.keys(HEROES).forEach(id=>{let h=HEROES[id],el=document.createElement('div');el.className='panel choice'+(id===selectedHero?' selected':'');el.innerHTML='<div class="character-art">'+heroArt(id)+'</div><div class="character-name">'+h.name+'</div><div class="muted">'+h.title+'</div><span class="tag">'+h.role+'</span><p>'+h.desc+'</p><p class="muted" style="font-size:12px">'+h.passive+'</p><b class="gold">初始生命 '+h.hp+'</b>';el.onclick=()=>{selectedHero=id;characterSelect()};$('characterChoices').appendChild(el)});$('confirmCharacter').disabled=false;show('characters')}
function start(){activeNode=null;enemy=null;logLines=[];s=fresh(selectedHero);s.currentLane=null;save();show('map')}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const RELICS={emberHeart:{name:'余烬之心',desc:'每场战斗胜利后恢复 4 点生命。',icon:'♥'},ironAnchor:{name:'铁锚',desc:'每场战斗开始时获得 8 点格挡。',icon:'⚓'},firstLight:{name:'初光灯盏',desc:'每场战斗第一回合获得 1 点额外能量。',icon:'☼'},warDrum:{name:'战鼓',desc:'每打出 3 张攻击牌，获得 4 点格挡。',icon:'♬'},goldenCompass:{name:'黄金罗盘',desc:'获得金币时额外获得 5 枚金币。',icon:'✦'},bloodVial:{name:'鲜血圣杯',desc:'每场战斗胜利后恢复 2 点生命。',icon:'♜'},ashPendant:{name:'灰烬吊坠',desc:'战斗开始时抽 1 张牌。',icon:'◇'},merchantSeal:{name:'商人徽记',desc:'商店卡牌价格降低 15%。',icon:'▣'}};
const POTIONS={fire:{name:'烈焰药水',desc:'对敌人造成 15 点伤害。',icon:'🔥'},guard:{name:'磐石药水',desc:'获得 12 点格挡。',icon:'🛡'},heal:{name:'生命药水',desc:'恢复 12 点生命。',icon:'✚'}};
function grantRelic(){let ids=Object.keys(RELICS).filter(id=>!s.relics.includes(id));if(!ids.length)return null;let id=ids[Math.floor(Math.random()*ids.length)];s.relics.push(id);return RELICS[id].name}
function grantPotion(){if(s.potions.length>=2)return false;let ids=Object.keys(POTIONS),id=ids[Math.floor(Math.random()*ids.length)];s.potions.push(id);return true}
function renderRelics(){let r=$('relicInventory'),p=$('potionInventory');if(!r||!p)return;r.innerHTML=(s.relics||[]).map(id=>'<span class="relic-chip" title="'+(RELICS[id]?.desc||'')+'">'+(RELICS[id]?.icon||'◇')+' '+(RELICS[id]?.name||id)+'</span>').join('')||'<span class="muted">尚无遗物</span>';p.innerHTML='';(s.potions||[]).forEach((id,i)=>{let d=POTIONS[id],b=document.createElement('button');b.className='potion-chip';b.textContent=(d?.icon||'✦')+' '+(d?.name||id);b.title=d?.desc||'';b.onclick=()=>usePotion(i);p.appendChild(b)});if(!s.potions.length)p.innerHTML='<span class="muted">空药水槽（最多 2 瓶）</span>'}
function usePotion(i){if(!s?.combat||!s.potions?.[i])return;let id=s.potions[i];if(id==='fire'){damageEnemy(15);log('使用烈焰药水，造成 15 点伤害。')}else if(id==='guard'){s.combat.block+=12;log('使用磐石药水，获得 12 点格挡。')}else if(id==='heal'){let n=Math.min(12,s.maxHp-s.hp);s.hp+=n;log('使用生命药水，恢复 '+n+' 点生命。')}s.potions.splice(i,1);if(enemy.hp<=0){winBattle();return}renderBattle();save()}
function planEnemyIntent(){let roll=Math.random();if(enemy.kind==='warlock'&&roll<.35){enemy.intentType='charge';enemy.damage=8}else if(roll<.22){enemy.intentType='defend';enemy.damage=0}else if(roll<.38){enemy.intentType='charge';enemy.damage=enemy.baseDamage}else{enemy.intentType='attack';enemy.damage=enemy.baseDamage+(enemy.nextAttackBonus||0);enemy.nextAttackBonus=0}}
function chooseEnemy(){let act=ACTS[Math.min(3,Math.floor(((activeNode?.floor||1)-1)/15))],scale=1+Math.floor(((activeNode?.floor||1)-1)/15)*.34;let e=activeNode?.type==='boss'?{name:act.boss,hp:150+Math.floor(((activeNode.floor-1)/15)*48),damage:16+Math.floor(((activeNode.floor-1)/15)*4),kind:act.bossKind}:ENEMIES[Math.floor(Math.random()*ENEMIES.length)];if(activeNode?.type!=='boss')e={...e,hp:Math.round(e.hp*scale),damage:Math.round(e.damage*scale)};if(activeNode?.type==='elite'){e={...e,name:'精英 · '+e.name,hp:Math.round(e.hp*1.8),damage:Math.round(e.damage*1.45)}}enemy={...e,maxHp:e.hp,block:0,baseDamage:e.damage,nextAttackBonus:0,burn:0,vulnerable:0};planEnemyIntent()}
function beginBattle(){endTurnCooldown=false;chooseEnemy();s.combat={turn:1,phase:'player',enemy:{...enemy},energy:3+(s.relics.includes('firstLight')?1:0),block:s.relics.includes('ironAnchor')?8:0,draw:shuffle([...s.deck]),discard:[],hand:[],passiveUsed:false,spellUsed:false,attackCount:0,strength:0,counter:0};logLines=[];drawCards(5);if(s.relics.includes('ashPendant'))drawCards(1);show('battle');renderBattle();log('遭遇 '+enemy.name+'！'+(activeNode?.type==='elite'?'精英敌人拥有更高生命与攻击力。':activeNode?.type==='boss'?'最终守关者现身！':'观察敌人的意图，规划你的出牌顺序。'));save()}
function drawCards(n){for(let i=0;i<n;i++){if(s.combat.hand.length>=10)break;if(!s.combat.draw.length){s.combat.draw=shuffle(s.combat.discard);s.combat.discard=[];if(!s.combat.draw.length)break}s.combat.hand.push(s.combat.draw.pop())}}
function log(t){logLines.unshift(t);$('battleLog').innerHTML=logLines.slice(0,5).map(x=>'<div>› '+x+'</div>').join('')}
function renderBattle(){if(!s||!s.combat||!enemy)return;let c=s.combat,h=HEROES[s.hero];$('enemyName').textContent=enemy.name;$('enemyTitle').textContent=enemy.name;$('enemyArt').innerHTML=enemyArt(enemy.kind);$('playerArt').innerHTML=heroArt(s.hero);$('playerName').textContent=h.name;$('turnNo').textContent=c.turn;$('energy').textContent=c.energy;$('playerHp').textContent='生命 '+s.hp+'/'+s.maxHp;$('playerBar').style.width=(s.hp/s.maxHp*100)+'%';$('playerBlock').textContent=c.block?'格挡 '+c.block:'';$('enemyHp').textContent='生命 '+enemy.hp+'/'+enemy.maxHp;$('enemyBar').style.width=(enemy.hp/enemy.maxHp*100)+'%';$('enemyBlock').textContent=enemy.block?'格挡 '+enemy.block:'';$('enemyTitle').textContent=enemy.name+(enemy.burn?' · 灼烧 '+enemy.burn:'')+(enemy.vulnerable?' · 易伤':'');$('intent').textContent=enemy.intentType==='defend'?'意图：防御（获得 9 点格挡）':enemy.intentType==='charge'?'意图：蓄力（强化下一次攻击）':'意图：攻击 '+enemy.damage+' 点';$('intent').className='intent intent-'+enemy.intentType;renderRelics();$('drawCount').textContent=c.draw.length;$('discardCount').textContent=c.discard.length;$('hand').innerHTML='';c.hand.forEach((id,i)=>{let d=CARD[id],el=document.createElement('div');el.className='card rarity-'+(d.rarity||'common')+(c.energy<d.cost?' unplayable':'');el.dataset.cardId=id;el.dataset.cardCost=String(d.cost);el.innerHTML=cardMarkup(id)+'<div class="card-foil"></div>';el.onclick=()=>playCard(i);$('hand').appendChild(el)});updateEndTurnButton()}
function effect(text,type='damage',target='enemyFighter'){let h=$(target)||$('battleScene'),e=document.createElement('div');e.className='fx '+type;e.textContent=text;h.appendChild(e);setTimeout(()=>e.remove(),1050)}
function damageEnemy(n){playSfx('hit');if(enemy.vulnerable>0)n=Math.ceil(n*1.5);let blocked=Math.min(enemy.block,n),hit=Math.max(0,n-blocked);enemy.block=Math.max(0,enemy.block-n);enemy.hp=Math.max(0,enemy.hp-hit);if(blocked)effect('格挡 '+blocked,'block','enemyFighter');if(hit){effect('-'+hit,'damage','enemyFighter');let e=$('enemyFighter');e.classList.remove('shake');void e.offsetWidth;e.classList.add('shake','impact');setTimeout(()=>e.classList.remove('impact'),420)}log('对 '+enemy.name+' 造成 '+hit+' 点伤害。');$('enemyHp').textContent='生命 '+enemy.hp+'/'+enemy.maxHp;$('enemyBar').style.width=Math.max(0,enemy.hp/enemy.maxHp*100)+'%'}
function resolveCardPlay(i){
 const combat=s&&s.combat;
 if(!combat||combat.phase!=='player'||combat.ending||!enemy)return false;
 const id=combat.hand[i],card=CARD[id];
 if(!card||combat.energy<card.cost)return false;
 combat.energy-=card.cost;
 combat.hand.splice(i,1);
 combat.discard.push(id);
 let damage=card.damage||0;
 if(card.type==='攻击')damage+=combat.strength||0;
 if(card.strengthMultiplier)damage+=(combat.strength||0)*card.strengthMultiplier;
 if(damage&&s.hero==='witch'&&!combat.spellUsed&&card.type==='法术'){damage+=2;combat.spellUsed=true;log('余烬共鸣：法术伤害 +2。')}
 if(damage){$('battleScene').classList.add('impact-player');setTimeout(()=>$('battleScene').classList.remove('impact-player'),320);damageEnemy(damage)}
 if(card.burn){enemy.burn=(enemy.burn||0)+card.burn;effect('灼烧 +'+card.burn,'magic','enemyFighter');log('施加 '+card.burn+' 点灼烧。')}
 if(card.vulnerable){enemy.vulnerable=Math.max(enemy.vulnerable||0,card.vulnerable);effect('易伤','magic','enemyFighter');log('敌人陷入易伤状态。')}
 if(card.strength){combat.strength=(combat.strength||0)+card.strength;effect('力量 +'+card.strength,'buff','playerArt');log('力量提高 '+card.strength+' 点。')}
 if(card.counter){combat.counter=Math.max(combat.counter||0,card.counter);effect('反击架势','buff','playerArt');log('进入反击架势。')}
 if(card.type==='攻击'){combat.attackCount=(combat.attackCount||0)+1;if(s.relics.includes('warDrum')&&combat.attackCount%3===0){combat.block+=4;effect('格挡 +4','block','playerArt');log('战鼓：获得 4 点格挡。')}}
 if(card.block){let block=card.block;if(s.hero==='knight'&&!combat.passiveUsed){block+=2;combat.passiveUsed=true;log('坚守：额外获得 2 点格挡。')}combat.block+=block;effect('格挡 +'+block,'block','playerArt');log('获得 '+block+' 点格挡。')}
 if(card.heal){let healed=Math.min(card.heal,s.maxHp-s.hp);s.hp+=healed;effect('+'+healed,'heal','playerArt');log('恢复 '+healed+' 点生命。')}
 if(card.draw)drawCards(card.draw);
 if(enemy.hp<=0){combat.ending=true;save();setTimeout(()=>{if(s?.combat===combat&&combat.ending&&enemy?.hp<=0)winBattle()},240);return true}
 renderBattle();save();return true;
}

function playCard(i){
 const combat=s&&s.combat;
 if(!combat||combat.phase!=='player'||combat.ending)return false;
 const id=combat.hand[i],card=CARD[id];
 if(!card||combat.energy<card.cost)return false;
 playSfx(card.type==='攻击'?'attack':card.type==='法术'?'spell':'buff');
 const scene=$('battleScene');
 scene.classList.add(card.type==='攻击'?'player-casting':'player-channeling');
 // Resolve game state immediately; the animation is presentation-only.
 const played=resolveCardPlay(i);
 setTimeout(()=>scene.classList.remove('player-casting','player-channeling'),210);
 return played;
}

function updateEndTurnButton(){
 const button=$('endTurn');
 if(button)button.disabled=endTurnCooldown||!s?.combat||s.combat.phase!=='player'||!!s.combat.ending;
}

function isEnemyTurnInProgress(combat=s&&s.combat){
 return !!combat&&(combat.phase==='enemy-turn-pending'||combat.phase==='resolving-enemy-turn');
}

function endTurn(){
 const combat=s&&s.combat;
 if(!combat||combat.phase!=='player'||combat.ending||endTurnCooldown)return false;

 endTurnCooldown=true;
 combat.phase='enemy-turn-pending';
 updateEndTurnButton();
 save();
 playSfx('enemy');

 const fighter=$('enemyFighter'),scene=$('battleScene');
 fighter.classList.add('enemy-attacking');
 scene.classList.add('enemy-phase');

 // Arm visual cleanup before resolving game state, so an exception cannot leave
 // the end-turn control permanently locked.
 setTimeout(()=>{
  fighter.classList.remove('enemy-attacking');
  scene.classList.remove('enemy-phase');
  endTurnCooldown=false;
  updateEndTurnButton();
 },360);

 return resolveEndTurn();
}

function resolveEndTurn({resume=false}={}){
 const combat=s&&s.combat;
 if(!combat||!enemy)return false;
 const pending=combat.phase==='enemy-turn-pending';
 const interrupted=resume&&combat.phase==='resolving-enemy-turn';
 if(!pending&&!interrupted)return false;

 // Only the normal path changes pending -> resolving. A resumed resolving
 // checkpoint is replayed only by the explicit load-recovery path.
 if(pending){
  combat.phase='resolving-enemy-turn';
  save();
 }
 if(enemy.burn>0){
  const burn=enemy.burn;
  enemy.hp-=burn;
  enemy.burn=Math.max(0,enemy.burn-3);
  log('灼烧造成 '+burn+' 点伤害。');
  effect('-'+burn,'damage','enemyFighter');
  $('enemyFighter').classList.add('impact');
  if(enemy.hp<=0){winBattle();return true}
 }
 if(enemy.intentType==='attack'){
  const incoming=enemy.damage,blocked=Math.min(combat.block,incoming),hit=Math.max(0,incoming-combat.block);
  combat.block=Math.max(0,combat.block-incoming);
  s.hp-=hit;
  const player=document.querySelector('.fighter.player');
  player.classList.remove('player-hit','player-guard');
  void player.offsetWidth;
  player.classList.add(blocked?'player-guard':'player-hit');
  log(enemy.name+' 发动攻击，造成 '+hit+' 点伤害。');
  effect(hit>0?'-'+hit:'格挡 '+blocked,hit>0?'damage':'block','playerArt');
  if(blocked>0&&hit>0)effect('格挡 '+blocked,'block','playerArt');
  if(combat.counter>0){damageEnemy(combat.counter);log('反击造成 '+combat.counter+' 点伤害。');if(enemy.hp<=0){winBattle();return true}}
 }else if(enemy.intentType==='defend'){
  enemy.block+=9;log(enemy.name+' 采取防御，获得 9 点格挡。');effect('格挡 +9','block','enemyFighter');
 }else{
  enemy.nextAttackBonus=(enemy.nextAttackBonus||0)+5;log(enemy.name+' 正在蓄力，下一次攻击伤害提高 5 点。');effect('蓄力','buff','enemyFighter');
 }
 if(enemy.vulnerable>0)enemy.vulnerable--;
 if(s.hp<=0){
  s.combat=null;enemy=null;save();
  $('deathStats').textContent='使用 '+HEROES[s.hero].name+' 抵达第 '+s.floor+' 层 · 击败 '+s.wins+' 个敌人';
  show('dead');return true;
 }
 combat.discard.push(...combat.hand);
 combat.hand=[];
 combat.turn++;
 combat.phase='player';
 combat.energy=3;
 combat.passiveUsed=false;
 combat.spellUsed=false;
 combat.counter=0;
 drawCards(5);
 planEnemyIntent();
 renderBattle();
 save();
 return true;
}

function rarityLabel(r){return ({common:'普通',uncommon:'罕见',rare:'稀有',epic:'稀有',legendary:'稀有'})[r||'common']}
function cardMarkup(id,extra=''){let d=CARD[id],r=d.rarity||'common';return '<div class="card-art">'+svgArt(d.art)+'</div><div class="card-cost">'+d.cost+'</div><div class="card-title">'+d.name+'</div><p class="card-desc">'+d.desc+'</p><div class="card-type">'+d.type+' · <span class="rarity rarity-'+r+'">'+rarityLabel(r)+'</span></div>'}
function rollRewardCards(type){
 let pools=type==='boss'?['rare','rare','uncommon']:type==='elite'?['uncommon','rare','uncommon']:['common','uncommon','common'];
 return pools.map(r=>{let ids=Object.keys(CARD).filter(id=>!CARD[id].upgraded&&(CARD[id].rarity||'common')===r);return ids[Math.floor(Math.random()*ids.length)]}).filter(Boolean);
}
function winBattle(){if(!s||s.pendingReward||!activeNode)return;playSfx('victory');s.wins++;let earned=activeNode.type==='elite'?35:activeNode.type==='boss'?80:12+Math.floor(Math.random()*9);if(s.relics.includes('goldenCompass'))earned+=5;s.gold+=earned;let relicDrop=['elite','boss'].includes(activeNode.type)?grantRelic():null;let potionDrop=activeNode.type==='elite'&&Math.random()<.5&&grantPotion();if(s.relics.includes('emberHeart'))s.hp=Math.min(s.maxHp,s.hp+4);if(s.relics.includes('bloodVial'))s.hp=Math.min(s.maxHp,s.hp+2);let cards=rollRewardCards(activeNode.type);s.combat=null;s.pendingReward={enemyName:enemy.name,earned,relicDrop,potionDrop,cards};save();renderPendingReward()}
function showCamp(){ $('forgeChoices').innerHTML='';show('camp')}
function forgeable(id){let d=CARD[id];return d&&!d.upgraded&&!!({strike:'strikePlus',guard:'guardPlus',heavy:'heavyPlus',flame:'flamePlus'}[id])}
function showForgeChoices(){let box=$('forgeChoices');box.innerHTML='<h3 class="gold" style="grid-column:1/-1">选择要锻造的卡牌</h3>';let found=0;s.deck.forEach((id,index)=>{if(!forgeable(id))return;found++;let d=CARD[id],upgrade=({strike:'strikePlus',guard:'guardPlus',heavy:'heavyPlus',flame:'flamePlus'})[id],u=CARD[upgrade],el=document.createElement('button');el.className='panel choice';let art=document.createElement('div');art.style.maxWidth='145px';art.style.margin='auto';art.innerHTML=svgArt(d.art);el.appendChild(art);let title=document.createElement('b');title.textContent=d.name+' → '+u.name;el.appendChild(title);let desc=document.createElement('p');desc.className='muted';desc.textContent=d.desc;el.appendChild(desc);let upgraded=document.createElement('p');upgraded.className='gold';upgraded.textContent='强化后：'+u.desc;el.appendChild(upgraded);el.onclick=()=>{s.deck[index]=upgrade;save();alert('卡牌已强化：'+u.name);finishRouteNode()};box.appendChild(el)});if(!found){let p=document.createElement('p');p.className='muted';p.textContent='当前牌组没有可锻造的卡牌。打击、防御、重击和火球术可以进行强化。';box.appendChild(p)}}
function toastGame(t){let old=$('forgeToast');if(!old){old=document.createElement('p');old.id='forgeToast';old.className='gold';$('forgeChoices').appendChild(old)}old.textContent=t}
function showShop(){
 let stock=rollRewardCards('shop').concat(rollRewardCards('shop')).slice(0,4);if(stock.length<4)stock=stock.concat(['meteor','riposte','ward','ashnova'].slice(0,4-stock.length));
 s.shopStock=stock.map((id,i)=>({id,price:Math.ceil((({common:35,uncommon:65,rare:100,epic:100,legendary:100})[CARD[id].rarity||'common']+i*3)*(s.relics.includes('merchantSeal')?0.85:1)),sold:false}));
 renderShop();show('shop');
}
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
 buy.onclick=()=>{let item=s.shopStock[s.shopSelected];if(!item||item.sold)return;if(s.gold<item.price){alert('金币不足。');return}if(!confirm('确认购买「'+CARD[item.id].name+'」？价格：'+item.price+' 金币。'))return;s.gold-=item.price;s.deck.push(item.id);item.sold=true;s.shopSelected=null;save();renderShop()};
 let services=[{name:'恢复 20 点生命',price:35,fn:()=>{s.hp=Math.min(s.maxHp,s.hp+20)}},{name:'移除一张牌',price:60,fn:()=>showRemoveCards()},{name:'强化体魄（最大生命 +4）',price:75,fn:()=>{s.maxHp+=4;s.hp+=4}},{name:'购买随机药水',price:45,fn:()=>{if(s.potions.length>=2){alert('药水槽已满，最多携带两瓶。');return false}grantPotion()}}];
 $('shopServices').innerHTML='';services.forEach((x,i)=>{let b=document.createElement('button');b.className='panel choice';b.innerHTML='<b class="gold">'+x.name+'</b><p class="muted">'+x.price+' 金币</p>';b.onclick=()=>{if(s.gold<x.price){alert('金币不足。');return}if(i===1){showRemoveCards();return}if(!confirm('确认购买 '+x.name+'？'))return;if(x.fn()===false)return;s.gold-=x.price;save();renderShop()};$('shopServices').appendChild(b)});
}
function showRemoveCards(){let box=$('shopServices');box.innerHTML='<h3 class="gold" style="grid-column:1/-1">选择一张要移除的卡牌（60 金币）</h3>';s.deck.forEach((id,i)=>{let d=CARD[id],b=document.createElement('button');b.className='panel choice';let name=document.createElement('b');name.textContent=d.name;b.appendChild(name);let desc=document.createElement('p');desc.className='muted';desc.textContent=d.desc;b.appendChild(desc);b.onclick=()=>{if(s.gold<60){alert('金币不足。');return}if(!confirm('花费 60 金币移除 '+d.name+'？'))return;s.gold-=60;s.deck.splice(i,1);save();renderShop()};box.appendChild(b)})}
function renderRouteMap(){if(!s.route||s.route.length!==60)s.route=buildRoute();let step=s.routeStep||0,ai=Math.min(3,Math.floor(step/15)),act=ACTS[ai],start=ai*15,end=start+15,done=step-start,next=step+1;$('routeTitle').textContent=act.name+' · 第 '+['一','二','三','四'][ai]+'幕';$('routeSubtitle').textContent=act.subtitle+' · '+act.boss+' 镇守本幕终点';$('routeProgress').textContent='本幕进度 '+Math.min(15,done)+' / 15 层';$('bossDistance').textContent=done>=15?'本幕 Boss 已击败':'Boss：第 15 层 · 还需 '+(15-done)+' 层';let es=s.route.filter(r=>r.floor>step&&r.floor<=end&&r.nodes.some(n=>n.type==='elite')).map(r=>r.floor-start);$('eliteDistance').textContent=es.length?'下个精英：第 '+es[0]+' 层':'本幕精英战已通过';$('actBadge').textContent='ACT '+(ai+1)+' / 4';$('actProgressFill').style.width=(done/15*100)+'%';let map=$('routeMap');map.style.setProperty('--act-hue',act.hue);map.innerHTML='';let rows=s.route.slice(start,end),NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('class','route-connector');svg.setAttribute('viewBox','0 0 700 1140');svg.setAttribute('preserveAspectRatio','none');for(let i=0;i<14;i++)rows[i].nodes.forEach(n=>(n.links||[]).forEach(id=>{let t=rows[i+1].nodes.find(x=>x.id===id);if(!t)return;let x=70+n.lane*140,z=70+t.lane*140,y=(14-i)*76+38,yy=(13-i)*76+38,m=(y+yy)/2,p=document.createElementNS(NS,'path');p.setAttribute('d','M '+x+' '+y+' C '+x+' '+m+', '+z+' '+m+', '+z+' '+yy);p.setAttribute('class','route-path'+(n.floor<=step?' passed':''));svg.appendChild(p)}));map.appendChild(svg);for(let local=15;local>=1;local--){let floor=start+local,row=s.route[floor-1],stage=document.createElement('div');stage.className='route-stage';stage.dataset.floor='第 '+local+' 层';stage.style.gridTemplateColumns='repeat(5,minmax(0,1fr))';row.nodes.forEach(n=>{let info=NODE_INFO[n.type],prev=step===0?null:s.route[step-1]?.nodes.find(x=>x.id===s.currentNodeId),ok=floor===next&&(step===start||(prev&&prev.links.includes(n.id))),el=document.createElement('button');el.className='route-node '+n.type+(n.done?' done':'')+(ok?' available':'');el.style.gridColumnStart=String(n.lane+1);el.disabled=!ok;el.innerHTML='<span class="node-icon">'+info.icon+'</span><b>'+info.name+'</b><small>'+(n.type==='boss'?'幕末守关者':n.type==='elite'?'精英 · 稀有奖励':n.type==='rest'?'休息 / 锻造':n.type==='shop'?'卡牌与补给':n.type==='treasure'?'遗迹宝藏':n.type==='event'?'未知抉择':'第 '+local+' 层')+'</small>';if(n.done)el.innerHTML='<span class="node-icon">✧</span><b>'+info.name+'</b><small>已探索</small>';el.title=ok?'进入 '+info.name:info.desc;el.onclick=()=>selectRouteNode(n);stage.appendChild(el)});map.appendChild(stage)}let focus=[...map.querySelectorAll('.route-stage')].find(x=>x.dataset.floor==='第 '+(done+1)+' 层');map.scrollTop=focus?Math.max(0,focus.offsetTop-map.offsetTop-map.clientHeight/2+38):map.scrollHeight;$('routePrompt').textContent=done>=15?'本幕已完成':'选择与当前路线相连的第 '+(done+1)+' 层节点';$('routeDescription').textContent=done===0?'从底部的起点出发。每个节点只连接下一层的少数节点，路线会分支、汇合，但不会跨层乱连。':'沿已点亮的路径前进。每幕第 15 层固定为 Boss，击败后进入下一幕。';$('routeChoices').innerHTML=''}


const EVENT_POOL=[
{title:'灰烬泉眼',desc:'一眼古泉在废墟深处涌动，泉水映出你尚未走过的道路。',choices:[
{title:'以金币换取疗愈',desc:'支付 20 金币，恢复 20 点生命。',can:()=>s.gold>=20,apply:()=>{s.gold-=20;s.hp=Math.min(s.maxHp,s.hp+20)}},
{title:'饮下灼热泉水',desc:'失去 8 点生命，获得 35 金币。',can:()=>s.hp>8,apply:()=>{s.hp-=8;s.gold+=35}},
{title:'收集泉边余烬',desc:'获得 15 金币，不付出其他代价。',can:()=>true,apply:()=>{s.gold+=15}}]},
{title:'流亡者的交易',desc:'一名戴着灰色兜帽的旅人拦住你。他的货物来自禁区。',choices:[
{title:'购买秘传卡牌',desc:'支付 25 金币，获得一张罕见卡牌。',can:()=>s.gold>=25,apply:()=>{s.gold-=25;addRandomCard('uncommon')}},
{title:'以血换取知识',desc:'失去 10 点生命，获得一张稀有卡牌。',can:()=>s.hp>10,apply:()=>{s.hp-=10;addRandomCard('rare')}},
{title:'交换补给',desc:'支付 15 金币，获得一瓶随机药水。',can:()=>s.gold>=15&&s.potions.length<2,apply:()=>{s.gold-=15;grantPotion()}}]},
{title:'破碎的圣坛',desc:'圣坛中残留着骑士誓约与巫女咒文。你可以从中取走一样力量。',choices:[
{title:'铭刻战斗符文',desc:'获得一张随机攻击牌，并失去 6 点生命。',can:()=>s.hp>6,apply:()=>{s.hp-=6;addRandomCard('attack')}},
{title:'铭刻守护符文',desc:'获得一张随机技能牌，并支付 12 金币。',can:()=>s.gold>=12,apply:()=>{s.gold-=12;addRandomCard('skill')}},
{title:'带走祭坛供品',desc:'获得 22 金币。',can:()=>true,apply:()=>{s.gold+=22}}]},
{title:'镜中低语',desc:'镜面映出另一个自己。它承诺力量，但要求你交出一些东西。',choices:[
{title:'接受力量',desc:'获得一件随机遗物，失去 12 点生命。',can:()=>s.hp>12,apply:()=>{s.hp-=12;let r=grantRelic();if(!r)s.gold+=30}},
{title:'交换记忆',desc:'移除一张基础打击或防御牌，获得 30 金币。',can:()=>s.deck.some(id=>id==='strike'||id==='guard'),apply:()=>{let i=s.deck.findIndex(id=>id==='strike'||id==='guard');if(i>=0)s.deck.splice(i,1);s.gold+=30}},
{title:'拒绝镜中诱惑',desc:'安全离开，获得 8 金币。',can:()=>true,apply:()=>{s.gold+=8}}]},
{title:'坠落的星火',desc:'一颗星火坠入地面，周围的灰烬开始回应你的存在。',choices:[
{title:'吸收星火',desc:'恢复 10 点生命，并增加 1 点最大生命。',can:()=>true,apply:()=>{s.maxHp+=1;s.hp=Math.min(s.maxHp,s.hp+10)}},
{title:'封存星火',desc:'获得一张随机稀有法术牌。',can:()=>true,apply:()=>addRandomCard('spell')},
{title:'出售星火',desc:'获得 28 金币。',can:()=>true,apply:()=>{s.gold+=28}}]}
];
function addRandomCard(kind){let ids=Object.keys(CARD).filter(id=>!CARD[id].upgraded&&((kind==='attack'&&CARD[id].type==='攻击')||(kind==='skill'&&CARD[id].type==='技能')||(kind==='spell'&&CARD[id].type==='法术')||(CARD[id].rarity||'common')===kind));if(!ids.length)ids=Object.keys(CARD).filter(id=>!CARD[id].upgraded);let id=ids[Math.floor(Math.random()*ids.length)];if(id)s.deck.push(id);return id}
function showRandomEvent(){let ev=EVENT_POOL[Math.floor(Math.random()*EVENT_POOL.length)];$('eventTitle').textContent=ev.title;$('eventDescription').textContent=ev.desc;$('eventChoices').innerHTML='';ev.choices.forEach(choice=>{let b=document.createElement('button');b.className='panel choice event-choice';b.disabled=!choice.can();b.innerHTML='<strong>'+choice.title+'</strong><small>'+choice.desc+'</small><span class="tag">'+(b.disabled?'当前条件不满足':'选择此项')+'</span>';b.onclick=()=>{playSfx('ui');choice.apply();save();finishRouteNode()};$('eventChoices').appendChild(b)});$('eventFootnote').textContent='生命 '+s.hp+'/'+s.maxHp+' · 金币 '+s.gold+' · 药水 '+s.potions.length+'/2';show('event')}
function selectRouteNode(node){
 let step=s.routeStep||0,prev=step===0?null:s.route[step-1]?.nodes.find(n=>n.id===s.currentNodeId);
 if(node.floor!==step+1||(step>0&&(!prev||!(prev.links||[]).includes(node.id))))return;
 activeNode=node;playSfx('ui');save();
 if(['combat','elite','boss'].includes(node.type)){beginBattle();return}
 if(node.type==='rest'){showCamp();return}
 if(node.type==='event'){showRandomEvent();return}
 if(node.type==='shop'){showShop();return}
 if(node.type==='treasure'){s.gold+=45;alert('打开宝箱，获得 45 枚金币。');finishRouteNode();return}
}
function finishRouteNode(){if(!activeNode)return;activeNode.done=true;s.pendingReward=null;s.currentNodeId=activeNode.id;s.currentLane=activeNode.lane??3;s.routeStep=activeNode.floor;s.floor=s.routeStep+1;let boss=activeNode.type==='boss',ai=Math.floor((activeNode.floor-1)/15);if(boss&&ai<3){let heal=Math.ceil(s.maxHp*.22);s.hp=Math.min(s.maxHp,s.hp+heal);s.gold+=50;$('routeNotice').textContent='幕间休整：获得 50 金币，恢复 '+heal+' 点生命。新的区域已经开启。'}else if(boss){activeNode=null;s.activeNodeId=null;save();$('deathStats').textContent='征服四幕 · 击败 '+s.wins+' 个敌人 · 剩余生命 '+s.hp+'/'+s.maxHp;$('dead').querySelector('h1').textContent='远征胜利';$('dead').querySelector('.hero p').textContent='四枚灰烬印记已集齐，世界的火种重归你手。';show('dead');return}activeNode=null;s.activeNodeId=null;save();show('map')}

const DEX_ARCHETYPE={strike:'力量/进攻',heavy:'力量/进攻',strikePlus:'力量/进攻',heavyPlus:'力量/进攻',riposte:'防御反击',guard:'防御/格挡',guardPlus:'防御/格挡',ward:'防御/格挡',sweep:'攻防一体',iron:'防御/过牌',focus:'过牌/循环',flame:'法术爆发',flamePlus:'法术爆发',spark:'法术/低费',meteor:'法术爆发',ashnova:'法术/过牌',soulstorm:'法术/过牌',worldfire:'法术终结',drain:'法术/续航',phoenix:'法术/续航',battleFervor:'力量成长',emberBrand:'灼烧持续伤害',cinderTrap:'灼烧持续伤害',infernalBrand:'灼烧爆发',exposeWeakness:'易伤/过牌',riposteGuard:'格挡反击',battleRhythm:'力量/过牌',soulHarvest:'法术续航',flameCyclone:'抽牌循环',ashenBulwark:'高额格挡',overwhelmingForce:'力量终结',phoenixSpark:'灼烧低费',quickInsight:'抽牌循环'};function renderCardDex(filter='all'){let ids=Object.keys(CARD).filter(id=>filter==='all'||(CARD[id].rarity||'common')===filter);$('dexCount').textContent='已收录 '+Object.keys(CARD).length+' 张卡牌 · 当前显示 '+ids.length+' 张';$('dexCards').innerHTML='';ids.forEach(id=>{let d=CARD[id],r=d.rarity||'common',el=document.createElement('article');el.className='panel dex-card rarity-'+r;el.innerHTML='<div class="card-art">'+svgArt(d.art)+'</div><h3>'+escapeHtml(d.name)+'</h3><p>'+escapeHtml(d.desc)+'</p><div class="dex-meta"><span class="rarity rarity-'+r+'">'+rarityLabel(r)+'</span><span>'+d.type+'</span><span>能量 '+d.cost+'</span><span>'+(DEX_ARCHETYPE[id]||'基础能力')+'</span></div>';$('dexCards').appendChild(el)});document.querySelectorAll('[data-dex-filter]').forEach(b=>b.classList.toggle('active',b.dataset.dexFilter===filter))}const DEV_OVERRIDES_KEY='emberQuestDevOverrides_v1',DEV_CUSTOM_KEY='emberQuestDevCustom_v1';
let devOverrides=Object.create(null),devCustom=Object.create(null),devEditingId=null;
const DEV_CARD_TYPES=new Set(['攻击','技能','能力','法术']);
const DEV_CARD_RARITIES=new Set(['common','uncommon','rare']);
const DEV_CARD_ARTS=new Set(['sword','hammer','shield','eye','fireball','soul','slash','rune','spark']);
function validDevCardId(id){return typeof id==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(id)&&!['__proto__','prototype','constructor'].includes(id)}
function normalizeDevCard(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const name=String(raw.name??'').trim().slice(0,32),desc=String(raw.desc??'').trim().slice(0,180);
 if(!name||!desc)return null;
 const number=(value,max)=>Math.max(0,Math.min(max,Math.floor(Number.isFinite(Number(value))?Number(value):0)));
 return{name,cost:number(raw.cost,5),type:DEV_CARD_TYPES.has(raw.type)?raw.type:'技能',desc,rarity:DEV_CARD_RARITIES.has(raw.rarity)?raw.rarity:'common',damage:number(raw.damage,999),block:number(raw.block,999),draw:number(raw.draw,10),heal:number(raw.heal,999),art:DEV_CARD_ARTS.has(raw.art)?raw.art:'sword'};
}
function loadDeveloperCards(){
 devOverrides=Object.create(null);devCustom=Object.create(null);
 try{
  const rawCustom=JSON.parse(gameStorage.getItem(DEV_CUSTOM_KEY)||'{}'),rawOverrides=JSON.parse(gameStorage.getItem(DEV_OVERRIDES_KEY)||'{}');
  for(const[id,raw]of Object.entries(rawCustom)){if(!validDevCardId(id)||Object.hasOwn(BASE_CARD_DATA,id))continue;const card=normalizeDevCard(raw);if(card){devCustom[id]=card;CARD[id]=card}}
  for(const[id,raw]of Object.entries(rawOverrides)){if(!validDevCardId(id)||!Object.hasOwn(BASE_CARD_DATA,id))continue;const card=normalizeDevCard(raw);if(card){devOverrides[id]=card;CARD[id]=card}}
 }catch(e){devOverrides=Object.create(null);devCustom=Object.create(null)}
}
function persistDeveloperCards(){gameStorage.setItem(DEV_OVERRIDES_KEY,JSON.stringify(devOverrides));gameStorage.setItem(DEV_CUSTOM_KEY,JSON.stringify(devCustom))}
function resetDevEditor(){
 devEditingId=null;let del=$('devDeleteCard');if(del)del.remove();$('devCardId').disabled=false;
 ['devCardId','devCardName','devCardDesc'].forEach(id=>$(id).value='');
 $('devCost').value=1;$('devType').value='攻击';$('devRarity').value='common';
 ['devDamage','devBlock','devDraw','devHeal'].forEach(id=>$(id).value=0);
 $('devArt').value='sword';$('devStatus').textContent='填写信息后保存新卡牌。';
}
function editDevCard(id){
 let d=CARD[id];if(!d)return;devEditingId=id;$('devCardId').value=id;$('devCardId').disabled=true;
 $('devCardName').value=d.name;$('devCardDesc').value=d.desc;$('devCost').value=d.cost;
 $('devType').value=d.type;$('devRarity').value=d.rarity||'common';$('devDamage').value=d.damage||0;
 $('devBlock').value=d.block||0;$('devDraw').value=d.draw||0;$('devHeal').value=d.heal||0;$('devArt').value=d.art||'spark';
 $('devStatus').textContent='正在编辑：'+d.name;
 let del=$('devDeleteCard');if(!del){del=document.createElement('button');del.id='devDeleteCard';del.textContent='删除自定义卡 / 恢复默认';$('devSaveCard').parentNode.appendChild(del)}
 del.onclick=()=>deleteDevCard(id);
}
function renderDevLibrary(){
 let q=($('devSearch').value||'').trim().toLowerCase(),ids=Object.keys(CARD).filter(id=>(id+' '+CARD[id].name).toLowerCase().includes(q)).sort((a,b)=>CARD[a].name.localeCompare(CARD[b].name));
 $('devCardCount').textContent='（'+ids.length+' 张）';$('devCardList').innerHTML='';
 ids.forEach(id=>{let d=CARD[id],el=document.createElement('button');el.className='panel dev-card-item';el.innerHTML='<b>'+escapeHtml(d.name)+'</b><small>'+escapeHtml(id)+' · '+rarityLabel(d.rarity)+' · '+d.cost+' 能量</small><small>'+escapeHtml(d.desc)+'</small>';el.onclick=()=>editDevCard(id);$('devCardList').appendChild(el)});
}
function saveDevCard(){
 let id=devEditingId||$('devCardId').value.trim()||('custom_'+Date.now().toString(36));
 if(!validDevCardId(id)){$('devStatus').textContent='卡牌 ID 只能使用英文字母、数字和下划线，且必须以字母开头。';return}
 if(!devEditingId&&Object.hasOwn(CARD,id)){$('devStatus').textContent='该卡牌 ID 已存在，请更换 ID 或从卡牌库中选择原卡牌编辑。';return}
 const card=normalizeDevCard({name:$('devCardName').value,desc:$('devCardDesc').value,cost:$('devCost').value,type:$('devType').value,rarity:$('devRarity').value,damage:$('devDamage').value,block:$('devBlock').value,draw:$('devDraw').value,heal:$('devHeal').value,art:$('devArt').value});
 if(!card){$('devStatus').textContent='请填写卡牌名称和描述。';return}
 CARD[id]=card;if(Object.hasOwn(BASE_CARD_DATA,id))devOverrides[id]=card;else devCustom[id]=card;
 try{persistDeveloperCards()}catch(error){$('devStatus').textContent='保存失败：'+error.message;return}
 $('devCardId').disabled=false;$('devStatus').textContent='已保存：'+card.name+'。图鉴、奖励和商店将使用新数值。';renderDevLibrary();
}
function deleteDevCard(id){
 if(Object.hasOwn(BASE_CARD_DATA,id)){if(!confirm('恢复「'+CARD[id].name+'」的默认数值？'))return;delete devOverrides[id];CARD[id]=BASE_CARD_DATA[id]}
 else{if(!confirm('删除自定义卡牌「'+CARD[id].name+'」？'))return;delete devCustom[id];delete devOverrides[id];delete CARD[id]}
 persistDeveloperCards();resetDevEditor();renderDevLibrary();
}
function openDeveloper(){resetDevEditor();renderDevLibrary();show('developer')}function deckView(){let counts={};s.deck.forEach(id=>counts[id]=(counts[id]||0)+1);$('deckList').innerHTML='';Object.keys(counts).forEach(id=>{let d=CARD[id],el=document.createElement('div');el.className='panel deck-card';let art=document.createElement('div');art.innerHTML=svgArt(d.art);el.appendChild(art);let body=document.createElement('div'),title=document.createElement('h3');title.className='gold';title.textContent=d.name+' × '+counts[id];body.appendChild(title);let desc=document.createElement('p');desc.textContent=d.desc;body.appendChild(desc);let rarity=document.createElement('small');rarity.className='rarity rarity-'+(d.rarity||'common');rarity.textContent=rarityLabel(d.rarity);body.appendChild(rarity);body.appendChild(document.createElement('br'));let meta=document.createElement('small');meta.className='muted';meta.textContent=d.type+' · 能量 '+d.cost;body.appendChild(meta);el.appendChild(body);$('deckList').appendChild(el)});show('deck')}
loadDeveloperCards();bindSettings();$('openDeveloper').onclick=openDeveloper;$('developerBack').onclick=()=>show('title');$('devSaveCard').onclick=saveDevCard;$('devNewCard').onclick=resetDevEditor;$('devSearch').oninput=renderDevLibrary;$('openCardDex').onclick=()=>{renderCardDex('all');show('cardDex')};$('cardDexBack').onclick=()=>show('title');document.querySelectorAll('[data-dex-filter]').forEach(b=>b.onclick=()=>renderCardDex(b.dataset.dexFilter));$('newRun').onclick=()=>{if(s&&!confirm('开始新远征将覆盖当前进度，确定吗？'))return;characterSelect()};
$('confirmCharacter').onclick=start;
$('continueRun').onclick=()=>{if(!load()){refreshTitleMenu();return}endTurnCooldown=false;if(s.pendingReward&&activeNode){renderPendingReward()}else if(s.combat&&enemy){logLines=[];show('battle');renderBattle();log('已恢复上次战斗。');if(s.combat.ending&&enemy.hp<=0)winBattle();else if(isEnemyTurnInProgress(s.combat))resolveEndTurn({resume:true})}else show('map')};
$('saveBtn').onclick=()=>{if(s){save();alert('存档已保存到当前浏览器。')}else alert('当前没有进行中的远征。')};
$('loadBtn').onclick=()=>{if(load()){show('map');alert('存档读取成功。')}else alert('没有找到有效存档。')};
$('deckNode').onclick=deckView;$('endTurn').onclick=endTurn;$('campBack').onclick=()=>finishRouteNode();$('campRest').onclick=()=>{let n=Math.ceil(s.maxHp*.3);s.hp=Math.min(s.maxHp,s.hp+n);finishRouteNode()};$('campForge').onclick=showForgeChoices;$('shopBack').onclick=()=>finishRouteNode();$('fleeBtn').onclick=()=>{if(confirm('确定撤退？本次战斗不会获得奖励。')){s.combat=null;save();show('map')}};
$('skipReward').onclick=()=>{if(s)s.pendingReward=null;finishRouteNode()};$('backMap').onclick=()=>show('map');$('restart').onclick=()=>characterSelect();$('toTitle').onclick=()=>show('title');
refreshTitleMenu();window.addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save()});
