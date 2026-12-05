import { expect, test } from '@playwright/test';

test.describe('PRISMIA Production Browser Acceptance & Regression Suite (v4)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.sessionStorage.getItem('__test_keep_storage')) {
        window.localStorage.clear();
        window.sessionStorage.setItem('__test_keep_storage', '1');
      }
    });
  });

  test('Baseline Check: Trial 2 Builder hint -> 12/16, failing 3 original alternates keeps revisited 6/15 as non-Fresh practice, and unseen 4th calibration awards +1 star & +40 shards', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // Fail the 3 original slider alternates
    await page.getByTestId('launch-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx1 wrong (3/15)
    await page.getByTestId('next-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx2 wrong (5/14)
    await page.getByTestId('next-fresh-transfer-btn').click();
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click(); // tx3 wrong (5/18)

    // Advance to 4th calibration, reload, and revisit Stained-Glass Rose Window (6/15)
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

    await page.getByTestId('select-transfer-item-g3f-ch-3-tx1').click();
    await expect(page.getByTestId('challenge-mode-eyebrow')).not.toContainText(
      /Fresh/i
    );
    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Practice Calibration Recorded (Practice Shards Preserved · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // Unseen 4th calibration (Tapestry Loom Warp Frame: 5/8 = 15/24) still awards +1 star & +40 shards
    await page.getByTestId('select-transfer-item-g3f-ch-3-tx4').click();
    await page.getByLabel('Twenty-Fourths of the Loom').fill('15');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +40 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');
  });

  test('AC1: 12-interval number line identifies 3/4 as 9/12, distinguishes wrong requested unit (12/16 & 3/4), reports low/high direction, and syncs keyboard & visible position', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    // Perform calibration activity first (wrong 6/16 check), then launch Number-Line Transfer
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      '6/16 is below 3/4'
    );

    await page.getByTestId('launch-numberline-transfer-btn').click();
    const posSlider = page.getByLabel('Number-Line Position');
    const marker = page.getByTestId('numberline-active-marker');
    const readout = page.getByTestId('numberline-selected-readout');

    // Default 12 equal intervals, initial position 5/12 synchronized across keyboard & visible controls
    await expect(page.getByLabel('Requested unit intervals')).toHaveValue('12');
    await expect(posSlider).toHaveValue('5');
    await expect(marker).toHaveAttribute('data-position', '5/12');
    await expect(readout).toHaveText('5/12');

    // Pointer click on tick 3 updates both visible marker and keyboard slider; ArrowRight advances both to 4/12
    await page.getByTestId('numberline-tick-3').click();
    await expect(posSlider).toHaveValue('3');
    await expect(marker).toHaveAttribute('data-position', '3/12');
    await posSlider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(posSlider).toHaveValue('4');
    await expect(marker).toHaveAttribute('data-position', '4/12');
    await expect(readout).toHaveText('4/12');

    // 1. Lower point (4/12) -> reports too low / move rightward
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    const banner = page.getByTestId('challenge-outcome-banner');
    await expect(banner).toContainText('Point 4/12 is too low');
    await expect(banner).toContainText('move rightward');

    // 2. Higher point (11/12) -> reports too high / move leftward
    await posSlider.fill('11');
    await expect(marker).toHaveAttribute('data-position', '11/12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText('Point 11/12 is too high');
    await expect(banner).toContainText('move leftward');

    // 3. Equivalent value in wrong requested unit (12/16 and 3/4) -> explicitly distinguished from 9/12
    await page.getByLabel('Requested unit intervals').selectOption('16');
    await posSlider.fill('12');
    await expect(marker).toHaveAttribute('data-position', '12/16');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Equivalent value at 3/4, wrong requested unit: 12/16 equals 3/4'
    );
    await expect(banner).toContainText('twelfths (12 equal intervals, / 12)');

    // 4. Correct value in requested unit (9/12) -> accepted
    await page.getByLabel('Requested unit intervals').selectOption('12');
    await expect(posSlider).toHaveValue('9'); // proportionally snapped 12/16 -> 9/12!
    await expect(marker).toHaveAttribute('data-position', '9/12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Partitioning [0, 1] into 12 equal intervals makes each 1/4 span 3/12, placing 3/4 at 9/12'
    );
  });

  test('AC2: new line items (9/12 & 6/9) award independent evidence on first unaided submission; reload, reopen, and post-award alternates add zero duplicate stars/shards', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    // Assisted calibration first (+20 shards, 0 stars)
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // Launch Number-Line Transfer -> first unaided 9/12 earns +1 star & +40 remaining shards (180 total)
    await page.getByTestId('launch-numberline-transfer-btn').click();
    await page.getByLabel('Number-Line Position').fill('9');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +40 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // Reload -> reopen same line item -> solve an alternate (6/15) -> adds 0 duplicate stars and 0 duplicate shards
    await page.reload();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    await page.getByTestId('practice-numberline-transfer-btn').click();
    await page.getByLabel('Number-Line Position').fill('9');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Recorded Earlier'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    await page.getByTestId('select-transfer-item-g3f-ch-3-tx1').click();
    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Recorded Earlier'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // Pool 1 Number-Line Transfer (g3f-ch-1-nl1: 2/3 = 6/9 on 9 equal intervals) also awards independent evidence
    await page
      .getByRole('tab', { name: /Trial 1: Equivalent Elixir Calibration/i })
      .click();
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByTestId('launch-numberline-transfer-btn').click();
    await expect(page.getByLabel('Requested unit intervals')).toHaveValue('9');
    await page.getByLabel('Number-Line Position').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('2/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('240');
  });

  test('Scope & AC2: opening the line item hint switches it to Practice Mode, keeps previous items reachable, and lets a genuinely unused item earn the star', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();

    // Launch Number-Line Transfer and open its item-level hint
    await page.getByTestId('launch-numberline-transfer-btn').click();
    await page.getByTestId('line-transfer-hint-btn').click();
    await expect(page.getByTestId('line-transfer-hint-panel')).toContainText(
      '3/4 = 9/12'
    );
    await expect(page.getByTestId('challenge-mode-eyebrow')).toContainText(
      'Practice Calibration Review (Hint Used · Practice Only)'
    );
    await expect(page.getByTestId('challenge-mode-eyebrow')).not.toContainText(
      /Fresh/i
    );

    // Solving 9/12 after using the line hint stays Practice (0 stars, 140 shards)
    await page.getByLabel('Number-Line Position').fill('9');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Practice Calibration Recorded (Practice Shards Preserved · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // Return to guided practice, confirm line item is listed in Practice, then pick genuinely unused Item 1 (6/15)
    await page.getByTestId('exit-transfer-mode-btn').click();
    await expect(
      page.getByTestId('select-transfer-item-g3f-ch-3-nl1')
    ).toContainText('Practice 5: Monochord 12-Interval Number Line (Practiced)');

    await page.getByTestId('select-transfer-item-g3f-ch-3-tx1').click();
    await page.getByLabel('Fifteenths of the Window').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +40 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');
  });

  test('AC3 (390x844 Keyboard-Only): complete number-line transfer by keyboard, verify focus on returning from line task, and verify Escape focus from Concept Chamber & Prerequisite Gate', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const tabUntilFocused = async (
      target: ReturnType<typeof page.locator>,
      maxTabs = 35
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

    // Header controls fit within 390px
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

    // 1. Enter Unit Fractions -> Challenge Arena -> Trial 2 -> Hint -> Number-Line Transfer by keyboard only
    const openFractionsBtn = page.getByRole('button', {
      name: 'Open Unit Fractions & Equivalence',
    });
    await openFractionsBtn.focus();
    await page.keyboard.press('Enter');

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

    await tabUntilFocused(page.getByTestId('launch-numberline-transfer-btn'));
    await page.keyboard.press('Enter');

    // Number-line widget fits within 390px and focuses Number-Line Position at 5/12
    const widget = page.getByTestId('numberline-transfer-widget');
    await expect(widget).toBeVisible();
    const wBox = await widget.boundingBox();
    expect(wBox).not.toBeNull();
    expect(wBox!.x).toBeGreaterThanOrEqual(0);
    expect(wBox!.x + wBox!.width).toBeLessThanOrEqual(390);

    const posSlider = page.getByLabel('Number-Line Position');
    await expect(posSlider).toBeFocused();
    await expect(posSlider).toHaveValue('5');

    // Step 4 ticks rightward (5 -> 9) by keyboard; visible marker matches 9/12
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowRight');
    }
    await expect(posSlider).toHaveValue('9');
    await expect(page.getByTestId('numberline-active-marker')).toHaveAttribute(
      'data-position',
      '9/12'
    );

    await tabUntilFocused(
      page.getByRole('button', { name: 'Lock & Calibrate!' })
    );
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');

    // 2. Return from the line task via keyboard -> focus lands on Practice Number-Line Transfer button!
    await tabUntilFocused(page.getByTestId('exit-transfer-mode-btn'));
    await page.keyboard.press('Enter');
    await expect(
      page.getByTestId('practice-numberline-transfer-btn')
    ).toBeFocused();

    // 3. Escape from Concept Chamber restores focus to Open Unit Fractions & Equivalence
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(openFractionsBtn).toBeFocused();

    // 4. Switch to Campaign Strict Tree -> Escape from Prerequisite Gate restores focus to originating button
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

  test('AC2 & AC3: labs grant participation only, migrated v3 history stays practice while line item works, 3 Calculus entry gates hold, and 3x² reports 7.9988 & exact 8', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Exploratory labs grant participation only
    await page
      .getByRole('button', { name: 'Open Subitizing & Number Bonds' })
      .click();
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByRole('tab', { name: /2\. Interactive 3D Model/i }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Seed migrated v3 save with unknown provenance on original 3 items
    await page.evaluate(() => {
      window.localStorage.setItem(
        'prismia_k12_odyssey_v1',
        JSON.stringify({
          schemaVersion: 3,
          completedChallenges: ['g3f-ch-1'],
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
          },
          exploredLabs: [],
          completedBridgeQuests: [],
          insightShards: 200,
          streak: 1,
          bestStreak: 1,
          sandboxUnlockAll: true,
          cognitiveSetting: 'auto',
        })
      );
    });
    await page.reload();

    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();
    await expect(
      page.getByTestId('select-transfer-item-g3f-ch-3-tx1')
    ).toContainText('Legacy History Unavailable · Practice');
    await expect(
      page.getByTestId('select-transfer-item-g3f-ch-3-nl1')
    ).toContainText('Unseen Eligible');
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Fresh Campaign profile -> enforce both Calculus prerequisites across all 3 entry paths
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

    // Path 3: Bridge Quests -> switch to Open Odyssey -> check 3x² Midpoint Riemann readout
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
    await expect(page.getByTestId('riemann-approx-value')).toHaveText('7.9988');
    await expect(page.getByTestId('riemann-exact-value')).toContainText('8');
  });

  test('v4 AC1–AC3 (390x844 Keyboard & Touch): preserves exact 5/12 & 4/9 across partition switches, disables unaligned assessment without spending attempts, verifies 9/12->3/4->6/8->12/16->9/12, focus ring & zero overflow', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto('/');

    const assertNoHorizontalOverflow = async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
    };

    // Open Unit Fractions & Equivalence -> Challenge Arena -> Trial 2 -> Hint -> Try Number-Line Transfer
    await page
      .getByRole('button', { name: 'Open Unit Fractions & Equivalence' })
      .tap();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).tap();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .tap();
    await page.getByRole('button', { name: /Need a Hint\?/i }).tap();
    await page.getByTestId('launch-numberline-transfer-btn').tap();

    const posSlider = page.getByLabel('Number-Line Position');
    const marker = page.getByTestId('numberline-active-marker');
    const readout = page.getByTestId('numberline-selected-readout');
    const alignmentStatus = page.getByTestId('numberline-alignment-status');
    const submitBtn = page.getByTestId('numberline-submit-btn');

    // Verify visible focus indicator on Number-Line Position when keyboard focused
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(posSlider).toBeFocused();
    const outlineStyle = await posSlider.evaluate(
      (el) => window.getComputedStyle(el).outlineStyle
    );
    expect(outlineStyle).toBe('solid');

    // Initial 5/12 on 12 equal intervals
    await expect(posSlider).toHaveValue('5');
    await expect(marker).toHaveAttribute('data-position', '5/12');
    await expect(marker).toHaveText('5/12');
    await expect(readout).toHaveText('5/12');
    await expect(submitBtn).toBeEnabled();
    await assertNoHorizontalOverflow();

    // 1. Switch to fourths by touch (.tap()) -> stays at exact 5/12, strictly between 1/4 and 2/4!
    await page.getByTestId('partition-option-4').tap();
    await expect(marker).toHaveAttribute('data-position', '5/12');
    await expect(marker).toHaveAttribute('data-aligned', 'false');
    await expect(marker).toHaveText('5/12');
    await expect(readout).toHaveText('5/12');
    await expect(posSlider).toHaveAttribute(
      'aria-valuetext',
      '5/12 (between 1/4 and 2/4)'
    );
    await expect(alignmentStatus).toContainText(
      '5/12 stays at its exact position strictly between 1/4 and 2/4'
    );
    await expect(page.getByTestId('numberline-unaligned-notice')).toContainText(
      'Unaligned Preview Unavailable for Assessment'
    );
    await expect(submitBtn).toBeDisabled();
    await assertNoHorizontalOverflow();

    // Previewing / changing partitions does NOT spend an attempt, mark a hint, or award evidence
    await expect(page.getByTestId('challenge-mode-eyebrow')).toContainText(
      'Fresh Number-Line Transfer (5 of 5 Unseen)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('120');

    // Returning to twelfths restores exact 5/12 tick
    await page.getByTestId('partition-option-12').tap();
    await expect(posSlider).toHaveValue('5');
    await expect(marker).toHaveAttribute('data-position', '5/12');
    await expect(marker).toHaveAttribute('data-aligned', 'true');
    await expect(readout).toHaveText('5/12');
    await expect(submitBtn).toBeEnabled();

    // Deliberately choosing 2/4 on fourths (via touch on tick 2) then switching to twelfths gives 6/12
    await page.getByTestId('partition-option-4').tap();
    await expect(marker).toHaveAttribute('data-position', '5/12');
    await page.getByTestId('numberline-tick-2').tap();
    await expect(marker).toHaveAttribute('data-position', '2/4');
    await expect(readout).toHaveText('2/4');
    await expect(submitBtn).toBeEnabled();

    await page.getByTestId('partition-option-12').tap();
    await expect(posSlider).toHaveValue('6');
    await expect(marker).toHaveAttribute('data-position', '6/12');
    await expect(readout).toHaveText('6/12');

    // 2. Aligned sequence 9/12 -> 3/4 -> 6/8 -> 12/16 -> 9/12 (and first unaided 9/12 awards once!)
    await posSlider.focus();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('ArrowRight'); // 6 -> 9
    }
    await expect(marker).toHaveAttribute('data-position', '9/12');
    await expect(readout).toHaveText('9/12');

    await page.getByLabel('Requested unit intervals').selectOption('4');
    await expect(marker).toHaveAttribute('data-position', '3/4');
    await expect(readout).toHaveText('3/4');

    await page.getByLabel('Requested unit intervals').selectOption('8');
    await expect(marker).toHaveAttribute('data-position', '6/8');
    await expect(readout).toHaveText('6/8');

    await page.getByLabel('Requested unit intervals').selectOption('16');
    await expect(marker).toHaveAttribute('data-position', '12/16');
    await expect(readout).toHaveText('12/16');

    await page.getByLabel('Requested unit intervals').selectOption('12');
    await expect(marker).toHaveAttribute('data-position', '9/12');
    await expect(readout).toHaveText('9/12');

    // Still 0 attempts spent during all partition previews -> first unaided 9/12 submission awards +1 Assessed Star!
    await submitBtn.tap();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // 3. Check 4/9 on ninths line (Trial 1) -> switch to sixths (between 2/6 and 3/6) -> back to ninths (4/9) -> 6/9 awards once
    await page
      .getByRole('tab', { name: /Trial 1: Equivalent Elixir Calibration/i })
      .tap();
    await page.getByRole('button', { name: /Need a Hint\?/i }).tap();
    await page.getByTestId('launch-numberline-transfer-btn').tap();

    await expect(posSlider).toHaveValue('3');
    await posSlider.focus();
    await page.keyboard.press('ArrowRight'); // 3/9 -> 4/9
    await expect(marker).toHaveAttribute('data-position', '4/9');
    await expect(readout).toHaveText('4/9');

    // Switch to sixths via keyboard on partition button -> stays 4/9 between 2/6 and 3/6
    const sixthsBtn = page.getByTestId('partition-option-6');
    await sixthsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(marker).toHaveAttribute('data-position', '4/9');
    await expect(marker).toHaveAttribute('data-aligned', 'false');
    await expect(readout).toHaveText('4/9');
    await expect(alignmentStatus).toContainText(
      '4/9 stays at its exact position strictly between 2/6 and 3/6'
    );
    await expect(submitBtn).toBeDisabled();
    await assertNoHorizontalOverflow();

    // Switch back to ninths via keyboard -> restores exact 4/9 tick
    const ninthsBtn = page.getByTestId('partition-option-9');
    await ninthsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(posSlider).toHaveValue('4');
    await expect(marker).toHaveAttribute('data-position', '4/9');
    await expect(marker).toHaveAttribute('data-aligned', 'true');
    await expect(submitBtn).toBeEnabled();

    // Advance 4/9 -> 6/9 and submit -> earns second Assessed Star!
    await posSlider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(marker).toHaveAttribute('data-position', '6/9');
    await submitBtn.tap();
    await expect(page.getByTestId('header-stars-counter')).toContainText('2/72');

    await context.close();
  });
});
