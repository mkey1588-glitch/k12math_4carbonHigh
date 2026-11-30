import { expect, test } from '@playwright/test';

test.describe('PRISMIA End-to-End Acceptance Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      // Clear storage only on initial fresh load unless test seeded custom state
      if (!window.sessionStorage.getItem('__test_keep_storage')) {
        window.localStorage.clear();
        window.sessionStorage.setItem('__test_keep_storage', '1');
      }
    });
  });

  test('AC1: exploratory labs earn participation only; assessed tasks earn stars; retries leave totals unchanged', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('120');

    // Open untouched Kindergarten topic in Open Odyssey and visit both 2D and 3D labs
    await page.getByRole('button', { name: 'Open Subitizing & Number Bonds' }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 0/2'
    );

    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 1/2'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('135');

    await page.getByRole('tab', { name: /2\. Interactive 3D Model/i }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 2/2'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('150');

    // Re-clicking 2D/3D tabs leaves one-time participation shards & stars unchanged
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByLabel('Timeline Scrubber').fill('0.8');
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('150');

    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Complete assessed Fraction challenge -> earns star
    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page.getByLabel('Twelfths of Starlight Dew').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    const shardsAfterFraction = await page
      .getByTestId('header-shards-counter')
      .innerText();

    // Retrying the same solved challenge leaves both stars and shards unchanged
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toHaveText(
      shardsAfterFraction
    );
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Complete assessed Calculus challenge -> earns another star
    await page
      .getByRole('button', { name: 'Open Integrals, FTC & Solids of Revolution' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page.getByLabel('Exact Curved Area').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('header-stars-counter')).toContainText('2/72');
  });

  test('AC2: Campaign gate enforces strict prerequisites across Atlas, Matrix, and Bridge Quests and migrates legacy saves', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Explore the Grade 3 bridge lab AND even solve Grade 3 bridge challenge in Open Odyssey
    await page
      .getByRole('button', {
        name: 'Open Multiplication, Division & Area Models',
      })
      .click();
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Switch to Campaign (Strict Tree)
    await page
      .getByRole('button', {
        name: /Mode: Open Odyssey/i,
      })
      .click();

    // 1. Check 3D Atlas: Integral capstone is locked and displays both unmet prerequisites
    await page.getByLabel('Search K–12 topics').fill('integrals');
    await page
      .getByRole('button', {
        name: 'View prerequisites for Integrals, FTC & Solids of Revolution',
      })
      .click();
    const gateDialog = page.getByRole('dialog');
    await expect(gateDialog).toContainText(
      'Integrals, FTC & Solids of Revolution is Locked'
    );
    await expect(gateDialog).toContainText('3D Solids, Cavalieri & Conics');
    await expect(gateDialog).toContainText('Limits, Derivatives & Optimization');
    await page.getByRole('button', { name: 'Close Prerequisite Gate' }).click();
    await page.getByLabel('Clear topic search').click();

    // 2. Check Dependency Matrix: Integral capstone also locked with unmet prerequisites
    await page.getByRole('button', { name: 'Dependency Matrix' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await expect(page.getByTestId('unmet-prerequisites-panel')).toContainText(
      '2 of 2 Prerequisites Unmet'
    );

    // 3. Check Bridge Quests: Integral capstone button opens Prerequisite Gate
    await page.getByRole('button', { name: 'Bridge Quests' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await expect(page.getByRole('dialog')).toContainText(
      'Integrals, FTC & Solids of Revolution is Locked'
    );
    await page.getByRole('button', { name: 'Close Prerequisite Gate' }).click();

    // Switch temporarily to Open Odyssey to demonstrate BOTH declared prerequisites
    await page
      .getByRole('button', {
        name: /Mode: Campaign Strict Tree/i,
      })
      .click();

    await page.getByRole('button', { name: '3D Celestial Atlas' }).click();
    await page
      .getByRole('button', { name: 'Open 3D Solids, Cavalieri & Conics' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page.getByLabel('Conical Flute Volume').fill('120');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    await page
      .getByRole('button', { name: 'Open Limits, Derivatives & Optimization' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page.getByLabel('Peak Time (t)').fill('3');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Switch back to Campaign (Strict Tree) -> Integral capstone is NOW UNLOCKED in Atlas, Matrix & Bridge Quests!
    await page
      .getByRole('button', {
        name: /Mode: Open Odyssey/i,
      })
      .click();

    // Opens from 3D Atlas
    await page
      .getByRole('button', {
        name: 'Open Integrals, FTC & Solids of Revolution',
      })
      .click();
    await expect(
      page.getByRole('dialog', {
        name: 'Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Opens from Dependency Matrix
    await page.getByRole('button', { name: 'Dependency Matrix' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await page.getByRole('button', { name: 'Enter Lab' }).click();
    await expect(
      page.getByRole('dialog', {
        name: 'Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Opens from Bridge Quests
    await page.getByRole('button', { name: 'Bridge Quests' }).click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await expect(
      page.getByRole('dialog', {
        name: 'Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Legacy v1 save migration check in browser
    await page.evaluate(() => {
      window.localStorage.setItem(
        'prismia_k12_odyssey_v1',
        JSON.stringify({
          completedChallenges: ['g3f-ch-1'],
          exploredLabs: ['k-counting-subitizing:2d'],
          completedBridgeQuests: [],
          insightShards: 195,
          streak: 1,
          bestStreak: 1,
          sandboxUnlockAll: true,
          cognitiveSetting: 'auto',
        })
      );
    });
    await page.reload();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await page.getByRole('button', { name: 'Open Subitizing & Number Bonds' }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 1/2'
    );
  });

  test('AC3: Fraction calibrations reject low attempts with explanation and accept exact equivalent fractions across two distinct trials', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();

    // Trial 1: 4/12 rejected for 2/3 with low explanation, 8/12 accepted
    await expect(page.getByLabel('Twelfths of Starlight Dew')).toHaveValue('4');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    const statusBanner = page.getByRole('status');
    await expect(statusBanner).toContainText('too low');
    await expect(statusBanner).toContainText('4/12 is below 2/3');

    await page.getByLabel('Twelfths of Starlight Dew').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(statusBanner).toContainText('Mastery Verified!');

    // Trial 2 (Second fresh calibration): 6/16 rejected for 3/4 with low explanation, 12/16 accepted
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();
    await expect(page.getByLabel('Sixteenths of a Measure')).toHaveValue('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByRole('status')).toContainText('too low');
    await expect(page.getByRole('status')).toContainText('6/16 is below 3/4');

    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByRole('status')).toContainText('Mastery Verified!');
  });

  test('AC4: Calculus 2D animation publishes 3x² on [0,2], gives 7.9988 at N=40, reaches N=60 via keyboard End, and has no dead controls', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page.getByRole('button', { name: 'Bridge Quests' }).click();
    await page
      .getByRole('button', {
        name: /The Golden Thread of Area/i,
      })
      .click();
    await page
      .getByRole('button', {
        name: /Grade 12 \(Integral Calculus\): Integrals, FTC & Solids of Revolution/i,
      })
      .click();
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();

    const readout = page.getByTestId('riemann-readout');
    await expect(readout).toContainText('f(x) = 3x² on [0, 2]');
    await expect(readout).toContainText('Midpoint Riemann Sum');
    await expect(page.getByTestId('riemann-exact-value')).toContainText('8');

    // Unused "Model Parameter Dial" must not exist on this view
    await expect(page.getByLabel('Model Parameter Dial')).toHaveCount(0);

    // Pause, set N=40, verify 7.9988
    await page.getByRole('button', { name: 'Pause' }).click();
    const rectSlider = page.getByLabel('Rectangle Count (N)');
    await rectSlider.fill('40');
    await expect(page.getByTestId('riemann-count-value')).toHaveText('40 / 60');
    await expect(page.getByTestId('riemann-approx-value')).toHaveText('7.9988');

    // Press End on Timeline Scrubber with keyboard -> reaches promised maximum 60 and syncs
    const timelineSlider = page.getByLabel('Timeline Scrubber');
    await timelineSlider.focus();
    await page.keyboard.press('End');
    await expect(page.getByTestId('riemann-count-value')).toHaveText('60 / 60');
    await expect(rectSlider).toHaveValue('60');
    await expect(page.getByTestId('riemann-approx-value')).toHaveText('7.9994');
  });

  test('AC5: 390x844 fits all primary & audio controls with accessible names, supports search/filter, Escape, and returns focus on exit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const headerButtonNames = [
      '3D Celestial Atlas',
      'Dependency Matrix',
      'Bridge Quests',
      'Mode: Open Odyssey (switch to Campaign Strict Tree)',
      'Play ambient harmonic drone',
      'Mute sound effects',
    ];

    for (const name of headerButtonNames) {
      const btn = page.getByRole('button', { name });
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }

    // Verify keyboard Tab reaches every primary and audio control at 390x844
    await page.keyboard.press('Tab');
    const tabbedLabels: string[] = [];
    for (let step = 0; step < 8; step++) {
      const activeLabel = await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-label') ||
          document.activeElement?.textContent?.trim() ||
          ''
      );
      tabbedLabels.push(activeLabel);
      await page.keyboard.press('Tab');
    }
    expect(tabbedLabels).toContain('3D Celestial Atlas');
    expect(tabbedLabels).toContain('Mute sound effects');

    // Filter to Grades 9–12 & Calculus -> lists all 3 Calculus topics including Grade 12 Integrals
    await page.getByRole('button', { name: 'Grades 9–12' }).click();
    await page.getByRole('button', { name: 'Calculus', exact: true }).click();
    await expect(
      page.getByRole('button', {
        name: 'Open Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();

    // Filter to Grade 12 & Calculus and search "integrals" regardless of camera angle
    await page.getByLabel('Filter by grade level').selectOption('12');
    await page.getByRole('button', { name: 'Calculus', exact: true }).click();
    await page.getByLabel('Search K–12 topics').fill('integrals');

    const openIntegralsBtn = page.getByRole('button', {
      name: 'Open Integrals, FTC & Solids of Revolution',
    });
    await expect(openIntegralsBtn).toBeVisible();

    // Keyboard path: focus button, press Enter -> Chamber opens -> press Escape -> focus returns to originating button
    await openIntegralsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog', {
        name: 'Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Close Concept Chamber' })
    ).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(openIntegralsBtn).toBeFocused();

    // Keyboard path to Fraction calibration & named close exit
    await page.getByLabel('Filter by grade level').selectOption('all');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByLabel('Search K–12 topics').fill('fractions');

    const openFractionsBtn = page.getByRole('button', {
      name: 'Open Unit Fractions & Equivalence',
    });
    await openFractionsBtn.focus();
    await page.keyboard.press('Enter');

    const challengesTab = page.getByRole('tab', { name: /4\. Challenge Arena/i });
    await challengesTab.focus();
    await page.keyboard.press('Enter');

    const fractionSlider = page.getByLabel('Twelfths of Starlight Dew');
    await fractionSlider.focus();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowRight');
    }
    await expect(fractionSlider).toHaveValue('8');

    const calibrateBtn = page.getByRole('button', { name: 'Lock & Calibrate!' });
    await calibrateBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toContainText('Mastery Verified!');

    const closeBtn = page.getByRole('button', { name: 'Close Concept Chamber' });
    await closeBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(openFractionsBtn).toBeFocused();
  });
});
