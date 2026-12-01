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

  test('AC1: initial unaided award reports newly awarded stars/shards, replay says recorded earlier (+0), wrong attempt keeps directional feedback, and labs grant participation only', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('120');

    // Exploratory 2D & 3D labs grant participation only (0 stars)
    await page.getByRole('button', { name: 'Open Subitizing & Number Bonds' }).click();
    await page.getByRole('tab', { name: /3\. Dynamic 2D Animation/i }).click();
    await page.getByRole('tab', { name: /2\. Interactive 3D Model/i }).click();
    await expect(page.getByTestId('chamber-participation-badge')).toContainText(
      'Labs Participated: 2/2'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('150');
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Open Unit Fractions Trial 1: check wrong 4/12 directional explanation first (no hint used)
    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();

    await expect(page.getByLabel('Twelfths of Starlight Dew')).toHaveValue('4');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    const banner = page.getByTestId('challenge-outcome-banner');
    await expect(banner).toContainText('too low');
    await expect(banner).toContainText('4/12 is below 2/3');
    await expect(page.getByTestId('challenge-telemetry-strip')).toContainText(
      'First Answer: 4 / 12'
    );

    // First eligible unaided correct result (8/12) reports exact newly awarded star & shards
    await page.getByLabel('Twelfths of Starlight Dew').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Independent Mastery Newly Awarded! (+1 Assessed Star, +60 Insight Shards)'
    );
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Independent Evidence (Unaided)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('210');

    // Exact same valid result on replay says it was recorded earlier and adds no stars or shards
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText(
      'Recorded Earlier — Mastery & one-time reward were already recorded (+0 Stars, +0 Shards)'
    );
    await expect(banner).toContainText('8 twelfths');
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('210');

    // Wrong result after mastery still gives exact directional feedback without revoking star
    await page.getByLabel('Twelfths of Starlight Dew').fill('4');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText('4/12 is below 2/3');
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
  });

  test('AC2 & AC3: Trial 2 Builder hint -> 12/16 marks Assisted Practice (0 stars), survives reload without duplicating rewards, and unlocks Fresh Unaided Transfer for Independent Evidence', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Open Unit Fractions -> Challenge Arena -> Trial 2: Harmonic Measure Calibration (untouched)
    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();

    await expect(page.getByLabel('Sixteenths of a Measure')).toHaveValue('6');

    // 2. Reproduce exact prompt flow: open the Builder hint (reveals 3/4 = 12/16), adjust 6 -> 12, Lock & Calibrate!
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await expect(page.getByTestId('challenge-hint-panel')).toContainText(
      '3 × 4 = 12 sixteenths'
    );

    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();

    // 3. Marked as Assisted Practice: +20 Practice Shards, 0 Assessed Stars (NOT "already recorded")
    const banner = page.getByTestId('challenge-outcome-banner');
    await expect(banner).toContainText(
      'Assisted Practice Recorded (+20 Practice Shards · 0 Assessed Stars)'
    );
    await expect(banner).not.toContainText('already recorded');
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Assisted Practice (Hint Used · 0 Assessed Stars)'
    );
    await expect(page.getByTestId('challenge-telemetry-strip')).toContainText(
      'Hint Used: Yes'
    );
    await expect(page.getByTestId('challenge-telemetry-strip')).toContainText(
      'First Answer: 12 / 16'
    );
    await expect(page.getByTestId('challenge-telemetry-strip')).toContainText(
      'Assisted Correction: Completed'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // Wrong 6/16 attempt still gets the exact directional explanation
    await page.getByLabel('Sixteenths of a Measure').fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(banner).toContainText('too low');
    await expect(banner).toContainText('6/16 is below 3/4');

    // 4. Reload page -> Assisted distinction & recorded telemetry survive reload; replay adds 0 shards
    await page.reload();
    await expect(page.getByTestId('header-stars-counter')).toContainText('0/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page
      .getByRole('tab', { name: /Trial 2: Harmonic Measure Calibration/i })
      .click();
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Assisted Practice'
    );

    await page.getByLabel('Sixteenths of a Measure').fill('12');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Recorded Earlier — Assisted practice reward was already recorded (+0 Stars, +0 Shards)'
    );
    await expect(page.getByTestId('header-shards-counter')).toContainText('140');

    // 5. Launch Fresh Equivalent-Fraction Calibration (2/5 = ?/15, Stained-Glass Rose Window)
    await page.getByTestId('launch-fresh-transfer-btn').click();
    await expect(page.locator('text=Stained-Glass Rose Window')).toBeVisible();
    const transferSlider = page.getByLabel('Fifteenths of the Window');
    await expect(transferSlider).toHaveValue('3');

    // Submit correct first unaided response (6/15) -> earns Independent Evidence (+1 Star, +40 remaining shards = 180 total)
    await transferSlider.fill('6');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Fresh Independent Evidence Newly Awarded! (+1 Assessed Star, +40 Insight Shards)'
    );
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Fresh Independent Evidence (Unaided Transfer: Stained-Glass Rose Window)'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');

    // Survives reload and does not duplicate on replay
    await page.reload();
    await expect(page.getByTestId('header-stars-counter')).toContainText('1/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('180');
  });

  test('AC3 & AC5: older save without hint history preserves accomplishments & Campaign access and labels missing hint history', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Seed an older v2 save (before challengeRecords/hint history existed) with both Calculus prereqs & Fraction Trial 1 solved
    await page.evaluate(() => {
      window.localStorage.setItem(
        'prismia_k12_odyssey_v1',
        JSON.stringify({
          schemaVersion: 2,
          completedChallenges: ['g3f-ch-1', 'g10s-ch-1', 'g12d-ch-1'],
          exploredLabs: ['k-counting-subitizing:2d', 'k-counting-subitizing:3d'],
          completedBridgeQuests: [],
          insightShards: 330,
          streak: 3,
          bestStreak: 3,
          sandboxUnlockAll: false,
          cognitiveSetting: 'auto',
        })
      );
    });
    await page.reload();

    // Preserves 3 stars, shards, and Campaign unlock of the Grade 12 integral capstone
    await expect(page.getByTestId('header-stars-counter')).toContainText('3/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('330');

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

    // Labels older fraction accomplishment whose hint history is unavailable
    await page.evaluate(() => {
      const raw = JSON.parse(
        window.localStorage.getItem('prismia_k12_odyssey_v1')!
      );
      raw.sandboxUnlockAll = true;
      window.localStorage.setItem(
        'prismia_k12_odyssey_v1',
        JSON.stringify(raw)
      );
    });
    await page.reload();

    await page.getByRole('button', { name: 'Open Unit Fractions & Equivalence' }).click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await expect(page.getByTestId('challenge-evidence-badge')).toContainText(
      'Legacy Accomplishment (Hint history unavailable · Mastery preserved)'
    );
    await expect(page.getByTestId('challenge-telemetry-strip')).toContainText(
      'Hint History: Unavailable (Legacy Save)'
    );

    // Replaying legacy accomplishment adds no duplicate shards or stars
    await page.getByLabel('Twelfths of Starlight Dew').fill('8');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Recorded Earlier'
    );
    await expect(page.getByTestId('header-stars-counter')).toContainText('3/72');
    await expect(page.getByTestId('header-shards-counter')).toContainText('330');
  });

  test('AC4: Atlas, Matrix & Bridge Quests enforce both Calculus prerequisites (ignoring assisted-only prereqs) and 3x² Midpoint Riemann reports 7.9988 at N=40 and exact 8', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Assisted-only completion on a prerequisite (g10-circles-proofs-3d) must NOT unlock g12-integrals-ftc
    await page
      .getByRole('button', { name: 'Open 3D Solids, Cavalieri & Conics' })
      .click();
    await page.getByRole('tab', { name: /4\. Challenge Arena/i }).click();
    await page.getByRole('button', { name: /Need a Hint\?/i }).click();
    await page.getByLabel('Conical Flute Volume').fill('120');
    await page.getByRole('button', { name: 'Lock & Calibrate!' }).click();
    await expect(page.getByTestId('challenge-outcome-banner')).toContainText(
      'Assisted Practice Recorded'
    );
    await page.getByRole('button', { name: 'Close Concept Chamber' }).click();

    // Switch to Campaign Strict Tree -> all 3 entry paths keep Integrals locked with 2 unmet prerequisites
    await page.getByRole('button', { name: /Mode: Open Odyssey/i }).click();

    // Path 1: Atlas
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

    // Path 3: Bridge Quests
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

    // Now inside Integrals chamber -> verify 3x² on [0, 2] Riemann animation & readout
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

  test('AC4 & AC5: at 390x844 named header controls fit and Escape restores focus from BOTH the Prerequisite Gate dialog and Concept Chamber', async ({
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

    // Filter to Grade 12 Calculus & search "integrals"
    await page.getByLabel('Filter by grade level').selectOption('12');
    await page.getByRole('button', { name: 'Calculus', exact: true }).click();
    await page.getByLabel('Search K–12 topics').fill('integrals');

    // 1. Switch to Campaign -> open Prerequisite Gate via keyboard -> Escape restores focus to trigger button!
    await page
      .getByRole('button', {
        name: 'Mode: Open Odyssey (switch to Campaign Strict Tree)',
      })
      .click();

    const lockedIntegralsBtn = page.getByRole('button', {
      name: 'View prerequisites for Integrals, FTC & Solids of Revolution',
    });
    await expect(lockedIntegralsBtn).toBeVisible();
    await lockedIntegralsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toContainText(
      'Integrals, FTC & Solids of Revolution is Locked'
    );

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(lockedIntegralsBtn).toBeFocused();

    // 2. Switch back to Open Odyssey -> open Concept Chamber via keyboard -> Escape restores focus to trigger button!
    await page
      .getByRole('button', {
        name: 'Mode: Campaign Strict Tree (switch to Open Odyssey)',
      })
      .click();

    const openIntegralsBtn = page.getByRole('button', {
      name: 'Open Integrals, FTC & Solids of Revolution',
    });
    await openIntegralsBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog', {
        name: 'Integrals, FTC & Solids of Revolution',
      })
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(openIntegralsBtn).toBeFocused();
  });
});
