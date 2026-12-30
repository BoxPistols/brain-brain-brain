import { test, expect, type Page } from '@playwright/test';

const idea = (title: string, priority: string) => ({
  title,
  description: `${title}の説明`,
  priority,
  effort: 'Low',
  impact: 'High',
});

const RESULT = {
  understanding: '返信の手前で止まっています。',
  ideas: [idea('後でよい案', 'Low'), idea('先にやる案', 'High')],
  firstStep: { ideaIndex: 1, reason: '費用が要らないため', action: '10人に送って比べる' },
  suggestions: ['どの職種で返信が少ないか'],
};

/** AIの応答を差し替え、送った内容を返す */
const mockAI = async (page: Page, reply: () => string = () => JSON.stringify(RESULT)) => {
  const sent: string[] = [];
  await page.route('**/api/openai**', async (route) => {
    sent.push(route.request().postData() ?? '');
    await route.fulfill({
      json: {
        choices: [{ message: { role: 'assistant', content: reply() }, finish_reason: 'stop' }],
      },
    });
  });
  return sent;
};

const ask = async (page: Page) => {
  await page.getByText('スカウトの返信を増やしたい').click();
  await page.getByLabel('今の状況').fill('週に30通送って返信は1通');
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeVisible();
};

test('見本は1回の操作で開き、AIを呼ばない', async ({ page }) => {
  const sent = await mockAI(page);
  await page.goto('/?industry=hr');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: '結果の見本を見る' }).click();
  await expect(page.getByText('架空の例です。')).toBeVisible();
  await page.getByRole('button', { name: 'スカウト文の案' }).first().click();
  await expect(page.getByRole('button', { name: 'この文をコピー' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'やる', exact: true })).toHaveCount(0);
  expect(sent).toHaveLength(0);

  await page.getByRole('button', { name: '自分の状況で試す' }).click();
  await expect(page.getByLabel('今の状況')).toHaveValue('');
});

test('課題と状況が無いと送信しない', async ({ page }) => {
  const sent = await mockAI(page);
  await page.goto('/');
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByText('課題を1つ選んでください')).toBeVisible();
  await expect(page.getByText('今の状況を一言書いてください')).toBeVisible();
  expect(sent).toHaveLength(0);
});

test('結果に進み具合を付け、再読込後に続きから見直せる', async ({ page }) => {
  let reply = JSON.stringify(RESULT);
  const sent = await mockAI(page, () => reply);
  await page.goto('/?industry=hr');
  await ask(page);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('週に30通送って返信は1通');

  // 優先度の高い案が先頭に来る
  const card = page.locator('#idea-0-1');
  await expect(page.locator('[data-tour="result-cards"] > div').first()).toHaveAttribute(
    'id',
    'idea-0-1',
  );

  reply = '［候補者名］様\nご連絡しました。';
  await card.getByRole('button', { name: 'スカウト文の案を作る' }).click();
  await expect(card.getByText('ご連絡しました。')).toBeVisible();

  await card.getByRole('button', { name: '実行中' }).click();
  await card.getByLabel('結果のメモ').fill('10人に送り返信2件');
  // メモの入力中に Cmd/Ctrl+Enter を押しても、新しい生成は始まらない
  await card.getByLabel('結果のメモ').press('ControlOrMeta+Enter');
  await page.waitForTimeout(700);
  expect(sent).toHaveLength(2);

  await page.reload();
  await expect(page.getByRole('heading', { name: /前回の続き/ })).toBeVisible();
  await page.getByRole('button', { name: '結果をもとに見直す' }).click();
  await expect(page.getByLabel('見直したいこと')).toHaveValue(/10人に送り返信2件/);
  await expect(card.getByRole('button', { name: '実行中' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(card.getByRole('button', { name: 'スカウト文の案', exact: true })).toBeVisible();

  // 同じ相談は1件の履歴にまとまる
  await page.getByRole('button', { name: 'これまでの相談' }).click();
  await expect(page.getByRole('button', { name: '開く', exact: true })).toHaveCount(1);
});

test('AIの応答が失敗したら、結果の代わりに理由を出す', async ({ page }) => {
  await page.route('**/api/openai**', (route) =>
    route.fulfill({ status: 500, json: { error: { message: 'error' } } }),
  );
  await page.goto('/?industry=hr');
  await page.getByText('内定辞退を減らしたい').click();
  await page.getByLabel('今の状況').fill('他社に決まる');
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByText(/結果を出せませんでした/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByLabel('今の状況')).toHaveValue('他社に決まる');
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toHaveCount(0);
});

test('以前の設定と履歴を読み込める', async ({ page }) => {
  await page.addInitScript((results) => {
    localStorage.setItem('ai-brainstorm-mode', 'designer');
    localStorage.setItem(
      'ai-brainstorm-logs',
      JSON.stringify([
        {
          id: 'old-1',
          timestamp: '2026-03-01T00:00:00.000Z',
          projectName: '以前の相談',
          sessionType: 'growth',
          model: 'x',
          depth: 2,
          form: {
            projectName: '以前の相談',
            productService: '架空サービス',
            teamGoals: '目標',
            sessionType: 'growth',
            issues: [],
          },
          results,
        },
      ]),
    );
  }, RESULT);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'その他の用途' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'これまでの相談' }).click();
  await page.getByRole('button', { name: '開く', exact: true }).click();
  await expect(page.locator('#idea-0-1')).toBeVisible();
});

test('携帯幅で横にはみ出さず、結果まで自動で移動する', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAI(page);
  await page.goto('/?industry=hr');
  await ask(page);
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeInViewport();
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBe(0);
});

