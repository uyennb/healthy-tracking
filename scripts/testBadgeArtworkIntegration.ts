import assert from 'assert';
import fs from 'fs';
import path from 'path';
import manifest from '../src/config/opticalGlassManifest.json';
import { BADGE_CHAINS, SPECIAL_BADGES } from '../src/config/achievementsConfig';
import { evaluateBadges } from '../src/utils/achievementBadges';
import {
  CHAIN_ID_TO_ASSET_KEY,
  SPECIAL_ID_TO_ASSET_KEY,
  auditBadgeManifestAlignment,
  getLockedAssetForGroup,
  resolveAchievementBadgeArtwork,
  resolveChainBadgeArtwork,
  resolveSpecialBadgeArtwork,
} from '../src/utils/badgeArtworkResolver';
import { getMilestoneOverlayLayout } from '../src/utils/milestoneOverlayLayout';

const publicBadgesRoot = path.resolve(process.cwd(), 'public/badges/optical-glass');

// 1. Audit alignment between production achievementsConfig and asset-manifest.json
const audit = auditBadgeManifestAlignment();
assert.strictEqual(audit.valid, true, `Manifest alignment errors: ${audit.errors.join('; ')}`);
assert.strictEqual(audit.chainRows.length, 12, 'Must have exactly 12 chains');
assert.strictEqual(audit.specialRows.length, 11, 'Must have exactly 11 special badges');
assert.strictEqual(audit.lockedAssets.length, 5, 'Must have exactly 5 locked group assets');

// 2. Verify all 84 WebP files exist on disk under public/badges/optical-glass
const referencedRelativeFiles = new Set<string>();
const collectFile = (manifestPath: string) => {
  const rel = manifestPath.replace(/^assets\//, '');
  referencedRelativeFiles.add(rel);
  const fullPath = path.join(publicBadgesRoot, rel);
  assert.ok(fs.existsSync(fullPath), `Missing WebP file on disk: ${fullPath}`);
  const stat = fs.statSync(fullPath);
  assert.ok(stat.size > 1000, `Unexpectedly tiny WebP file (${stat.size} bytes): ${fullPath}`);
};

for (const group of Object.values(manifest.groups)) {
  collectFile(group.lockedAsset);
}
for (const chain of manifest.chains) {
  collectFile(chain.lockedAsset);
  for (const lvl of chain.levels) {
    collectFile(lvl.asset);
  }
}
for (const spec of manifest.special) {
  collectFile(spec.lockedAsset);
  collectFile(spec.asset);
}

assert.strictEqual(referencedRelativeFiles.size, 84, 'Manifest must reference exactly 84 unique WebP assets');

// Also verify disk file count matches 84 (no leftover stray files)
const walkWebp = (dir: string, base = ''): string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkWebp(full, rel));
    else if (entry.name.endsWith('.webp')) out.push(rel);
  }
  return out;
};
const diskFiles = walkWebp(publicBadgesRoot);
assert.strictEqual(diskFiles.length, 84, `Expected 84 WebP files on disk, found ${diskFiles.length}`);

// 3. Verify resolver behavior for all 79 milestones + 5 locked group states
let verifiedLevels = 0;
for (const cfg of BADGE_CHAINS) {
  const lockedResolved = resolveChainBadgeArtwork({
    chainId: cfg.id,
    group: cfg.group,
    level: 0,
    unlocked: false,
  });
  assert.strictEqual(lockedResolved.isLocked, true);
  const expectedLockedSrc =
    cfg.id === 'keep-rhythm' ? getLockedAssetForGroup('habit') : getLockedAssetForGroup(cfg.group);
  assert.strictEqual(lockedResolved.src, expectedLockedSrc);
  assert.strictEqual(lockedResolved.mappingError, undefined);

  for (let i = 0; i < cfg.targets.length; i += 1) {
    const level = i + 1;
    const resolved = resolveChainBadgeArtwork({
      chainId: cfg.id,
      group: cfg.group,
      level,
      unlocked: true,
    });
    assert.strictEqual(resolved.isLocked, false);
    assert.strictEqual(resolved.assetKey, CHAIN_ID_TO_ASSET_KEY[cfg.id]);
    assert.strictEqual(resolved.mappingError, undefined);
    assert.ok(resolved.src.endsWith(`/level-0${level}.webp`), `Unexpected path: ${resolved.src}`);
    if (level > 1) {
      assert.ok(
        resolved.fallbackSrc.endsWith('/level-01.webp'),
        `Unlocked fallback for level ${level} should preserve unlocked state via level-01`
      );
    }
    verifiedLevels += 1;
  }

  // Out-of-range unlocked level must NOT become locked
  const overflowResolved = resolveChainBadgeArtwork({
    chainId: cfg.id,
    group: cfg.group,
    level: 99,
    unlocked: true,
  });
  assert.strictEqual(overflowResolved.isLocked, false);
  assert.notStrictEqual(overflowResolved.src, getLockedAssetForGroup(cfg.group));
}
assert.strictEqual(verifiedLevels, 68, 'Must verify all 68 chain levels');

