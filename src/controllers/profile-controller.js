/* Coordinates save-slot and hero-run lifecycle without owning profile DOM rendering. */
export function createProfileController({
  profileService,
  window,
  getHighlightedSlotId,
  setHighlightedSlotId,
  getSelectedSlotId,
  setSelectedSlotId,
  getSelectedHero,
  setSelectedHero,
  createRunState,
  resetCombatLog,
  getActiveProfile,
  setActiveProfile,
  getState,
  setState,
  setEnemy,
  setActiveNode,
  saveService,
  getRouteController,
  getCombatController,
  getNodeUI,
  showScreen,
  renderProfiles,
  refreshTitleMenu
}) {
  function save() {
    const saved = saveService.save();
    if (saved && getActiveProfile()) profileService.touch(getActiveProfile().id);
    return saved;
  }

  function saveAndQuit() {
    if (!getState() || !save()) return false;
    showScreen('title');
    return true;
  }

  function abandonRun() {
    if (!getState() && !saveService.hasSave()) return false;
    if (!window.confirm('放弃本次远征？当前角色、地图进度与战斗存档将被删除，已解锁的奖杯和永久记录不会受影响。')) return false;
    const activeProfile = getActiveProfile();
    const cleared = activeProfile?.id
      ? profileService.remove(activeProfile.id)
      : saveService.clear();
    if (!cleared) return false;
    setActiveProfile(null);
    setSelectedSlotId('');
    setHighlightedSlotId('');
    setState(null);
    setEnemy(null);
    setActiveNode(null);
    resetCombatLog();
    refreshTitleMenu();
    showScreen('title');
    return true;
  }

  function startSelectedRun() {
    const id = getSelectedSlotId();
    if (!id) {
      openProfiles();
      return;
    }

    const hero = getSelectedHero();
    const profile = profileService.create(id, hero);
    if (!profile) {
      window.alert('该存档槽无法创建新远征，请确认槽位为空。');
      openProfiles();
      return;
    }

    setActiveProfile(profile);
    setActiveNode(null);
    setEnemy(null);
    resetCombatLog();
    const state = createRunState(hero);
    state.currentLane = null;
    setState(state);
    if (!save()) window.alert('角色已创建，但冒险存档写入失败。本次游玩将无法保存。');
    showScreen('map');
  }

  function restoreActiveProfile() {
    const id = profileService.getActiveId();
    if (id && profileService.hasSave(id)) setActiveProfile(profileService.get(id));
  }

  function readSlotFloor(id) {
    return profileService.get(id)?.floor || 1;
  }

  function openProfiles() {
    setHighlightedSlotId('');
    renderProfiles();
    showScreen('profiles');
  }

  function beginSlotRun(id) {
    if (!id || profileService.hasStoredSave(id)) return;
    setSelectedSlotId(id);
    setSelectedHero('knight');
    getNodeUI().characterSelect();
  }

  function continueProfile(id) {
    if (!profileService.setActive(id)) return;
    const profile = profileService.get(id);
    setActiveProfile(profile);
    setSelectedSlotId(id);
    setSelectedHero(profile.hero);
    setState(null);
    setEnemy(null);
    setActiveNode(null);
    getCombatController().resetLog();

    if (saveService.load()) {
      const state = getState();
      if (state.pendingFinalVictory) {
        getRouteController().finishRouteNode();
      } else if (state.pendingRewards) {
        getCombatController().resumePendingVictory();
      } else if (state.combat?.enemy) {
        getCombatController().resetLog();
        showScreen('battle');
        getCombatController().renderBattle();
        getCombatController().log('已恢复该存档的上次战斗。');
        if (state.combat.victoryPending) getCombatController().resumePendingVictory();
        else if (state.combat.turnResolution) getCombatController().resumePendingTurn();
      } else {
        showScreen('map');
      }
      return;
    }

    if (profileService.hasStoredSave(id)) {
      window.alert('该存档无法读取。为避免覆盖数据，已停止继续操作。');
    }
  }

  function chooseSelectedSlot() {
    const slot = profileService.get(getHighlightedSlotId());
    if (!slot) return;
    if (slot.occupied) {
      if (slot.valid) continueProfile(slot.id);
      else window.alert('该存档数据异常，请删除后重新开始。');
    } else {
      beginSlotRun(slot.id);
    }
  }

  function restartSelectedJourney() {
    const slot = profileService.get(getHighlightedSlotId());
    if (!slot?.occupied) return;

    if (!slot.valid) {
      const confirmed = window.confirm(
        slot.name + '的存档无法读取。系统会先将原始数据备份到浏览器本地恢复区，再清空该槽位并开始新旅途。原始数据不会直接删除。是否继续？'
      );
      if (!confirmed) return;
      if (!profileService.archiveInvalid(slot.id)) {
        window.alert('无法安全备份损坏的存档，原数据未改动。请检查浏览器本地存储空间后重试。');
        return;
      }
    } else {
      if (!window.confirm('重新开始' + slot.name + '？当前旅途进度将被新旅途覆盖。')) return;
      profileService.remove(slot.id);
    }

    setActiveProfile(null);
    setSelectedSlotId('');
    setState(null);
    setEnemy(null);
    setActiveNode(null);
    beginSlotRun(slot.id);
  }

  function deleteProfile(slot) {
    if (!window.confirm('确定删除' + slot.name + '及其中的全部冒险进度？此操作无法撤销。')) return;
    profileService.remove(slot.id);
    if (getHighlightedSlotId() === slot.id) setHighlightedSlotId('');
    if (getActiveProfile()?.id === slot.id) {
      setActiveProfile(null);
      setSelectedSlotId('');
      setState(null);
      setEnemy(null);
      setActiveNode(null);
    }
    renderProfiles();
    refreshTitleMenu();
  }

  return Object.freeze({
    readSlotFloor,
    save,
    saveAndQuit,
    abandonRun,
    openProfiles,
    startSelectedRun,
    restoreActiveProfile,
    beginSlotRun,
    continueProfile,
    chooseSelectedSlot,
    restartSelectedJourney,
    deleteProfile
  });
}