test('初めて開くと営業で始まり、業種を選ぶと課題と専門知識が変わる', async ({ page }) => {
  const sent = await mockAI(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: '営業' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByText('提案から受注につなげたい').click();
  await page.getByLabel('今の状況').fill('価格を伝えた後に止まる');
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeVisible();
  expect(sent[0]).toContain('自社の営業担当者');
  expect(sent[0]).not.toContain('人材紹介');

  // 業種を変えると前の結果を閉じ、書いた状況は残す
  await page.getByText('人材紹介', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toHaveCount(0);
  await expect(page.getByLabel('今の状況')).toHaveValue('価格を伝えた後に止まる');
  await page.getByText('内定辞退を減らしたい').click();
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeVisible();
  expect(sent[1]).toContain('人材紹介会社のエージェント');

  // 選んだ業種は次回も使う
  await page.reload();
  await expect(page.getByRole('radio', { name: '人材紹介' })).toBeChecked();
  await expect(page.getByText('スカウトの返信を増やしたい')).toBeVisible();
});

test('その他の業種では、書いた業種名を渡す', async ({ page }) => {
  const sent = await mockAI(page);
  await page.goto('/?entry=marketer');
  expect(new URL(page.url()).search).toBe('');
  await page.getByText('その他', { exact: true }).click();
  await page.getByLabel('業種の名前').fill('建設');
  await page.getByText('申し込みページの反応を上げたい').click();
  await page.getByLabel('今の状況').fill('途中で離れる');
  await page.getByRole('button', { name: '今週やることを出す' }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeVisible();
  expect(sent[0]).toContain('建設業界のマーケティング担当者');
});

test('以前の「紹介エージェント」の設定は、営業と人材紹介で開く', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ai-brainstorm-mode', 'agent'));
  await page.goto('/');
  await expect(page.getByRole('button', { name: '営業' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('radio', { name: '人材紹介' })).toBeChecked();
});

test('デザインを選んでPowerPointで保存でき、次も同じデザインから始まる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '結果の見本を見る' }).click();
  await page.getByRole('button', { name: 'PowerPointで保存' }).click();
  const dialog = page.getByRole('dialog', { name: 'PowerPointのデザイン' });
  await expect(dialog.getByRole('radio')).toHaveCount(4);
  await expect(dialog.getByRole('radio', { name: /会議/ })).toBeChecked();
  await dialog.getByText('提案書', { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'このデザインで保存' }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.pptx$/);
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'PowerPointで保存' }).click();
  await expect(dialog.getByRole('radio', { name: /提案書/ })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('携帯では、サポートのボタンが入力と結果に重ならず、開いた画面が幅に収まる', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const support = page.getByRole('button', { name: 'サポート', exact: true });
  const footer = page.getByRole('contentinfo');
  const isBelowFooter = async () => {
    const [button, end] = [await support.boundingBox(), await footer.boundingBox()];
    return button!.y >= end!.y + end!.height;
  };
  expect(await isBelowFooter()).toBe(true);
  await page.getByRole('button', { name: '結果の見本を見る' }).click();
  await expect(page.getByRole('heading', { name: 'まず今週やること' })).toBeVisible();
  expect(await isBelowFooter()).toBe(true);

  await support.click();
  const box = await page.getByTestId('support-panel').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'サポートを閉じる' }).click();
  await expect(support).toBeVisible();
});
