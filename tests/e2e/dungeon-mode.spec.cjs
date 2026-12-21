const { test, expect } = require('@playwright/test');

test.describe('独立动作地牢模式', () => {
  test('主菜单可以进入独立地牢入口并开始挑战', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#title')).toHaveClass(/active/);
    await expect(page.locator('.mode-grid .mode-card')).toHaveCount(2);
    await expect(page.locator('#cardModeTitle')).toHaveText('经典卡牌远征');
    await expect(page.locator('#dungeonModeTitle')).toHaveText('余烬地牢');
    await expect(page.locator('.mode-card--dungeon .mode-card-kicker')).toContainText('实验玩法');
    await expect(page.locator('.mode-card--dungeon .mode-card-features')).toContainText('刷新页面会重置');
    await expect(page.locator('.mode-card--cards .mode-card-features')).toContainText('卡组构筑');
    await expect(page.locator('.mode-card--dungeon .mode-card-features')).toContainText('自由移动');
    await expect(page.locator('#newRun')).toBeVisible();
    await expect(page.locator('#openDungeonMode')).toBeVisible();
    await page.locator('#openDungeonMode').click();
    await expect(page.locator('#dungeonMode')).toHaveClass(/active/);
    await expect(page.locator('#gameTop')).toBeHidden();
    await expect(page.getByRole('heading', { name: '余烬地牢' })).toBeVisible();
    await page.locator('#startDungeon').click();
    await expect(page.locator('#dungeonCanvas')).toBeVisible();
    await expect(page.locator('#dungeonHp')).toHaveText('100 / 100');
    await expect(page.locator('#dungeonKills')).toHaveText('0 / 3');
    await expect(page.locator('#dungeonWave')).toHaveText('地牢入口');
    await expect(page.locator('#dungeonDoor')).toBeHidden();
  });

  test('键盘移动会改变角色位置，近战攻击与闪避按钮可用', async ({ page }) => {
    await page.goto('/');
    await page.locator('#openDungeonMode').click();
    await page.locator('#startDungeon').click();
    const canvas = page.locator('#dungeonCanvas');
    const before = await canvas.getAttribute('data-player-x');
    await page.keyboard.down('d');
    await page.waitForTimeout(300);
    await page.keyboard.up('d');
    const after = await canvas.getAttribute('data-player-x');
    expect(Number(after)).toBeGreaterThan(Number(before));

    await page.locator('#dungeonJoystick').scrollIntoViewIfNeeded();
    const pad = await page.locator('#dungeonJoystick').boundingBox();
    await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2);
    await page.mouse.down();
    await page.mouse.move(pad.x + pad.width / 2 + 24, pad.y + pad.height / 2);
    await page.waitForTimeout(250);
    await page.mouse.up();
    const afterJoystick = await canvas.getAttribute('data-player-x');
    expect(Number(afterJoystick)).toBeGreaterThan(Number(after));

    await page.keyboard.down('d');
    await page.waitForTimeout(500);
    await page.keyboard.up('d');
    await page.locator('#dungeonAttack').click();
    await expect(page.locator('#dungeonStatus')).toContainText('长剑命中');
    await page.locator('#dungeonDodge').click();
    await expect(page.locator('#dungeonStatus')).toContainText('翻滚');
  });

  test('击败前两间房的敌人后可推进房间，并在宝库选择成长奖励', async ({ page }) => {
    await page.goto('/');
    await page.locator('#openDungeonMode').click();
    await page.locator('#startDungeon').click();

    const moveIntoEnemyRange = async () => {
      const canvas = page.locator('#dungeonCanvas');
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const playerX = Number(await canvas.getAttribute('data-player-x'));
        const enemyX = Number(await canvas.getAttribute('data-enemy-x'));
        if (Math.abs(enemyX - playerX) <= 78) return;
        await page.keyboard.down('d');
        await page.waitForTimeout(80);
        await page.keyboard.up('d');
      }
      throw new Error('未能移动到敌人攻击范围');
    };
    const attackUntilDoor = async hits => {
      for (let i = 0; i < hits; i += 1) {
        await page.locator('#dungeonAttack').click();
        if (i < hits - 1) await page.waitForTimeout(380);
      }
      await expect(page.locator('#dungeonDoor')).toBeVisible();
    };

    await moveIntoEnemyRange();
    await attackUntilDoor(2);
    await page.locator('#dungeonDoor').click();
    await expect(page.locator('#dungeonWave')).toHaveText('骨骸回廊');

    await moveIntoEnemyRange();
    await attackUntilDoor(3);
    await page.locator('#dungeonDoor').click();
    await expect(page.locator('#dungeonWave')).toHaveText('失落宝库');
    await expect(page.locator('#dungeonTreasure')).toBeVisible();
    await page.keyboard.press('e');
    await expect(page.locator('#dungeonWave')).toHaveText('失落宝库');
    await expect(page.locator('#dungeonDoor')).toBeHidden();
    await expect(page.locator('#dungeonStatus')).toContainText('先选择一项宝箱奖励');
    await page.locator('#dungeonTreasureWeapon').click();
    await expect(page.locator('#dungeonDoor')).toBeVisible();
    await expect(page.locator('#dungeonGold')).toHaveText('10');
    await page.locator('#dungeonDoor').click();
    await expect(page.locator('#dungeonWave')).toHaveText('守卫大厅');
    await expect(page.locator('#dungeonTreasure')).toBeHidden();

    await moveIntoEnemyRange();
    for (let hit = 0; hit < 5; hit += 1) {
      await page.locator('#dungeonAttack').click();
      if (hit < 4) await page.waitForTimeout(380);
    }
    await expect(page.locator('#dungeonResult')).toBeVisible();
    await expect(page.locator('#dungeonResultTitle')).toHaveText('地牢守卫已击败');
    await expect(page.locator('#dungeonKills')).toHaveText('3 / 3');
  });

  test('退出动作地牢会返回主菜单且不影响卡牌远征入口', async ({ page }) => {
    await page.goto('/');
    await page.locator('#openDungeonMode').click();
    await page.locator('#dungeonExit').click();
    await expect(page.locator('#title')).toHaveClass(/active/);
    await expect(page.locator('#gameTop')).toBeHidden();
    await expect(page.locator('#newRun')).toBeVisible();
  });

  test('离开地牢后重新进入会恢复未完成挑战，其他页面保留正常空格输入', async ({ page }) => {
    await page.goto('/');
    await page.locator('#openDeveloper').click();
    const name = page.locator('#devCardName');
    await name.fill('Ember');
    await name.focus();
    await page.keyboard.press('Space');
    await expect(name).toHaveValue('Ember ');

    await page.locator('#developerBack').click();
    await page.locator('#openDungeonMode').click();
    await page.locator('#startDungeon').click();
    const beforeExit = await page.locator('#dungeonCanvas').getAttribute('data-player-x');
    await page.locator('#dungeonExit').click();
    await page.locator('#openDungeonMode').click();
    await expect(page.locator('#dungeonIntro')).toBeHidden();
    await expect(page.locator('#dungeonGamePanel')).toBeVisible();
    await expect(page.locator('#dungeonCanvas')).toHaveAttribute('data-player-x', beforeExit);
  });
});
