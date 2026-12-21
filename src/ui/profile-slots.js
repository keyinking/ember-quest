/* Owns save-slot DOM rendering and presentation-only interactions. */
export function createProfileSlotsUI({
  document,
  heroes,
  profileService,
  getHighlightedSlotId,
  setHighlightedSlotId,
  readSlotFloor,
  onDeleteProfile
}) {
  const $ = id => document.getElementById(id);

  function showSlotDetail(slot) {
    setHighlightedSlotId(slot.id);
    $('profileList').hidden = true;
    const detail = $('slotDetail');
    detail.hidden = false;
    $('slotTitle').textContent = slot.name;
    const hero = slot.hero ? heroes[slot.hero] : null;
    $('slotSummary').textContent = slot.occupied
      ? slot.valid
        ? (hero?.name || '未知角色') + ' · 第 ' + Math.min(60, readSlotFloor(slot.id)) + ' 层 · 远征进行中'
        : '存档数据异常。可先备份原始数据，再重新使用此槽位。'
      : '空存档 · 选择英雄后开始一场新远征。';
    $('selectSlot').textContent = slot.occupied ? '继续旅途' : '开始新旅途';
    $('selectSlot').disabled = slot.occupied && !slot.valid;
    $('restartJourney').hidden = !slot.occupied;
    $('restartJourney').disabled = false;
    $('restartJourney').textContent = slot.valid ? '重新开始旅途' : '备份损坏存档并重新开始';
  }

  function renderProfiles() {
    const host = $('profileList');
    if (!host) return;
    host.hidden = false;
    $('slotDetail').hidden = true;
    host.innerHTML = '';
    profileService.list().forEach(slot => {
      const hero = slot.hero ? heroes[slot.hero] : null;
      const selected = getHighlightedSlotId() === slot.id;
      const card = document.createElement('article');
      card.className = 'profile-card save-slot-card' +
        (slot.occupied ? ' occupied' : ' empty') + (selected ? ' selected' : '');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-pressed', String(selected));
      const status = slot.occupied
        ? slot.valid
          ? (hero?.name || '未知角色') + ' · 第 ' + Math.min(60, readSlotFloor(slot.id)) + ' 层'
          : '存档数据异常 · 请删除后重新使用'
        : '空存档 · 可创建新远征';
      card.innerHTML = '<div class="profile-avatar">' +
        (slot.hero === 'witch' ? '✦' : slot.hero === 'knight' ? '⚔' : '＋') +
        '</div><div class="profile-info"><b>' + slot.name + '</b><span>' + status +
        '</span></div><button type="button" class="profile-continue menu-secondary">' +
        (selected ? '已选中' : '查看存档') + '</button>' +
        (slot.occupied ? '<button type="button" class="profile-delete menu-secondary">删除</button>' : '');
      const select = () => showSlotDetail(slot);
      card.addEventListener('click', event => {
        if (event.target.closest('.profile-delete')) return;
        select();
      });
      card.querySelector('.profile-continue').addEventListener('click', event => {
        event.stopPropagation();
        select();
      });
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select();
        }
      });
      card.querySelector('.profile-delete')?.addEventListener('click', event => {
        event.stopPropagation();
        onDeleteProfile(slot);
      });
      host.appendChild(card);
    });
  }

  return Object.freeze({ renderProfiles, showSlotDetail });
}
