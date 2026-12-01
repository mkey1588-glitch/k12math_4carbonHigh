import { expect, test } from '@playwright/test';

test.describe('PRISMIA Production Browser Acceptance & Regression Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.sessionStorage.getItem('__test_keep_storage')) {
        window.localStorage.clear();
        window.sessionStorage.setItem('__test_keep_storage', '1');
      }
    });
  });

  test('AC1 & AC3: labs grant participation only, low/high fraction diagnostics hold, initial unaided award grants +1 star/+60 shards, and replay adds +0', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('120');

    // Exploratory 2D & 3D labs grant participation only (0 stars)
    await page
      .getByRole('button', { name: 'Open Subitizing & Number Bonds' })
      .click();
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByRole('tab', { name: /2\. Interactive 3D Model/i }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 2/2'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('150');
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Unit Fractions Trial 1 (g3f-ch-1): verify exact low (4/12) and high (10/12) diagnostics
    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();

    const banner = page.getByTestId('challenge-outcome-banner');
    await expect(page.getByLabel('Twelfths of Starlight Dew')).toHaveValue('4');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText('too low');
    await expect(banner).toContainText('4/12 is below 2/3');

    await page.getByLabel('Twelfths of Starlight Dew').fill('10');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText('too high');
    await expect(banner).toContainText('10/12 exceeds 2/3');

    // First eligible unaided correct result (8/12) awards +1 star & +60 shards
    await page.getByLabel('Twelfths of Starlight Dew').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Independent Mastery Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('210');

    // Replay adds 0 stars and 0 shards
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Recorded Earlier — Mastery & one-time reward were already recorded (+0 Stars, +0 Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('210');
  });

  test('AC1 & AC2 (Trial 2 Bank-Boundary Regression): failing all 3 original Trial 2 variants, advancing & reloading keeps 6/15 as non-Fresh practice (0 stars), while unseen 4th item earns +1 star & +40 shards once', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Open Trial 2: Harmonic Measure Calibration -> Builder hint -> submit 12/16
    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await expect(page.getByTestId('challenge-hint-panel')).toContainText(
      '3 × 4 = 12 sixteenths'
    );
    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();

    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Assisted Practice Recorded (+20 Practice Shards · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // 2. Deliberately answer all 3 original Trial 2 variants incorrectly (checking low & high diagnostics)
    await page.getByTestId('launch-fresh-transfer-btn').click();
    await expect(page.getByLabel('Fifteenths of the Window')).toHaveValue('3');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // 3/15 wrong (low)
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      '3/15 is below 2/5'
    );

    await page.getByTestId('next-fresh-transfer-btn').click();
    await expect(page.getByLabel('Fourteenths of the Rack')).toHaveValue('5');
    await page.getByLabel('Fourteenths of the Rack').fill('13');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // 13/14 wrong (high)
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      '13/14 exceeds 5/7'
    );

    await page.getByTestId('next-fresh-transfer-btn').click();
    await expect(page.getByLabel('Eighteenths of the Tray')).toHaveValue('5');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // 5/18 wrong

    // 3. Advance past the 3rd original variant (to 4th unseen variant) AND reload
    await page.getByTestId('next-fresh-transfer-btn').click();
    await expect(page.getByLabel('Twenty-Fourths of the Loom')).toHaveValue('9');
    await page.reload();

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    // 4. Revisit the original 1st variant (Stained-Glass Rose Window) and submit 6/15
    const tx1Chip = page.getByTestId('select-transfer-item-g3f-ch-3-tx1');
    await expect(tx1Chip).toContainText(
      'Practice 1: Stained-Glass Rose Window (Attempted · Practice)'
    );
    await expect(tx1Chip).not.toContainText(/Fresh/i);
    await tx1Chip.click();

    // UI must NEVER describe a previously attempted variant as fresh
    await expect(page.getByTestId('challenge-mode-eyebrow')).toContainText(
      'Practice Calibration Review (Attempted Item · Practice Only) · Stained-Glass Rose Window'
    );
    await expect(page.getByTestId('challenge-mode-eyebrow')).not.toContainText(
      /Fresh/i
    );
    await expect(page.getByTestId('transfer-mode-notice')).toContainText(
      'Practice Mode — Previously attempted item (first submission: 3 / 15)'
    );
    await expect(page.getByTestId('transfer-mode-notice')).not.toContainText(
      /Fresh/i
    );

    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Practice Calibration Recorded (Practice Shards Preserved · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // 5. Switch to the unseen 4th calibration (Tapestry Loom Warp Frame: 5/8 = 15/24)
    await page.getByTestId('select-transfer-item-g3f-ch-3-tx4').click();
    await expect(page.getByTestId('challenge-mode-eyebrow')).toContainText(
      'Fresh Equivalent-Fraction Calibration (1 of 4 Unseen) · Tapestry Loom Warp Frame'
    );
    await page.getByLabel('Twenty-Fourths of the Loom').fill('15');

    // Simultaneous double-dispatch on Lock & Calibrate! awards the +1 star and +40 shards strictly ONCE
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).evaluate((btn) => {
      (btn as HTMLButtonElement).click();
      (btn as HTMLButtonElement).click();
    });

    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // Reload and replay add zero duplicate reward
    await page.reload();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');
  });

  test('AC2 (Both Pools & Unseen Control): Pool 1 unseen replacement (g3f-ch-1-tx4) and Trial 2 unseen first-item control each award independent mastery once', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();

    // Pool 1 (Trial 1: g3f-ch-1): open hint, miss original 3 items, solve 4th replacement (4/5 = 16/20)
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByTestId('launch-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx1 wrong (5/15)
    await page.getByTestId('next-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx2 wrong (8/18)
    await page.getByTestId('next-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx3 wrong (6/21)
    await page.getByTestId('next-fresh-transfer-btn').click();

    // Now on g3f-ch-1-tx4 (Submersible Ballast Manifold: 4/5 = 16/20)
    await expect(page.getByLabel('Twentieths of the Manifold')).toHaveValue('7');
    await page.getByLabel('Twentieths of the Manifold').fill('16');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // Unseen Control on Trial 2 (g3f-ch-3): solve very 1st transfer item (6/15) unaided on 1st attempt
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByTestId('launch-fresh-transfer-btn').click();
    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('2/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('240');
  });

  test('AC3 (390x844 Keyboard-Only End-of-Bank & Focus Return): reach 4th-item end-of-bank outcome, revisit practice, and restore focus using only the keyboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    // Helper to Tab forward (bounded) until target locator has DOM focus
    const tabUntilFocused = async (
      target: ReturnType<typeof page.locator>,
      maxTabs = 30
    ) => {
      for (let i = 0; i < maxTabs; i++) {
        const focused = await target.evaluate(
          (el) => document.activeElement === el
        );
        if (focused) return;
        await page.keyboard.press('Tab');
      }
      await expect(target).toBeFocused();
    };

    // Verify all named header controls fit within 390px
    for (const name of [
      '3D Celestial Atlas',
      'Dependency Matrix',
      'Bridge Quests',
      'Mode: Open Odyssey (switch to Campaign Strict Tree)',
      'Play ambient harmonic drone',
      'Mute sound effects',
    ]) {
      const btn = page.getByRole('button', { name });
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }

    // 1. Open Unit Fractions chamber purely with keyboard
    const openFractionsBtn = page.getByRole('button', {
      name: 'Open Unit Fractions & Equivalence',
    });
    await openFractionsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog', { name: 'Unit Fractions & Equivalence' })
    ).toBeVisible();

    // 2. Navigate to Challenge Arena -> Trial 2 -> Hint -> Launch Calibration Bank via keyboard
    await tabUntilFocused(
      page.getByRole('tab', { name: /4\. Challenge Arena/i })
    );
    await page.keyboard.press('Enter');

    await tabUntilFocused(
      page.getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
    );
    await page.keyboard.press('Enter');

    await tabUntilFocused(page.getByRole('button', { name: /Need a Hint\?/i }));
    await page.keyboard.press('Enter');

    await tabUntilFocused(page.getByTestId('launch-fresh-transfer-btn'));
    await page.keyboard.press('Enter');

    // Focus automatically moves to the primary slider on each calibration item
    await expect(page.getByLabel('Fifteenths of the Window')).toBeFocused();

    // Step through items 1..3 wrong via keyboard
    for (let step = 0; step < 3; step++) {
      await tabUntilFocused(
        page.getByRole('button', { name: 'Lock & Calibrate!' })
      );
      await page.keyboard.press('Enter');
      await tabUntilFocused(page.getByTestId('next-fresh-transfer-btn'));
      await page.keyboard.press('Enter');
    }

    // Now on 4th (final) item: Tapestry Loom Warp Frame -> submit wrong via keyboard to hit end-of-bank
    await expect(page.getByLabel('Twenty-Fourths of the Loom')).toBeFocused();
    await tabUntilFocused(
      page.getByRole('button', { name: 'Lock & Calibrate!' })
    );
    await page.keyboard.press('Enter');

    const exhaustedPanel = page.getByTestId('transfer-bank-exhausted');
    await expect(exhaustedPanel).toBeVisible();
    await expect(exhaustedPanel).toContainText(
      'End of Calibration Bank — All 4 Items Attempted'
    );
    await expect(exhaustedPanel).not.toContainText(/Fresh/i);

    const panelBox = await exhaustedPanel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.x).toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(390);

    // 3. Revisit Practice 1 (Stained-Glass Rose Window) using only Tab + Enter + ArrowRight
    const practice1Btn = page.getByTestId('select-transfer-item-g3f-ch-3-tx1');
    await tabUntilFocused(practice1Btn);
    await page.keyboard.press('Enter');

    const windowSlider = page.getByLabel('Fifteenths of the Window');
    await expect(windowSlider).toBeFocused();
    await expect(windowSlider).toHaveValue('3');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(windowSlider).toHaveValue('6');

    await tabUntilFocused(
      page.getByRole('button', { name: 'Lock & Calibrate!' })
    );
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Practice Calibration Recorded (+20 Practice Shards · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Every calibration in this bank was already attempted, so solving this item remains practice only and awards 0 independent stars.'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');

    // Pressing Enter again on the same practiced item adds +0 Stars, +0 Shards
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Recorded Earlier — Practice calibration was already recorded (+0 Stars, +0 Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');

    // 4. Escape closes Concept Chamber and returns focus to originating button
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(openFractionsBtn).toBeFocused();

    // 5. Also verify Escape restores focus from Prerequisite Gate dialog at 390x844
    await page
      .getByRole('button', {
        name: 'Mode: Open Odyssey (switch to Campaign Strict Tree)',
      })
      .focus();
    await page.keyboard.press('Enter');

    const lockedFractionsBtn = page.getByRole('button', {
      name: 'View prerequisites for Unit Fractions & Equivalence',
    });
    await lockedFractionsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toContainText(
      'Unit Fractions & Equivalence is Locked'
    );
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(lockedFractionsBtn).toBeFocused();
  });

  test('AC2, AC3 & AC4: legacy v2/v3 saves retain stars & distinguish unknown item history, 3 Calculus paths enforce both prereqs, and 3x² reports 7.9988 at N=40 & exact 8', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Seed a legacy wrapped v3 save (with g3f-ch-1 legacy mastered, g3f-ch-3 assisted wrapped at 0, and both Calculus prereqs solved)
    await page.evaluate(() => {
      window.localStorage.setItem(
        'prismia_k12_odyssey_v1',
        JSON.stringify({
          schemaVersion: 3,
          completedChallenges: ['g3f-ch-1', 'g10s-ch-1', 'g12d-ch-1'],
          challengeRecords: {
            'g3f-ch-1': {
              evidence: 'legacy-unverified-hint',
              hintUsed: false,
              hintHistoryAvailable: false,
              firstSubmittedAnswer: null,
              assistedCompleted: false,
              shardsClaimed: 60,
              transferVariantIndex: 0,
              transferAttemptsOnCurrent: 0,
            },
            'g3f-ch-3': {
              evidence: 'assisted',
              hintUsed: true,
              hintHistoryAvailable: true,
              firstSubmittedAnswer: '12 / 16',
              assistedCompleted: true,
              shardsClaimed: 20,
              transferVariantIndex: 0,
              transferAttemptsOnCurrent: 0,
            },
            'g10s-ch-1': {
              evidence: 'independent',
              hintUsed: false,
              hintHistoryAvailable: true,
              firstSubmittedAnswer: '120 cm³',
              assistedCompleted: false,
              shardsClaimed: 60,
              transferVariantIndex: 0,
              transferAttemptsOnCurrent: 0,
            },
            'g12d-ch-1': {
              evidence: 'independent',
              hintUsed: false,
              hintHistoryAvailable: true,
              firstSubmittedAnswer: '6',
              assistedCompleted: false,
              shardsClaimed: 60,
              transferVariantIndex: 0,
              transferAttemptsOnCurrent: 0,
            },
          },
          exploredLabs: ['k-counting-subitizing:2d'],
          completedBridgeQuests: [],
          insightShards: 350,
          streak: 3,
          bestStreak: 3,
          sandboxUnlockAll: true,
          cognitiveSetting: 'auto',
        })
      );
    });
    await page.reload();

    // Preserves earned stars (3/72) and shards (350)
    await expect(page.getByTestId('header-stars-counter')).toContainText('3/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('350');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Legacy Accomplishment (Hint history unavailable · Mastery preserved)'
    );

    // On Trial 2, original v3 items are distinguished as Legacy History Unavailable · Practice (0 stars on 6/15)
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();
    await expect(
      page.getByTestId('legacy-transfer-history-notice')
    ).toContainText('Prior Pool Item History: Unavailable (Legacy Save)');
    await expect(
      page.getByTestId('select-transfer-item-g3f-ch-3-tx1')
    ).toContainText('Legacy History Unavailable · Practice');

    await page.getByTestId('select-transfer-item-g3f-ch-3-tx1').click();
    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('3/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('350');
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // 2. Verify fresh Campaign profile enforces both Calculus prerequisites across Atlas, Matrix & Bridge Quests
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.getByRole('button', { name: /Mode: Open Odyssey/i }).click();

    // Path 1: Atlas / Directory
    await page.getByLabel('Search K–12 topics').fill('integrals');
    await page
      .getByRole('button', {
        name: 'View prerequisites for Integrals, FTC & Solids of Revolution',
      })
      .click();
    await expect(page.getByRole('dialog')).toContainText(
      '2 of 2 Prerequisites Unmet'
    );
    await page.getByRole('button', { name: 'Close Prerequisite Gate' }).click();

    // Path 2: Dependency Matrix
    await page.getByRole('button', { name: 'Dependency Matrix' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await expect(page.getByTestId('unmet-prerequisites-panel')).toContainText(
      '2 of 2 Prerequisites Unmet'
    );

    // Path 3: Bridge Quests -> switch to Open Odyssey -> verify 3x² Midpoint Riemann readout
    await page.getByRole('button', { name: 'Bridge Quests' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await expect(page.getByRole('dialog')).toContainText(
      'Integrals, FTC & Solids of Revolution is Locked'
    );
    await page
      .getByRole('button', { name: 'Switch to Open Odyssey', exact: true })
      .click();

    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByLabel('Rectangle Count (N)').fill('40');
    await expect(page.getByTestId('riemann-readout')).toContainText(
      'f(x) = 3x² on [0, 2]'
    );
    await expect(page.getByTestId('riemann-approx-value')).toHaveText('7.9988');
    await expect(page.getByTestId('riemann-exact-value')).toContainText('8');

    await page.getByLabel('Timeline Scrubber').focus();
    await page.keyboard.press('End');
    await expect(page.getByTestId('riemann-count-value')).toHaveText('60 / 60');
  });
});
