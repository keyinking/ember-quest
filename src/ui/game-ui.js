/* DOM rendering facade. Game state and gameplay actions are injected by the application. */

  function createGameUI({ document: documentRef, window: windowRef, getById, getState, getEnemy, heroes, cards, relics, potions, acts, nodeInfo, dexArchetype, enemyArt, heroArt, svgArt, usePotion, playCard, selectRouteNode, buildRoute, canSelectNode, buildSynergySystem, getAscensionProgress = () => ({ unlockedTrophies: 0, bestInfiniteLevel: 0, completedRuns: 0, infiniteLevel: 0 }), trophyTiers = [], ascensionRules = {}, getHeroTrophy = (hero, trophy) => trophy }) {
    const document = documentRef;
    const window = windowRef;
    const $ = getById;
    const HEROES = heroes;
    const CARD = cards;
    const ACTS = acts;
    const NODE_INFO = nodeInfo;
    const TROPHY_TIERS = trophyTiers;
    const HERO_ASCENSION_RULES = ascensionRules;

    function rarityLabel(r) { return ({ common: '普通', uncommon: '罕见', rare: '稀有', epic: '稀有', legendary: '稀有' })[r || 'common']; }
    function cardMarkup(id) {
      const card = cards[id], rarity = card.rarity || 'common';
      const typeClass = ({ '攻击': 'attack', '技能': 'skill', '法术': 'spell' })[card.type] || 'other';
      return '<div class="card-frame card-' + typeClass + ' rarity-' + rarity + '" data-card-id="' + id + '"><div class="card-cost" aria-label="能量消耗 ' + card.cost + '">' + card.cost + '</div><div class="card-title">' + card.name + '</div><div class="card-art" data-art="' + card.art + '">' + svgArt(card.art) + '</div><p class="card-desc">' + card.desc + '</p><div class="card-type"><span>' + card.type + '</span><span class="rarity rarity-' + rarity + '">' + rarityLabel(rarity) + '</span></div></div>';
    }
    function renderRelics() {
      const state = getState(), relicHost = $('relicInventory'), potionHost = $('potionInventory');
      if (!relicHost || !potionHost) return;
      relicHost.innerHTML = (state.relics || []).map(id => '<span class="relic-chip" title="' + (relics[id]?.desc || '') + '">' + (relics[id]?.icon || '◇') + ' ' + (relics[id]?.name || id) + '</span>').join('') || '<span class="muted">尚无遗物</span>';
      potionHost.innerHTML = '';
      (state.potions || []).forEach((id, index) => {
        const potion = potions[id], button = document.createElement('button');
        button.className = 'potion-chip'; button.textContent = (potion?.icon || '✦') + ' ' + (potion?.name || id);
        button.title = potion?.desc || ''; button.onclick = () => usePotion(index); potionHost.appendChild(button);
      });
      if (!state.potions.length) potionHost.innerHTML = '<span class="muted">空药水槽（最多 2 瓶）</span>';
    }
    function renderLog(lines) { $('battleLog').innerHTML = lines.slice(0, 5).map(line => '<div>› ' + line + '</div>').join(''); }

    function buildProgressMarkup(deck) {
      if (!buildSynergySystem) return '';
      const profile = buildSynergySystem.getDeckProfile(deck);
      return '<div class="build-readout-grid">' + Object.entries(profile).map(([key, item]) => {
        const status = item.tier >= 2 ? 'tier-two' : item.tier === 1 ? 'tier-one' : 'tier-zero';
        const progress = item.tier === 2 ? 'II 阶已成型' : item.tier === 1 ? item.count + ' / 5 · I 阶' : item.count + ' / 3';
        const detail = item.tier === 2 ? item.advancedEffect : item.tier === 1 ? item.advancedEffect : '再获得 ' + Math.max(0, item.threshold - item.count) + ' 张同类牌：' + item.effect;
        return '<div class="build-chip ' + status + '" data-build="' + key + '" title="' + item.effect + (item.tier >= 2 ? '；' + item.advancedEffect : '') + '"><div class="build-chip-head"><b>' + item.name + '</b><small>' + progress + '</small></div><span>' + detail + '</span></div>';
      }).join('') + '</div>';
    }

    function renderBuildProgress(deck) {
      const host = $('buildReadout');
      if (host) host.innerHTML = buildProgressMarkup(deck);
    }

    function inspectPile(type) {
      const state = getState();
      if (!state?.combat) return;
      const pile = type === 'draw' ? state.combat.draw : state.combat.discard;
      $('pileTitle').textContent = (type === 'draw' ? '抽牌堆' : '弃牌堆') + ' · ' + pile.length + ' 张';
      $('pileCards').innerHTML = '';
      if (!pile.length) $('pileCards').innerHTML = '<p class="muted">这里暂时没有卡牌。</p>';
      else pile.forEach((id, index) => {
        const card = cards[id], element = document.createElement('div');
        element.className = 'pile-card';
        element.innerHTML = '<b>' + card.name + '</b><small>' + card.desc + '</small><small>' + card.type + ' · ' + card.cost + ' 能量 · ' + (index + 1) + '</small>';
        $('pileCards').appendChild(element);
      });
      $('pileModal').hidden = false;
    }
    let soundEnabled = false, audioContext = null;
    function playSound(kind = 'hit') {
      if (!soundEnabled) return;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        audioContext ||= new AudioContextClass();
        if (audioContext.state === 'suspended') audioContext.resume();
        const now = audioContext.currentTime;
        const presets = {
          hit: [150, 0.09, 'triangle', 0.045],
          phase: [440, 0.42, 'sawtooth', 0.055],
          attack: [105, 0.16, 'square', 0.035],
          guard: [260, 0.12, 'sine', 0.025],
          magic: [620, 0.2, 'sine', 0.03]
        };
        const [frequency, duration, wave, volume] = presets[kind] || presets.hit;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(frequency, now);
        if (kind === 'phase') oscillator.frequency.exponentialRampToValueAtTime(880, now + duration);
        else oscillator.frequency.exponentialRampToValueAtTime(Math.max(55, frequency * 0.55), now + duration);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.start(now); oscillator.stop(now + duration);
      } catch (_) { /* Audio is optional; combat must remain playable without it. */ }
    }
    function toggleSound() {
      soundEnabled = !soundEnabled;
      if (soundEnabled) playSound('magic');
      const button = $('soundToggle');
      if (button) {
        button.textContent = soundEnabled ? '音效：开启' : '音效：关闭';
        button.setAttribute('aria-pressed', String(soundEnabled));
      }
    }
    function showEffect(message, type = 'damage', target = 'enemyFighter') {
      const host = $(target) || $('battleScene'), element = document.createElement('div');
      element.className = 'fx ' + type; element.textContent = message; host.appendChild(element);
      setTimeout(() => element.remove(), type === 'phase' ? 1900 : 1050);
      if (type === 'phase') {
        const scene = $('battleScene');
        scene.classList.remove('phase-transition');
        void scene.offsetWidth;
        scene.classList.add('phase-transition');
        setTimeout(() => scene.classList.remove('phase-transition'), 1500);
      }
    }
    function renderRewards({ enemyName, earned, relicDrop, potionDrop, cardIds, skipText, onChoose }) {
      $('rewardText').textContent = '击败 ' + enemyName + '！获得金币 ' + earned + '。' + (relicDrop ? '获得遗物：' + relicDrop + '。' : '') + (potionDrop ? '额外获得一瓶随机药水。' : '') + '选择一张卡牌加入牌组。';
      $('rewardCards').innerHTML = '';
      cardIds.forEach(id => {
        const card = cards[id], rarity = card.rarity || 'common', element = document.createElement('div');
        element.className = 'card reward-card rarity-' + rarity;
        element.innerHTML = cardMarkup(id);
        element.onclick = () => onChoose(id);
        $('rewardCards').appendChild(element);
      });
      $('skipReward').textContent = skipText;
    }
    function refreshTitleMenu(hasSave) {
      const button = $('continueRun');
      if (button) button.disabled = !hasSave;
      const hint = $('saveHint');
      if (hint) hint.textContent = hasSave ? '已检测到本地冒险存档 · 进度自动保存' : '暂无冒险存档 · 开始游戏后自动保存';
    }
    function setSaveHint(message) { $('saveHint').textContent = message; }
    function show(id){const s=getState();document.querySelectorAll('main .screen').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-hidden','true')});const target=$(id);if(!target)throw new Error('Unknown screen: '+id);target.classList.add('active');target.setAttribute('aria-hidden','false');const runControlsVisible=['map','battle','reward','event','camp','shop','deck'].includes(id);$('saveBtn').hidden=!runControlsVisible;$('abandonRun').hidden=!runControlsVisible;$('gameTop').style.display=id==='title'?'none':'flex';document.querySelector('.footer').style.display=id==='title'?'none':'flex';document.body.dataset.screen=id;updateTop();window.scrollTo({top:0,left:0,behavior:'instant'});if(id==='trophies'){renderTrophyRoom()}if(id==='map'){renderRouteMap();$('mapHp').textContent='生命 '+s.hp+'/'+s.maxHp;$('characterLabel').textContent=HEROES[s.hero].name+' · '+HEROES[s.hero].role}}
    function updateTop(){const s=getState();if(!s)return;$('floorTop').textContent=Math.min(60,(s.routeStep||0)+1);$('goldTop').textContent=s.gold;$('hpTop').textContent=s.hp+'/'+s.maxHp}
    let intentLayoutObserver;
    let intentPositionFrame = 0;
    function positionEnemyIntent() {
      const scene = $('battleScene'), art = $('enemyArt'), intent = $('intent');
      if (!scene || !art || !intent || !$('battle').classList.contains('active')) return;

      const sceneRect = scene.getBoundingClientRect();
      const artRect = art.getBoundingClientRect();
      const intentRect = intent.getBoundingClientRect();

      // The enemy sprite is animated with CSS transforms. Read its current
      // rendered rectangle, not offsetTop (which ignores transforms), so the
      // intent remains attached to the visible head throughout every frame.
      const top = Math.max(4, artRect.top - sceneRect.top - intentRect.height - 20);
      const center = artRect.left + artRect.width / 2 - sceneRect.left;
      intent.style.top = top + 'px';
      intent.style.left = center + 'px';

      if (!intentLayoutObserver && typeof ResizeObserver !== 'undefined') {
        intentLayoutObserver = new ResizeObserver(() => requestAnimationFrame(positionEnemyIntent));
        [scene, art, intent].forEach(node => intentLayoutObserver.observe(node));
      }
    }

    // Keep the badge synchronized with CSS idle/attack transforms. A single
    // render-time measurement is insufficient because the sprite moves
    // continuously between renders.
    function trackEnemyIntentPosition() {
      if (intentPositionFrame) return;
      const tick = () => {
        intentPositionFrame = 0;
        if (!$('battle')?.classList.contains('active')) return;
        positionEnemyIntent();
        intentPositionFrame = requestAnimationFrame(tick);
      };
      intentPositionFrame = requestAnimationFrame(tick);
    }
    window.addEventListener('resize', () => requestAnimationFrame(positionEnemyIntent));

    function renderBattle(){const s=getState(),enemy=getEnemy();if(!s||!s.combat||!enemy)return;let c=s.combat,h=HEROES[s.hero];$('battleScene').dataset.boss=enemy.behavior==='boss'?enemy.bossMechanic||'boss':'none';$('battleScene').dataset.phase=enemy.behavior==='boss'?(enemy.bossPhase||1):0;$('enemyFighter').dataset.kind=enemy.kind||'unknown';$('enemyFighter').dataset.behavior=enemy.behavior||'normal';$('enemyFighter').dataset.intent=enemy.intentType||'attack';$('enemyName').textContent=enemy.name;$('enemyTitle').textContent=enemy.name;$('enemyArt').innerHTML=enemyArt(enemy.kind);$('playerArt').innerHTML=heroArt(s.hero);$('playerName').textContent=h.name;$('turnNo').textContent=c.turn;$('energy').textContent=c.energy;$('energyMax').textContent=Math.max(c.maxEnergy||3,c.energy);$('energyLeft').textContent='剩余能量：'+c.energy;renderBuildProgress(s.deck);let orbs=$('energyOrbs');orbs.innerHTML='';for(let n=0;n<Math.max(1,c.maxEnergy||3,c.energy);n++){let orb=document.createElement('span');orb.className='energy-orb'+(n>=c.energy?' empty':'');orbs.appendChild(orb)}$('turnHint').textContent=c.energy>0?'仍有 '+c.energy+' 点能量可用':'能量耗尽 · 可结束回合';$('playerHp').textContent='生命 '+s.hp+'/'+s.maxHp;$('playerBar').style.width=(s.hp/s.maxHp*100)+'%';$('playerBlock').textContent=c.block?'格挡 '+c.block:'';const playerEffects=[];if(c.strength)playerEffects.push('力量 +'+c.strength);if(c.weakenedTurns)playerEffects.push('衰弱 · 伤害 -25% · '+c.weakenedTurns+' 回合');if(c.counter)playerEffects.push('反击 '+c.counter);if(c.energyPenalty)playerEffects.push('能量压制 -'+c.energyPenalty);$('playerStatus').textContent=playerEffects.join(' · ');$('playerStatus').classList.toggle('has-effects',playerEffects.length>0);$('playerBlockBar').style.width=Math.min(100,Math.max(0,c.block/(s.maxHp||1)*100))+'%';$('playerBlockBar').parentElement.classList.toggle('is-active',c.block>0);$('playerBlockBar').classList.toggle('is-active',c.block>0);$('enemyHp').textContent='生命 '+enemy.hp+'/'+enemy.maxHp;$('enemyBar').style.width=(enemy.hp/enemy.maxHp*100)+'%';$('enemyBlock').textContent=enemy.block?'格挡 '+enemy.block:'';const enemyEffects=[];if(enemy.nextAttackBonus)enemyEffects.push('蓄力攻击 +'+enemy.nextAttackBonus);if(enemy.weakenedTurns)enemyEffects.push('虚弱 '+enemy.weakenedTurns+' 回合');if(enemy.bossRegenerated)enemyEffects.push('根脉恢复 '+enemy.bossRegenerated);$('enemyStatus').textContent=enemyEffects.join(' · ');$('enemyStatus').classList.toggle('has-effects',enemyEffects.length>0);$('enemyBlockBar').style.width=Math.min(100,Math.max(0,enemy.block/(enemy.maxHp||1)*100))+'%';$('enemyBlockBar').parentElement.classList.toggle('is-active',enemy.block>0);$('enemyBlockBar').classList.toggle('is-active',enemy.block>0);$('enemyTitle').textContent=enemy.name+(enemy.behavior==='boss'?' · '+((enemy.bossPhase||1)>=2?'第二阶段':'第一阶段'):'')+(enemy.burn?' · 灼烧 '+enemy.burn:'')+(enemy.vulnerable?' · 易伤':'')+(enemy.counterDamage?' · 反击 '+enemy.counterDamage:'');const bossIntents={ash_king:{charge:'意图：余烬审判蓄力（下次攻击 +13）',attack:'意图：王权焚击 '+enemy.damage+' 点',hex:'意图：灰烬诅咒（下回合伤害 -25%）'},moon_tree:{entangle:'意图：月蚀根缚 '+enemy.damage+' 点（能量 -1）',defend:'意图：古树结界（获得 9 点格挡）',attack:'意图：根脉抽击 '+enemy.damage+' 点'},underworld_regent:{defend:'意图：亡者敕令（获得 18 格挡并反击 8）',attack:'意图：冥府裁决 '+enemy.damage+' 点（下回合能量 -1）',charge:'意图：王庭蓄势（下次攻击 +5）'},star_titan:{charge:'意图：星核过载（下次攻击 +10）',attack:'意图：陨星重击 '+enemy.damage+' 点'}};const normalIntents={defend:'意图：防御（获得 '+(enemy.behavior==='sentinel'?12:9)+' 点格挡）',charge:'意图：蓄力（下次攻击预计 '+(enemy.baseDamage+Math.min(10,(enemy.nextAttackBonus||0)+5))+' 点）',flurry:'意图：连续扑击（两次攻击，共 '+enemy.damage+' 点）',entangle:'意图：根须缠绕（攻击 '+enemy.damage+' 点，并使下回合能量 -1）',hex:'意图：衰弱诅咒（下回合伤害 -25%）'};$('intent').textContent=(enemy.behavior==='boss'?((enemy.bossPhase||1)>=2?'第二阶段 · ':'')+(bossIntents[enemy.bossMechanic]?.[enemy.intentType]||'意图：攻击 '+enemy.damage+' 点'):normalIntents[enemy.intentType])||'意图：攻击 '+enemy.damage+' 点';$('intent').className='intent intent-'+enemy.intentType;renderRelics();$('heroSleeveBattle').className='hero-sleeve-banner sleeve-'+HEROES[s.hero].sleeve.theme;$('heroSleeveBattle').innerHTML='<span class="sleeve-crest">'+HEROES[s.hero].sleeve.crest+'</span><div><b>'+HEROES[s.hero].sleeve.name+'卡套</b><small>'+HEROES[s.hero].sleeve.description+'</small></div>';$('drawCount').textContent=c.draw.length;$('discardCount').textContent=c.discard.length;$('drawPileBtn').title='查看抽牌堆（'+c.draw.length+' 张）';$('discardPileBtn').title='查看弃牌堆（'+c.discard.length+' 张）';$('hand').innerHTML='';c.hand.forEach((id,i)=>{let d=CARD[id],el=document.createElement('div');el.className='card rarity-'+(d.rarity||'common')+(c.energy<d.cost?' unplayable':'');el.innerHTML=cardMarkup(id)+'<div class="card-foil"></div>';el.onclick=()=>playCard(i);$('hand').appendChild(el)});$('endTurn').disabled=false;positionEnemyIntent();trackEnemyIntentPosition()}
    function renderRouteMap(){const s=getState();if(!s.route||s.route.length!==60)s.route=buildRoute();let step=s.routeStep||0,ai=Math.min(3,Math.floor(step/15)),act=ACTS[ai],start=ai*15,end=start+15,done=step-start,next=step+1;$('routeTitle').textContent=act.name+' · 第 '+['一','二','三','四'][ai]+'幕';$('routeSubtitle').textContent=act.subtitle+' · '+act.boss+' 镇守本幕终点';$('routeProgress').textContent='本幕进度 '+Math.min(15,done)+' / 15 层';$('bossDistance').textContent=done>=15?'本幕 Boss 已击败':'Boss：第 15 层 · 还需 '+(15-done)+' 层';let es=s.route.filter(r=>r.floor>step&&r.floor<=end&&r.nodes.some(n=>n.type==='elite')).map(r=>r.floor-start);$('eliteDistance').textContent=es.length?'下个精英：第 '+es[0]+' 层':'本幕精英战已通过';$('actBadge').textContent='ACT '+(ai+1)+' / 4';$('actProgressFill').style.width=(done/15*100)+'%';let map=$('routeMap');map.style.setProperty('--act-hue',act.hue);map.innerHTML='';let rows=s.route.slice(start,end),NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('class','route-connector');svg.setAttribute('viewBox','0 0 700 1140');svg.setAttribute('preserveAspectRatio','none');for(let i=0;i<14;i++)rows[i].nodes.forEach(n=>(n.links||[]).forEach(id=>{let t=rows[i+1].nodes.find(x=>x.id===id);if(!t)return;let x=70+n.lane*140,z=70+t.lane*140,y=(14-i)*76+38,yy=(13-i)*76+38,m=(y+yy)/2,p=document.createElementNS(NS,'path');p.setAttribute('d','M '+x+' '+y+' C '+x+' '+m+', '+z+' '+m+', '+z+' '+yy);p.setAttribute('class','route-path'+(n.floor<=step?' passed':''));svg.appendChild(p)}));map.appendChild(svg);for(let local=15;local>=1;local--){let floor=start+local,row=s.route[floor-1],stage=document.createElement('div');stage.className='route-stage';stage.dataset.floor='第 '+local+' 层';stage.style.gridTemplateColumns='repeat(5,minmax(0,1fr))';row.nodes.forEach(n=>{let info=NODE_INFO[n.type],ok=canSelectNode(s,n),el=document.createElement('button');el.className='route-node '+n.type+(n.done?' done':'')+(ok?' available':'');el.style.gridColumnStart=String(n.lane+1);el.disabled=!ok;el.innerHTML='<span class="node-icon">'+info.icon+'</span><b>'+info.name+'</b><small>'+(n.type==='boss'?'幕末守关者':n.type==='elite'?'精英 · 稀有奖励':n.type==='rest'?'休息 / 锻造':n.type==='shop'?'卡牌与补给':n.type==='treasure'?'遗迹宝藏':n.type==='event'?'未知抉择':'第 '+local+' 层')+'</small>';if(n.done)el.innerHTML='<span class="node-icon">✧</span><b>'+info.name+'</b><small>已探索</small>';el.title=ok?'进入 '+info.name:info.desc;el.onclick=()=>selectRouteNode(n);stage.appendChild(el)});map.appendChild(stage)}let focus=[...map.querySelectorAll('.route-stage')].find(x=>x.dataset.floor==='第 '+(done+1)+' 层');map.scrollTop=focus?Math.max(0,focus.offsetTop-map.offsetTop-map.clientHeight/2+38):map.scrollHeight;$('routePrompt').textContent=done>=15?'本幕已完成':'选择与当前路线相连的第 '+(done+1)+' 层节点';$('routeDescription').textContent=done===0?'从底部的起点出发。每个节点只连接下一层的少数节点，路线会分支、汇合，但不会跨层乱连。':'沿已点亮的路径前进。每幕第 15 层固定为 Boss，击败后进入下一幕。';$('routeChoices').innerHTML=''}
    let dexHeroFilter='all', dexRarityFilter='all';
    function renderCardDex(filter='all'){
      if(filter.startsWith('hero:')) dexHeroFilter=filter.slice(5);
      else if(filter.startsWith('rarity:')) dexRarityFilter=filter.slice(7);
      else if(filter==='all'){dexHeroFilter='all';dexRarityFilter='all'}
      const DEX_ARCHETYPE=dexArchetype, allIds=Object.keys(cards);
      const ids=allIds.filter(id=>{
        const card=cards[id], owner=card.hero||'neutral';
        return (dexHeroFilter==='all'||owner===dexHeroFilter) &&
          (dexRarityFilter==='all'||(card.rarity||'common')===dexRarityFilter);
      });
      $('dexCount').textContent='图鉴共 '+allIds.length+' 张 · '+({all:'全部角色',knight:'灰烬骑士',witch:'焰语巫女',neutral:'中立卡牌'}[dexHeroFilter])+' · 当前显示 '+ids.length+' 张';
      $('dexCards').innerHTML='';
      ids.forEach(id=>{
        const d=cards[id], rarity=d.rarity||'common', owner=d.hero||'neutral';
        const el=document.createElement('article');
        el.className='card dex-card rarity-'+rarity+' hero-card-'+owner;
        el.dataset.hero=owner;
        el.innerHTML=cardMarkup(id)+'<div class="dex-card-meta"><span class="dex-owner">'+({knight:'灰烬骑士专属',witch:'焰语巫女专属',neutral:'中立卡牌'}[owner])+'</span><span class="dex-archetype">'+(d.archetype||DEX_ARCHETYPE[id]||'基础能力')+'</span></div>';
        $('dexCards').appendChild(el);
      });
      document.querySelectorAll('[data-dex-filter]').forEach(b=>{
        const value=b.dataset.dexFilter, active=value.startsWith('hero:')?value.slice(5)===dexHeroFilter:value.startsWith('rarity:')?value.slice(7)===dexRarityFilter:value==='all'&&dexHeroFilter==='all'&&dexRarityFilter==='all';
        b.classList.toggle('active',active);
      });
    }
    function trophyMarkup(trophy, unlocked) {
      const gradient = trophy.material === 'rainbow'
        ? '<linearGradient id="cup-' + trophy.id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5364"/><stop offset=".2" stop-color="#ffcf54"/><stop offset=".4" stop-color="#65d58a"/><stop offset=".6" stop-color="#57b8ed"/><stop offset=".8" stop-color="#a47bf2"/><stop offset="1" stop-color="#ff75c8"/></linearGradient>'
        : '<linearGradient id="cup-' + trophy.id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--trophy-light)"/><stop offset=".48" stop-color="var(--trophy-main)"/><stop offset="1" stop-color="var(--trophy-dark)"/></linearGradient>';
      const emblem = trophy.variant === 'knight'
        ? '<path d="M60 27 77 35v16c0 13-7 22-17 28-10-6-17-15-17-28V35z" fill="#fff9" stroke="#fff" stroke-width="2"/><path d="M60 38v27M50 51h20" stroke="#8d493e" stroke-width="4" stroke-linecap="round"/>'
        : trophy.variant === 'witch'
          ? '<path d="M69 28a25 25 0 1 0 0 50 21 21 0 1 1 0-50z" fill="#fff9" stroke="#fff" stroke-width="2"/><path d="m82 30 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#fff"/>'
          : '<path d="m60 29 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="#fff8" stroke="#fff" stroke-width="1"/>';
      return '<article class="trophy-card trophy-' + trophy.material + (trophy.variant ? ' trophy-' + trophy.variant : '') + (unlocked ? ' unlocked' : ' locked') + '" aria-label="' + trophy.name + (unlocked ? ' 已获得' : ' 未解锁') + '">' +
        '<div class="trophy-art"><svg viewBox="0 0 120 132" role="img" aria-hidden="true"><defs>' + gradient + '</defs>' +
        '<path class="trophy-handle" d="M28 27H13v17c0 19 12 29 29 29M92 27h15v17c0 19-12 29-29 29" fill="none" stroke="url(#cup-' + trophy.id + ')" stroke-width="10" stroke-linecap="round"/>' +
        '<path d="M28 18h64v28c0 25-14 42-32 42S28 71 28 46z" fill="url(#cup-' + trophy.id + ')" stroke="#fff7" stroke-width="2"/>' +
        '<path d="M53 84h14v19H53zM40 103h40v9H40zM34 114h52v8H34z" fill="url(#cup-' + trophy.id + ')" stroke="#fff5" stroke-width="1"/>' +
        emblem + '</svg></div>' +
        '<b>' + trophy.name + '</b><small>' + (unlocked ? trophy.description : '完成第 ' + trophy.level + ' 次四幕远征解锁') + '</small>' +
        '<span class="trophy-status">' + (unlocked ? '已收藏' : '尚未获得') + '</span></article>';
    }

    function renderTrophyRoom() {
      const host = $('trophyGallery');
      if (!host) return;
      host.innerHTML = Object.keys(HEROES).map(heroId => {
        const hero = HEROES[heroId], progress = getAscensionProgress(heroId);
        const rule = HERO_ASCENSION_RULES[heroId];
        return '<section class="trophy-hero"><div class="trophy-hero-head"><div><h3>' + hero.name + ' · ' + (rule?.title || '进阶试炼') + '</h3><p>' + (rule?.description || '完成四幕远征，收集角色专属奖杯。') + '</p></div><strong>' + progress.unlockedTrophies + ' / 7</strong></div>' +
          '<div class="trophy-grid">' + TROPHY_TIERS.map((tier, index) => trophyMarkup(getHeroTrophy(heroId, tier), index < progress.unlockedTrophies)).join('') + '</div>' +
          '<div class="trophy-record">累计通关 <b>' + progress.completedRuns + '</b> 次 · 无限挑战最高纪录 <b>' + (progress.bestInfiniteLevel ? '第 ' + progress.bestInfiniteLevel + ' 阶' : '尚未开始') + '</b></div></section>';
      }).join('');
    }

    function renderVictoryTrophy({ hero, trophy, progress, saved }) {
      const host = $('victoryTrophy');
      if (!host) return;
      if (trophy) {
        host.innerHTML = '<div class="victory-trophy">' + trophyMarkup(trophy, true) + '<p>新奖杯已加入 ' + HEROES[hero].name + ' 的陈列室。</p></div>';
      } else if (progress?.unlockedTrophies >= TROPHY_TIERS.length) {
        host.innerHTML = '<p class="gold">终极彩色奖杯已获得。无限挑战纪录更新至第 ' + progress.bestInfiniteLevel + ' 阶。</p>';
      } else {
        host.innerHTML = '<p class="muted">远征完成。' + (saved ? '奖杯进度已保存。' : '奖杯记录保存失败，请检查浏览器存储空间。') + '</p>';
      }
    }

    function deckView() {
      const s = getState(), CARD = cards, counts = {};
      s.deck.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
      $('deckList').innerHTML =
        '<div class="hero-sleeve-banner sleeve-' + HEROES[s.hero].sleeve.theme + '"><span class="sleeve-crest">' + HEROES[s.hero].sleeve.crest + '</span><div><b>' + HEROES[s.hero].sleeve.name + '卡套</b><small>' + HEROES[s.hero].sleeve.description + ' · ' + HEROES[s.hero].archetypes.join(' / ') + '</small></div></div>' +
        '<section class="deck-build-panel"><h3 class="gold">构筑进度</h3><p class="muted">3 张同系卡牌形成基础联动，5 张解锁进阶效果。基础打击与防御不会自动计入流派。</p>' + buildProgressMarkup(s.deck) + '</section>';
      Object.keys(counts).forEach(id => {
        const card = CARD[id], element = document.createElement('div');
        element.className = 'deck-card';
        element.innerHTML = '<div class="deck-card-art">' + svgArt(card.art) + '</div><div><h3 class="gold">' + card.name + ' × ' + counts[id] + '</h3><p>' + card.desc + '</p><small class="rarity rarity-' + (card.rarity || 'common') + '">' + rarityLabel(card.rarity) + '</small><br><small class="muted">' + card.type + ' · 能量 ' + card.cost + '</small></div>';
        $('deckList').appendChild(element);
      });
      show('deck');
    }
    return Object.freeze({ show, updateTop, renderBattle, renderRouteMap, renderCardDex, deckView, rarityLabel, cardMarkup, renderRelics, renderLog, inspectPile, showEffect, renderRewards, refreshTitleMenu, setSaveHint, renderTrophyRoom, renderVictoryTrophy, playSound, toggleSound });
  }
export { createGameUI };