let verifiedSpecials = 0;
for (const spec of SPECIAL_BADGES) {
  const lockedSpec = resolveSpecialBadgeArtwork({ specialId: spec.id, unlocked: false });
  assert.strictEqual(lockedSpec.isLocked, true);
  assert.strictEqual(lockedSpec.src, getLockedAssetForGroup('special'));

  const unlockedSpec = resolveSpecialBadgeArtwork({ specialId: spec.id, unlocked: true });
  assert.strictEqual(unlockedSpec.isLocked, false);
  assert.strictEqual(unlockedSpec.assetKey, SPECIAL_ID_TO_ASSET_KEY[spec.id]);
  assert.ok(
    unlockedSpec.src.endsWith(`/special/${SPECIAL_ID_TO_ASSET_KEY[spec.id]}.webp`),
    `Unexpected special path: ${unlockedSpec.src}`
  );
  verifiedSpecials += 1;
}
assert.strictEqual(verifiedSpecials, 11, 'Must verify all 11 special badges');

// 4. Verify live achievement evaluation + unlock state update & "Vào guồng" thresholds
const inTheGroove = BADGE_CHAINS.find(c => c.id === 'in-the-groove');
assert.deepStrictEqual(inTheGroove?.targets, [5, 10, 20, 35, 50, 75]);
assert.deepStrictEqual(inTheGroove?.extendedTargets, [100, 150, 200, 300, 500, 750, 1000]);

const evalZero = evaluateBadges({
  logs: [],
  persistState: false,
  todayStr: '2026-12-30',
});
assert.strictEqual(evalZero.totalCount, 79);
assert.strictEqual(evalZero.totalChainTiersCount, 68);
assert.strictEqual(evalZero.totalSpecialCount, 11);
assert.strictEqual(evalZero.unlockedCount, 0);

const grooveZero = evalZero.chains.find(c => c.config.id === 'in-the-groove')!;
assert.strictEqual(grooveZero.highestUnlockedLevel, 0);
assert.strictEqual(
  resolveAchievementBadgeArtwork(grooveZero.currentBadge).src,
  getLockedAssetForGroup('workout')
);

