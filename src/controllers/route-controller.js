/* Coordinates route-node transitions and delegates screen rendering to the node UI. */
export function createRouteController({
  getState,
  getActiveNode,
  setActiveNode,
  routeRules,
  rewardSystem,
  ascensionSystem,
  getNodeUI,
  getCombatController,
  getUI,
  getById,
  save,
  showScreen,
  notify = message => window.alert(message)
}) {
  const state = () => getState();
  const nodeUI = () => getNodeUI();

  function finishRouteNode() {
    const current = state();
    if (current?.victoryRecorded) return;
    const activeNode = getActiveNode();
    if (!activeNode) return;

    const progress = routeRules.completeNode(current, activeNode);
    if (progress.boss && progress.actIndex < 3) {
      const healed = Math.ceil(current.maxHp * 0.22);
      current.hp = Math.min(current.maxHp, current.hp + healed);
      current.gold += 50;
      getById('routeNotice').textContent =
        '幕间休整：获得 50 金币，恢复 ' + healed + ' 点生命。新的区域已经开启。';
    } else if (progress.boss) {
      const trophyResult = ascensionSystem?.recordVictory(current.hero);
      current.victoryRecorded = true;
      getUI()?.renderVictoryTrophy({
        hero: current.hero,
        trophy: trophyResult?.trophy || null,
        progress: trophyResult?.progress || ascensionSystem?.getProgress(current.hero),
        saved: trophyResult?.saved !== false
      });
      save();
      getById('deathStats').textContent =
        '征服四幕 · 击败 ' + current.wins + ' 个敌人 · 剩余生命 ' + current.hp + '/' + current.maxHp;
      getById('dead').querySelector('h1').textContent = '远征胜利';
      getById('dead').querySelector('.hero p').textContent =
        '四枚灰烬印记已集齐，世界的火种重归你手。';
      showScreen('dead');
      return;
    }

    save();
    setActiveNode(null);
    showScreen('map');
  }

  function selectRouteNode(node) {
    const current = state();
    if (!routeRules.canSelectNode(current, node)) return false;

    setActiveNode(node);
    save();

    if (['combat', 'elite', 'boss'].includes(node.type)) {
      getCombatController().beginBattle();
    } else if (node.type === 'rest') {
      nodeUI().showCamp();
    } else if (node.type === 'event') {
      nodeUI().showRandomEvent();
    } else if (node.type === 'shop') {
      nodeUI().showShop();
    } else if (node.type === 'treasure') {
      current.gold += 45;
      notify('打开宝箱，获得 45 枚金币。');
      finishRouteNode();
    }
    return true;
  }

  function restAtCamp() {
    rewardSystem.rest(state());
    finishRouteNode();
  }

  function upgradeCard(index, upgradedName) {
    const upgraded = rewardSystem.upgradeCard(state(), index);
    if (!upgraded) return false;
    save();
    notify('锻造完成：' + upgradedName);
    finishRouteNode();
    return true;
  }

  function openShopStock() {
    return rewardSystem.createShopStock(state());
  }

  function purchaseCard(index) {
    const result = rewardSystem.purchaseCard(state(), index);
    if (result.ok) save();
    return result;
  }

  function purchaseService(id) {
    const result = rewardSystem.purchaseService(state(), id);
    if (result.ok) save();
    return result;
  }

  function removeCard(index, price) {
    const result = rewardSystem.removeCard(state(), index, price);
    if (result.ok) save();
    return result;
  }

  function chooseEvent(choice) {
    choice.apply();
    save();
    finishRouteNode();
  }

  function leaveNode() {
    finishRouteNode();
  }

  function fleeCombat() {
    const current = state();
    current.combat = null;
    save();
    showScreen('map');
  }

  return Object.freeze({
    selectRouteNode,
    finishRouteNode,
    restAtCamp,
    upgradeCard,
    openShopStock,
    purchaseCard,
    purchaseService,
    removeCard,
    chooseEvent,
    leaveNode,
    fleeCombat
  });
}
