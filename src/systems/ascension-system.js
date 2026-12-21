/* Persistent per-hero trophy collection and ascension rules. */
export const TROPHY_TIERS = Object.freeze([
  { level: 1, id: 'bronze', name: '初征者', material: 'bronze', description: '首次征服四幕远征。' },
  { level: 2, id: 'silver', name: '淬银勇者', material: 'silver', description: '第二次征服四幕远征。' },
  { level: 3, id: 'gold', name: '黄金征服者', material: 'gold', description: '第三次征服四幕远征。' },
  { level: 4, id: 'jade', name: '翡翠守望者', material: 'jade', description: '第四次征服四幕远征。' },
  { level: 5, id: 'ruby', name: '赤曜传奇', material: 'ruby', description: '第五次征服四幕远征。' },
  { level: 6, id: 'diamond', name: '钻石不朽者', material: 'diamond', description: '第六次征服四幕远征。' },
  { level: 7, id: 'rainbow', name: '彩虹终章', material: 'rainbow', description: '第七次征服四幕远征，完成角色终极试炼。' }
]);

export const HERO_ASCENSION_RULES = Object.freeze({
  knight: {
    title: '血誓试炼',
    penaltyLabel: '最大生命',
    description: '每次进阶降低 10 点最大生命，最低保留 10 点。',
    getModifiers(baseHp, level) {
      return { maxHp: Math.max(10, baseHp - Math.min(6, level) * 10), startingHandSize: 5 };
    }
  },
  witch: {
    title: '秘仪试炼',
    penaltyLabel: '初始手牌',
    description: '每次进阶少抽 1 张初始手牌，最低保留 3 张。',
    getModifiers(baseHp, level) {
      return { maxHp: baseHp, startingHandSize: Math.max(3, 5 - Math.min(2, level)) };
    }
  }
});

const FINAL_HERO_TROPHIES = Object.freeze({
  knight: { id: 'knight-rainbow', name: '誓约圣杯', material: 'rainbow', variant: 'knight', level: 7, description: '以不灭誓约征服七次远征，铸成骑士的终极荣光。' },
  witch: { id: 'witch-rainbow', name: '星月秘仪杯', material: 'rainbow', variant: 'witch', level: 7, description: '以星火与月蚀征服七次远征，凝成巫女的终极秘仪。' }
});

export function getHeroTrophy(hero, trophy) {
  if (!trophy || trophy.id !== 'rainbow') return trophy;
  return FINAL_HERO_TROPHIES[hero] || trophy;
}

const EMPTY_PROGRESS = Object.freeze({ completedRuns: 0, bestInfiniteLevel: 0 });

function normalizeProgress(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...EMPTY_PROGRESS };
  return {
    completedRuns: Number.isSafeInteger(value.completedRuns) && value.completedRuns >= 0
      ? value.completedRuns : 0,
    bestInfiniteLevel: Number.isSafeInteger(value.bestInfiniteLevel) && value.bestInfiniteLevel >= 0
      ? value.bestInfiniteLevel : 0,
    completedRunIds: Array.isArray(value.completedRunIds)
      ? [...new Set(value.completedRunIds.filter(id => typeof id === 'string' && id.length > 0))]
      : []
  };
}

export function createAscensionSystem({ heroes, storage = globalThis.localStorage, profileKey = 'emberQuestTrophies_v1' }) {
  function readProfile() {
    try {
      const parsed = JSON.parse(storage.getItem(profileKey) || '{}');
      const profile = {};
      Object.keys(heroes).forEach(hero => { profile[hero] = normalizeProgress(parsed[hero]); });
      return profile;
    } catch {
      return Object.fromEntries(Object.keys(heroes).map(hero => [hero, { ...EMPTY_PROGRESS }]));
    }
  }

  function getProgress(hero) {
    const progress = readProfile()[hero] || { ...EMPTY_PROGRESS };
    return {
      completedRuns: progress.completedRuns,
      bestInfiniteLevel: progress.bestInfiniteLevel,
      unlockedTrophies: Math.min(TROPHY_TIERS.length, progress.completedRuns),
      nextChallengeLevel: progress.completedRuns + 1,
      infiniteLevel: Math.max(0, progress.completedRuns - TROPHY_TIERS.length)
    };
  }

  function getRunModifiers(hero, baseHp, level = getProgress(hero).completedRuns) {
    const rule = HERO_ASCENSION_RULES[hero];
    return rule ? rule.getModifiers(baseHp, level) : { maxHp: baseHp, startingHandSize: 5 };
  }

  function getEnemyMultiplier(level) {
    return 1 + Math.max(0, level - (TROPHY_TIERS.length - 1)) * 0.05;
  }

  function recordVictory(hero, runId) {
    if (!heroes[hero] || typeof runId !== 'string' || runId.length === 0) {
      return { saved: false, progress: getProgress(hero), trophy: null };
    }

    const profile = readProfile();
    const previous = normalizeProgress(profile[hero]);
    if (previous.completedRunIds.includes(runId)) {
      return {
        saved: true,
        alreadyRecorded: true,
        progress: getProgress(hero),
        trophy: null
      };
    }

    const completedRuns = previous.completedRuns + 1;
    const bestInfiniteLevel = Math.max(
      previous.bestInfiniteLevel,
      Math.max(0, completedRuns - TROPHY_TIERS.length)
    );
    profile[hero] = {
      completedRuns,
      bestInfiniteLevel,
      completedRunIds: [...previous.completedRunIds, runId]
    };

    try {
      storage.setItem(profileKey, JSON.stringify(profile));
    } catch {
      return { saved: false, progress: getProgress(hero), trophy: null };
    }

    return {
      saved: true,
      alreadyRecorded: false,
      progress: getProgress(hero),
      trophy: completedRuns <= TROPHY_TIERS.length
        ? getHeroTrophy(hero, TROPHY_TIERS[completedRuns - 1])
        : null
    };
  }

  return Object.freeze({ getProgress, getRunModifiers, getEnemyMultiplier, recordVictory });
}
