import { test, expect } from '@playwright/test';

// 初回訪問のイントロモーダルを抑制
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ai-brainstorm-welcomed', '1');
    localStorage.setItem('ai-brainstorm-visited', 'true');
  });
  await page.goto('/');
});

test.describe('スモークテスト', () => {
  test('アプリが正常に読み込まれる', async ({ page }) => {
    await expect(page).toHaveTitle(/BrainBrainBrain/);
    await expect(page.locator('h1')).toContainText('BrainBrainBrain');
  });

  test('ロゴが表示される', async ({ page }) => {
    const logo = page.locator('[title="BrainBrainBrain"]');
    await expect(logo).toBeVisible();
  });

  test('その他の用途: フォームの主要要素が表示される', async ({ page }) => {
    await page.getByRole('button', { name: 'その他の用途' }).click();
    // セッションタイプ（PurposeCards 内のボタン）
    await expect(page.getByText('成約・売上を伸ばす')).toBeVisible();
    // サービス名入力
    await expect(page.getByPlaceholder('プロダクト / サービスカテゴリ名')).toBeVisible();
    // 目標入力
    await expect(page.getByText('チーム目標')).toBeVisible();
    // 生成ボタン
    await expect(page.getByRole('button', { name: /戦略アイデア生成/ })).toBeVisible();
  });

  test('その他の用途: 見本を選ぶと入力欄に入る', async ({ page }) => {
    await page.getByRole('button', { name: 'その他の用途' }).click();
    const seedBtn = page.getByRole('button', { name: '見本を選ぶ' });
    await seedBtn.hover();
    // ドロップダウンが表示される
    const dropdown = page.getByTestId('seed-dropdown');
    await expect(dropdown).toBeVisible({ timeout: 3000 });
    // 最初のシナリオをクリック
    await dropdown.locator('button').first().click();
    // フォームにデータが入る
    const serviceInput = page.getByPlaceholder('プロダクト / サービスカテゴリ名');
    await expect(serviceInput).not.toHaveValue('');
  });
});