// Simulate 3 valid workout sessions -> unlocks Bước đầu tiên, NOT Vào guồng Lv1 (starts at 5)
const threeWorkoutLogs = [
  {
    date: '2026-12-27',
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    caloOut: 2200,
    workoutDuration: 30,
    workouts: [{ id: 'w1', sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' as const }],
  },
  {
    date: '2026-12-28',
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    caloOut: 2300,
    workoutDuration: 40,
    workouts: [{ id: 'w2', sportName: 'Cycling', durationSeconds: 2400, calories: 300, source: 'manual' as const }],
  },
  {
    date: '2026-12-29',
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    caloOut: 2150,
    workoutDuration: 25,
    workouts: [{ id: 'w3', sportName: 'Walking', durationSeconds: 1500, calories: 120, source: 'manual' as const }],
  },
];
const evalThreeWorkouts = evaluateBadges({
  logs: threeWorkoutLogs,
  persistState: false,
  todayStr: '2026-12-30',
});
const grooveThree = evalThreeWorkouts.chains.find(c => c.config.id === 'in-the-groove')!;
assert.strictEqual(grooveThree.highestUnlockedLevel, 0);
assert.strictEqual(grooveThree.nextTier?.target, 5);
const firstStep = evalThreeWorkouts.specialBadges.find(s => s.id === 'special-first-step')!;
assert.strictEqual(firstStep.unlocked, true);
assert.strictEqual(
  resolveSpecialBadgeArtwork({ specialId: firstStep.id, unlocked: firstStep.unlocked }).src,
  '/badges/optical-glass/special/buoc-dau-tien.webp'
);

// 5 workouts -> unlocks Vào guồng Level 1 (threshold 5)
const evalFiveWorkouts = evaluateBadges({
  logs: [
    ...threeWorkoutLogs,
    {
      date: '2026-12-25',
      caloIn: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      fiber: 0,
      caloOut: 2200,
      workoutDuration: 30,
      workouts: [{ id: 'w4', sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' as const }],
    },
    {
      date: '2026-12-26',
      caloIn: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      fiber: 0,
      caloOut: 2200,
      workoutDuration: 30,
      workouts: [{ id: 'w5', sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' as const }],
    },
  ],
  persistState: false,
  todayStr: '2026-12-30',
});
const grooveFive = evalFiveWorkouts.chains.find(c => c.config.id === 'in-the-groove')!;
assert.strictEqual(grooveFive.highestUnlockedLevel, 1);
assert.strictEqual(grooveFive.highestUnlockedMilestone, 5);
assert.strictEqual(
  resolveAchievementBadgeArtwork(grooveFive.currentBadge).src,
  '/badges/optical-glass/activity/vao-guong/level-01.webp'
);

// 5. Verify Barlow Condensed Bold Position A layout math & 83-session extended milestone case
const fontFiles = ['BarlowCondensed-Bold.woff2', 'BarlowCondensed-Bold.ttf', 'OFL.txt'];
for (const f of fontFiles) {
  const fontPath = path.resolve(process.cwd(), 'public/fonts', f);
  assert.ok(fs.existsSync(fontPath), `Missing local font asset: ${fontPath}`);
}

const layoutSamples = ['3', '50', '75', '100', '250', '1000', '10000', '1000000', '123456789', '1,5'];
for (const lbl of layoutSamples) {
  const layout = getMilestoneOverlayLayout(lbl);
  assert.strictEqual(layout.label, lbl);
  assert.strictEqual(layout.x, 256);
  assert.strictEqual(layout.opticalY, 448);
  assert.ok(Math.abs(layout.baselineY - (layout.fontSize * 0.7) / 2 - 448) < 1e-9);
  assert.ok(layout.fontSize * lbl.length * 0.5 <= 512 * 0.72 + 1e-9);
  assert.strictEqual(layout.fillUnlocked, '#F5F7FB');
  assert.strictEqual(layout.fillLocked, '#A0A9B6');
}
for (const bad of ['', 'NaN', '100 buổi', '<script>', '3e5', 'undefined', '1,']) {
  assert.throws(() => getMilestoneOverlayLayout(bad));
}
assert.ok(getMilestoneOverlayLayout('1000').fontSize < getMilestoneOverlayLayout('100').fontSize);

// 83 sessions for "Vào guồng": base 1..6 (5,10,20,35,50,75) unlocked WITHOUT extended overlay, 100 next locked extended at 83%
const logs83 = Array.from({ length: 83 }, (_, idx) => {
  const d = new Date(Date.UTC(2026, 7, 1 + idx));
  const date = d.toISOString().slice(0, 10);
  return {
    date,
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    caloOut: 2200,
    workoutDuration: 30,
    workouts: [{ id: `w83-${idx}`, sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' as const }],
  };
});
const eval83 = evaluateBadges({
  logs: logs83,
  persistState: false,
  todayStr: '2026-12-30',
});
const groove83 = eval83.chains.find(c => c.config.id === 'in-the-groove')!;
assert.strictEqual(groove83.baseUnlockedCount, 6);
assert.strictEqual(groove83.extendedUnlockedCount, 0);
assert.strictEqual(groove83.highestUnlockedMilestone, 75);
assert.strictEqual(groove83.nextTier?.target, 100);
assert.strictEqual(groove83.nextTier?.unlocked, false);
assert.strictEqual(groove83.nextTier?.isExtended, true);
assert.strictEqual(groove83.nextTier?.progressPct, 83);
assert.strictEqual(groove83.tiers.find(t => t.target === 50)?.isExtended, false);
assert.strictEqual(groove83.tiers.find(t => t.target === 75)?.isExtended, false);
assert.strictEqual(
  resolveAchievementBadgeArtwork(groove83.tiers.find(t => t.target === 50)!).src,
  '/badges/optical-glass/activity/vao-guong/level-05.webp'
);
assert.strictEqual(
  resolveAchievementBadgeArtwork(groove83.tiers.find(t => t.target === 75)!).src,
  '/badges/optical-glass/activity/vao-guong/level-06.webp'
);
assert.strictEqual(
  resolveAchievementBadgeArtwork(groove83.nextTier!).src,
  '/badges/optical-glass/locked/activity.webp'
);

// 175 sessions for "Vào guồng": 100 & 150 unlocked extended tiers, 200 next locked extended
const logs175 = Array.from({ length: 175 }, (_, idx) => {
  const d = new Date(Date.UTC(2026, 4, 1 + idx));
  const date = d.toISOString().slice(0, 10);
  return {
    date,
    caloIn: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    caloOut: 2200,
    workoutDuration: 30,
    workouts: [{ id: `w175-${idx}`, sportName: 'Running', durationSeconds: 1800, calories: 250, source: 'manual' as const }],
  };
});
const eval175 = evaluateBadges({
  logs: logs175,
  persistState: false,
  todayStr: '2026-12-30',
});
const groove175 = eval175.chains.find(c => c.config.id === 'in-the-groove')!;
assert.strictEqual(groove175.baseUnlockedCount, 6);
assert.strictEqual(groove175.extendedUnlockedCount, 2);
assert.strictEqual(groove175.highestUnlockedMilestone, 150);
assert.strictEqual(groove175.nextTier?.target, 200);
assert.strictEqual(groove175.nextTier?.isExtended, true);
assert.strictEqual(
  resolveAchievementBadgeArtwork(groove175.tiers.find(t => t.target === 100)!).src,
  '/badges/optical-glass/activity/vao-guong/level-06.webp'
);
assert.strictEqual(
  resolveAchievementBadgeArtwork(groove175.tiers.find(t => t.target === 150)!).src,
  '/badges/optical-glass/activity/vao-guong/level-06.webp'
);
// Chain without extended milestones stays strictly capped without extended tiers
const versatile83 = eval83.chains.find(c => c.config.id === 'versatile-mover')!;
assert.strictEqual(versatile83.hasExtendedTiers, false);
assert.strictEqual(versatile83.extendedTiers.length, 0);

console.log(
  `PASS: Audited 12 chains (68 tiers) + 11 specials + 5 locked assets = 84 WebP files, local Barlow fonts, and Position A extended milestone layouts verified.`
);
