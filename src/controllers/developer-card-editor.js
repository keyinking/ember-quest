/* Developer card editor: persistence and form orchestration isolated from the app entry. */
export function createDeveloperCardEditor({
  cards,
  baseCards,
  document: documentRef,
  getById,
  getStorage,
  rarityLabel,
  confirmAction = message => window.confirm(message),
  isCardReferenced = () => false,
  now = () => Date.now()
}) {
  const document = documentRef;
  const $ = getById;
  let overrides = {};
  let custom = {};
  let editingId = null;

  function storage() {
    return getStorage();
  }

  function load() {
    try {
      const savedOverrides = JSON.parse(storage().getItem('emberQuestDevOverrides_v1') || '{}');
      const savedCustom = JSON.parse(storage().getItem('emberQuestDevCustom_v1') || '{}');
      overrides = savedOverrides && typeof savedOverrides === 'object' && !Array.isArray(savedOverrides)
        ? savedOverrides : {};
      custom = savedCustom && typeof savedCustom === 'object' && !Array.isArray(savedCustom)
        ? savedCustom : {};
      Object.entries(custom).forEach(([id, card]) => { cards[id] = card; });
      Object.entries(overrides).forEach(([id, card]) => {
        if (cards[id] && baseCards[id]) {
          cards[id] = { ...baseCards[id], ...card, builds: card.builds || baseCards[id].builds || [] };
        }
      });
    } catch (error) {
      overrides = {};
      custom = {};
    }
  }

  function persist() {
    storage().setItem('emberQuestDevOverrides_v1', JSON.stringify(overrides));
    storage().setItem('emberQuestDevCustom_v1', JSON.stringify(custom));
  }

  function reset() {
    editingId = null;
    const deleteButton = $('devDeleteCard');
    if (deleteButton) deleteButton.remove();
    $('devCardId').disabled = false;
    ['devCardId', 'devCardName', 'devCardDesc'].forEach(id => { $(id).value = ''; });
    $('devCost').value = 1;
    $('devType').value = '攻击';
    $('devRarity').value = 'common';
    ['devDamage', 'devBlock', 'devDraw', 'devHeal'].forEach(id => { $(id).value = 0; });
    $('devArt').value = 'sword';
    $('devStatus').textContent = '填写信息后保存新卡牌。';
  }

  function deleteCard(id) {
    const current = cards[id];
    if (!current) return;
    if (!baseCards[id] && isCardReferenced(id)) {
      $('devStatus').textContent = '无法删除：已有存档仍在使用这张卡。请先结束或移除相关旅途中的卡牌。';
      return false;
    }
    const isBaseCard = Boolean(baseCards[id]);
    const message = isBaseCard
      ? '恢复「' + current.name + '」的默认数值？'
      : '删除自定义卡牌「' + current.name + '」？';
    if (!confirmAction(message)) return;

    if (isBaseCard) {
      delete overrides[id];
      cards[id] = baseCards[id];
    } else {
      delete custom[id];
      delete cards[id];
    }
    try {
      persist();
      reset();
      render();
    } catch (error) {
      $('devStatus').textContent = '保存失败：浏览器本地存储不可用。';
    }
  }

  function edit(id) {
    const card = cards[id];
    if (!card) return;
    editingId = id;
    $('devCardId').value = id;
    $('devCardId').disabled = true;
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
    $('devStatus').textContent = '正在编辑：' + card.name;

    let deleteButton = $('devDeleteCard');
    if (!deleteButton) {
      deleteButton = document.createElement('button');
      deleteButton.id = 'devDeleteCard';
      deleteButton.textContent = '删除自定义卡 / 恢复默认';
      $('devSaveCard').parentNode.appendChild(deleteButton);
    }
    deleteButton.onclick = () => deleteCard(id);
  }

  function render() {
    const query = ($('devSearch').value || '').trim().toLowerCase();
    const ids = Object.keys(cards)
      .filter(id => (id + ' ' + cards[id].name).toLowerCase().includes(query))
      .sort((a, b) => cards[a].name.localeCompare(cards[b].name));
    $('devCardCount').textContent = '（' + ids.length + ' 张）';
    const list = $('devCardList');
    list.innerHTML = '';
    ids.forEach(id => {
      const card = cards[id];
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
    const id = editingId || $('devCardId').value.trim() || ('custom_' + now().toString(36));
    const name = $('devCardName').value.trim();
    const desc = $('devCardDesc').value.trim();
    if (!name || !desc) {
      $('devStatus').textContent = '卡牌名称和描述不能为空。';
      return false;
    }

    // Keep non-editable gameplay metadata (for example card interaction rules)
    // when an existing built-in or custom card is edited in Developer Mode.
    const card = {
      ...(cards[id] || {}),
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

    if (editingId || baseCards[id]) overrides[id] = card;
    else custom[id] = card;
    cards[id] = card;
    try {
      persist();
    } catch (error) {
      $('devStatus').textContent = '保存失败：浏览器本地存储不可用。';
      return false;
    }
    $('devCardId').disabled = false;
    $('devStatus').textContent = '已保存：' + name + '。图鉴、奖励和商店已同步。';
    render();
    return true;
  }

  function open() {
    reset();
    render();
  }

  return Object.freeze({ load, open, reset, edit, render, save, deleteCard });
}
