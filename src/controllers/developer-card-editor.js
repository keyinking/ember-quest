/* Built-in card balance editor. Legacy custom definitions are loaded read-only for old saves. */
export function createDeveloperCardEditor({
  cards,
  baseCards,
  document: documentRef,
  getById,
  getStorage,
  rarityLabel,
  confirmAction = message => window.confirm(message)
}) {
  const document = documentRef;
  const $ = getById;
  let overrides = {};
  let legacyCustom = {};
  let editingId = null;

  function storage() {
    return getStorage();
  }

  function load() {
    try {
      const savedOverrides = JSON.parse(storage().getItem('emberQuestDevOverrides_v1') || '{}');
      const savedLegacyCustom = JSON.parse(storage().getItem('emberQuestDevCustom_v1') || '{}');
      overrides = savedOverrides && typeof savedOverrides === 'object' && !Array.isArray(savedOverrides)
        ? savedOverrides : {};
      legacyCustom = savedLegacyCustom && typeof savedLegacyCustom === 'object' && !Array.isArray(savedLegacyCustom)
        ? savedLegacyCustom : {};

      // Keep old custom-card definitions available only to existing saved runs.
      // They are not exposed in the card library, rewards, shop, or editor.
      Object.entries(legacyCustom).forEach(([id, card]) => {
        if (!baseCards[id] && card && typeof card === 'object') cards[id] = card;
      });
      Object.entries(overrides).forEach(([id, card]) => {
        if (baseCards[id] && card && typeof card === 'object') {
          cards[id] = { ...baseCards[id], ...card, builds: card.builds || baseCards[id].builds || [] };
        }
      });
    } catch {
      overrides = {};
      legacyCustom = {};
    }
  }

  function persist() {
    storage().setItem('emberQuestDevOverrides_v1', JSON.stringify(overrides));
  }

  function reset() {
    editingId = null;
    const restoreButton = $('devDeleteCard');
    if (restoreButton) restoreButton.remove();
    ['devCardName', 'devCardDesc'].forEach(id => { $(id).value = ''; });
    $('devCost').value = 1;
    $('devType').value = '攻击';
    $('devRarity').value = 'common';
    ['devDamage', 'devBlock', 'devDraw', 'devHeal'].forEach(id => { $(id).value = 0; });
    $('devArt').value = 'sword';
    $('devStatus').textContent = '从固定卡牌库中选择一张卡牌进行数值调整。';
  }

  function restoreDefaults(id) {
    if (!baseCards[id]) return false;
    const current = cards[id] || baseCards[id];
    if (!confirmAction('恢复「' + current.name + '」的默认数值？')) return false;
    delete overrides[id];
    cards[id] = baseCards[id];
    try {
      persist();
      reset();
      render();
      return true;
    } catch {
      $('devStatus').textContent = '保存失败：浏览器本地存储不可用。';
      return false;
    }
  }

  function edit(id) {
    if (!baseCards[id]) return;
    const card = cards[id];
    if (!card) return;
    editingId = id;
    $('devCardName').value = card.name;
    $('devCardDesc').value = card.desc;
    $('devCost').value = card.cost;
    $('devType').value = card.type;
    $('devRarity').value = card.rarity || 'common';
    $('devDamage').value = card.damage || 0;
    $('devBlock').value = card.block || 0;
    $('devDraw').value = card.draw || 0;
    $('devHeal').value = card.heal || 0;
    $('devArt').value = card.art || 'spark';
    $('devStatus').textContent = '正在编辑基础卡牌：' + card.name;

    let restoreButton = $('devDeleteCard');
    if (!restoreButton) {
      restoreButton = document.createElement('button');
      restoreButton.id = 'devDeleteCard';
      restoreButton.textContent = '恢复默认数值';
      $('devSaveCard').parentNode.appendChild(restoreButton);
    }
    restoreButton.onclick = () => restoreDefaults(id);
  }

  function render() {
    const query = ($('devSearch').value || '').trim().toLowerCase();
    const ids = Object.keys(baseCards)
      .filter(id => (id + ' ' + baseCards[id].name).toLowerCase().includes(query))
      .sort((a, b) => baseCards[a].name.localeCompare(baseCards[b].name));
    $('devCardCount').textContent = '（' + ids.length + ' 张基础卡牌）';
    const list = $('devCardList');
    list.innerHTML = '';
    ids.forEach(id => {
      const card = cards[id] || baseCards[id];
      const element = document.createElement('button');
      element.className = 'panel dev-card-item';
      element.dataset.cardId = id;
      const name = document.createElement('b');
      name.textContent = card.name;
      const meta = document.createElement('small');
      meta.textContent = id + ' · ' + rarityLabel(card.rarity) + ' · ' + card.cost + ' 能量';
      const description = document.createElement('small');
      description.textContent = card.desc;
      element.append(name, meta, description);
      element.addEventListener('click', () => edit(id));
      list.appendChild(element);
    });
  }

  function save() {
    if (!editingId || !baseCards[editingId]) {
      $('devStatus').textContent = '自定义卡牌已停用。请先从固定卡牌库选择一张基础卡牌。';
      return false;
    }
    const id = editingId;
    const name = $('devCardName').value.trim();
    const desc = $('devCardDesc').value.trim();
    if (!name || !desc) {
      $('devStatus').textContent = '卡牌名称和描述不能为空。';
      return false;
    }

    const card = {
      ...(cards[id] || baseCards[id]),
      name,
      cost: Math.max(0, Math.min(5, Number($('devCost').value) || 0)),
      type: $('devType').value,
      desc,
      rarity: $('devRarity').value,
      damage: Math.max(0, Number($('devDamage').value) || 0),
      block: Math.max(0, Number($('devBlock').value) || 0),
      draw: Math.max(0, Math.min(10, Number($('devDraw').value) || 0)),
      heal: Math.max(0, Number($('devHeal').value) || 0),
      art: $('devArt').value
    };

    overrides[id] = card;
    cards[id] = card;
    try {
      persist();
    } catch {
      $('devStatus').textContent = '保存失败：浏览器本地存储不可用。';
      return false;
    }
    $('devStatus').textContent = '已保存基础卡牌调整：' + name + '。';
    render();
    return true;
  }

  function open() {
    reset();
    render();
  }

  return Object.freeze({ load, open, reset, edit, render, save, restoreDefaults });
}
