import manifest from '../config/opticalGlassManifest.json';
import {
  BADGE_CHAINS,
  BadgeGroupId,
  BadgeSectionId,
  SPECIAL_BADGES,
} from '../config/achievementsConfig';

export type ManifestGroupId = keyof typeof manifest.groups;

export const PROJECT_GROUP_TO_MANIFEST_GROUP: Record<BadgeSectionId, ManifestGroupId> = {
  nutrition: 'nutrition',
  habit: 'tracking',
  workout: 'activity',
  kitchen: 'cooking',
  special: 'special',
};

/**
 * Explicit mapping from actual production chain IDs (achievementsConfig.ts)
 * to Optical Glass asset pack `assetKey` slugs (asset-manifest.json).
 * Production IDs, names, criteria, targets, and progress remain untouched.
 */
export const CHAIN_ID_TO_ASSET_KEY: Record<string, string> = {
  'target-hit': 'cham-dich',
  'perfect-balance': 'can-bang-hoan-hao',
  'protein-foundation': 'nen-tang-dam',
  'daily-mark': 'dau-an-moi-ngay',
  'complete-day': 'tron-ven',
  'keep-rhythm': 'giu-nhip',
  'in-the-groove': 'vao-guong',
  'always-moving': 'khong-ngung-chuyen-dong',
  'versatile-mover': 'nang-dong',
  'long-distance': 'duong-dai',
  'head-chef': 'bep-truong',
  'flavor-library': 'kho-vi-giac',
};

/**
 * Explicit mapping from actual production special badge IDs (achievementsConfig.ts)
 * to Optical Glass asset pack `assetKey` slugs (asset-manifest.json).
 */
export const SPECIAL_ID_TO_ASSET_KEY: Record<string, string> = {
  'special-first-step': 'buoc-dau-tien',
  'special-comeback': 'tro-lai',
  'special-home-kitchen': 'mo-khoa-bep-nha',
  'special-signature-dish': 'mon-ruot',
  'special-analyst': 'nha-phan-tich',
  'special-connected': 'ket-noi',
  'special-one-year': 'dau-moc-moi',
  'special-golden-moment': 'khoanh-khac-vang',
  'special-collector': 'nha-suu-tam',
  'special-elite': 'tinh-hoa',
  'special-complete-collection': 'bo-suu-tap-hoan-chinh',
};

export interface ManifestChainEntry {
  group: ManifestGroupId;
  assetKey: string;
  displayName: string;
  unit: string;
  lockedAsset: string;
  levels: Array<{
    level: number;
    threshold: number;
    visualGrade: number;
    asset: string;
  }>;
}

export interface ManifestSpecialEntry {
  assetKey: string;
  displayName: string;
  asset: string;
  lockedAsset: string;
}

export interface ResolvedBadgeArtwork {
  src: string;
  fallbackSrc: string;
  lockedSrc: string;
  isLocked: boolean;
  assetKey: string | null;
  visualGrade: number | null;
  mappingError?: string;
}

const CHAINS_BY_ASSET_KEY = new Map<string, ManifestChainEntry>(
  (manifest.chains as ManifestChainEntry[]).map(c => [c.assetKey, c])
);

const SPECIALS_BY_ASSET_KEY = new Map<string, ManifestSpecialEntry>(
  (manifest.special as ManifestSpecialEntry[]).map(s => [s.assetKey, s])
);

const loggedMappingErrors = new Set<string>();

function logMappingErrorOnce(key: string, message: string): void {
  if (loggedMappingErrors.has(key)) return;
  loggedMappingErrors.add(key);
  console.error(`[BadgeArtworkResolver] ${message}`);
}

function getBaseUrl(): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: { BASE_URL?: string } })?.env;
    if (metaEnv && typeof metaEnv.BASE_URL === 'string' && metaEnv.BASE_URL.length > 0) {
      return metaEnv.BASE_URL.endsWith('/') ? metaEnv.BASE_URL : `${metaEnv.BASE_URL}/`;
    }
  } catch {
    // Non-Vite runtime (e.g. tsx CLI verification)
  }
  return '/';
}

/**
 * Converts a manifest asset path (e.g. "assets/nutrition/cham-dich/level-01.webp")
 * into its served URL under `/badges/optical-glass/`.
 */
export function toPublicBadgeUrl(manifestAssetPath: string): string {
  const normalized = manifestAssetPath.replace(/^\/+/, '').replace(/^assets\//, '');
  return `${getBaseUrl()}badges/optical-glass/${normalized}`;
}

export function getLockedAssetForGroup(group: BadgeSectionId): string {
  const manifestGroup = PROJECT_GROUP_TO_MANIFEST_GROUP[group] || 'special';
  const entry = manifest.groups[manifestGroup];
  return toPublicBadgeUrl(entry.lockedAsset);
}

/**
 * Resolves the Optical Glass artwork for a chain at a given unlocked level.
 * - `level <= 0` or `unlocked === false` returns the group's locked asset.
 * - `unlocked === true` and `level >= 1` returns the exact level WebP artwork.
 * - Never downgrades an unlocked badge to a locked state if a higher level lookup fails.
 */
export function resolveChainBadgeArtwork(params: {
  chainId: string;
  group: BadgeGroupId;
  level: number;
  unlocked: boolean;
}): ResolvedBadgeArtwork {
  const { chainId, group, level, unlocked } = params;
  const lockedSrc = getLockedAssetForGroup(group);
  const assetKey = CHAIN_ID_TO_ASSET_KEY[chainId] ?? null;

  if (!assetKey) {
    const msg = `Missing chain mapping for chainId="${chainId}" (group="${group}")`;
    logMappingErrorOnce(`chain:${chainId}`, msg);
    return {
      src: lockedSrc,
      fallbackSrc: lockedSrc,
      lockedSrc,
      isLocked: !unlocked,
      assetKey: null,
      visualGrade: null,
      mappingError: msg,
    };
  }

  const entry = CHAINS_BY_ASSET_KEY.get(assetKey);
  if (!entry) {
    const msg = `Manifest entry missing for assetKey="${assetKey}" (chainId="${chainId}")`;
    logMappingErrorOnce(`manifest-chain:${assetKey}`, msg);
    return {
      src: lockedSrc,
      fallbackSrc: lockedSrc,
      lockedSrc,
      isLocked: !unlocked,
      assetKey,
      visualGrade: null,
      mappingError: msg,
    };
  }

  const groupLockedSrc = toPublicBadgeUrl(entry.lockedAsset);

  if (!unlocked || level <= 0) {
    return {
      src: groupLockedSrc,
      fallbackSrc: groupLockedSrc,
      lockedSrc: groupLockedSrc,
      isLocked: true,
      assetKey,
      visualGrade: null,
    };
  }

  const level1Entry = entry.levels.find(l => l.level === 1) ?? entry.levels[0];
  const level1Src = level1Entry ? toPublicBadgeUrl(level1Entry.asset) : groupLockedSrc;
  const highestManifestEntry = entry.levels[entry.levels.length - 1] ?? level1Entry;
  const highestManifestLevel = highestManifestEntry?.level ?? entry.levels.length;
  const exactLevel = entry.levels.find(l => l.level === level);

  if (!exactLevel) {
    // Extended milestones (> base tier count) deliberately reuse the chain's highest base Optical Glass artwork
    if (level > highestManifestLevel && highestManifestEntry) {
      return {
        src: toPublicBadgeUrl(highestManifestEntry.asset),
        fallbackSrc: level1Src,
        lockedSrc: groupLockedSrc,
        isLocked: false,
        assetKey,
        visualGrade: highestManifestEntry.visualGrade,
      };
    }

    const clamped =
      entry.levels.filter(l => l.level <= level).slice(-1)[0] ?? level1Entry;
    const msg = `Level ${level} missing for chain "${chainId}" (${assetKey}); using closest unlocked tier ${clamped?.level ?? 'none'}`;
    logMappingErrorOnce(`chain-level:${chainId}:${level}`, msg);
    return {
      src: clamped ? toPublicBadgeUrl(clamped.asset) : level1Src,
      fallbackSrc: level1Src,
      lockedSrc: groupLockedSrc,
      isLocked: false,
      assetKey,
      visualGrade: clamped?.visualGrade ?? null,
      mappingError: msg,
    };
  }

  return {
    src: toPublicBadgeUrl(exactLevel.asset),
    fallbackSrc: level > 1 ? level1Src : groupLockedSrc,
    lockedSrc: groupLockedSrc,
    isLocked: false,
    assetKey,
    visualGrade: exactLevel.visualGrade,
  };
}

/**
 * Resolves the Optical Glass artwork for one of the 11 independent special badges.
 */
export function resolveSpecialBadgeArtwork(params: {
  specialId: string;
  unlocked: boolean;
}): ResolvedBadgeArtwork {
  const { specialId, unlocked } = params;
  const lockedSrc = getLockedAssetForGroup('special');
  const assetKey = SPECIAL_ID_TO_ASSET_KEY[specialId] ?? null;

  if (!assetKey) {
    const msg = `Missing special badge mapping for specialId="${specialId}"`;
    logMappingErrorOnce(`special:${specialId}`, msg);
    return {
      src: lockedSrc,
      fallbackSrc: lockedSrc,
      lockedSrc,
      isLocked: !unlocked,
      assetKey: null,
      visualGrade: null,
      mappingError: msg,
    };
  }

  const entry = SPECIALS_BY_ASSET_KEY.get(assetKey);
  if (!entry) {
    const msg = `Manifest entry missing for special assetKey="${assetKey}" (specialId="${specialId}")`;
    logMappingErrorOnce(`manifest-special:${assetKey}`, msg);
    return {
      src: lockedSrc,
      fallbackSrc: lockedSrc,
      lockedSrc,
      isLocked: !unlocked,
      assetKey,
      visualGrade: null,
      mappingError: msg,
    };
  }

  const specialLockedSrc = toPublicBadgeUrl(entry.lockedAsset);
  if (!unlocked) {
    return {
      src: specialLockedSrc,
      fallbackSrc: specialLockedSrc,
      lockedSrc: specialLockedSrc,
      isLocked: true,
      assetKey,
      visualGrade: null,
    };
  }

  return {
    src: toPublicBadgeUrl(entry.asset),
    fallbackSrc: specialLockedSrc,
    lockedSrc: specialLockedSrc,
    isLocked: false,
    assetKey,
    visualGrade: null,
  };
}

/**
 * Convenience helper for resolving either a chain tier or a special badge from an AchievementBadge-like object.
 */
export function resolveAchievementBadgeArtwork(params: {
  id: string;
  trackId: string;
  category: BadgeGroupId;
  level: number;
  unlocked: boolean;
}): ResolvedBadgeArtwork {
  if (params.trackId === 'special' || params.id.startsWith('special-')) {
    return resolveSpecialBadgeArtwork({
      specialId: params.id,
      unlocked: params.unlocked,
    });
  }
  return resolveChainBadgeArtwork({
    chainId: params.trackId,
    group: params.category,
    level: params.level,
    unlocked: params.unlocked,
  });
}

/**
 * Audits all 12 chains (68 levels), 11 special badges, and 5 group locked assets
 * against opticalGlassManifest.json and achievementsConfig.ts.
 */
export function auditBadgeManifestAlignment(): {
  valid: boolean;
  errors: string[];
  chainRows: Array<{
    projectId: string;
    assetKey: string;
    group: BadgeGroupId;
    manifestGroup: ManifestGroupId;
    projectTitleVi: string;
    manifestDisplayName: string;
    targets: readonly number[];
    manifestThresholds: number[];
    levelAssets: string[];
    lockedAsset: string;
  }>;
  specialRows: Array<{
    projectId: string;
    assetKey: string;
    projectTitleVi: string;
    manifestDisplayName: string;
    asset: string;
    lockedAsset: string;
  }>;
  lockedAssets: string[];
} {
  const errors: string[] = [];
  const chainRows: Array<{
    projectId: string;
    assetKey: string;
    group: BadgeGroupId;
    manifestGroup: ManifestGroupId;
    projectTitleVi: string;
    manifestDisplayName: string;
    targets: readonly number[];
    manifestThresholds: number[];
    levelAssets: string[];
    lockedAsset: string;
  }> = [];

  for (const cfg of BADGE_CHAINS) {
    const assetKey = CHAIN_ID_TO_ASSET_KEY[cfg.id];
    if (!assetKey) {
      errors.push(`Unmapped chain ID: ${cfg.id}`);
      continue;
    }
    const entry = CHAINS_BY_ASSET_KEY.get(assetKey);
    if (!entry) {
      errors.push(`Manifest missing chain assetKey: ${assetKey}`);
      continue;
    }
    // keep-rhythm moved to project group 'workout' while intentionally retaining its scallop 'tracking' Optical Glass artwork.
    const allowedManifestGroups: ManifestGroupId[] =
      cfg.id === 'keep-rhythm' ? ['tracking'] : [PROJECT_GROUP_TO_MANIFEST_GROUP[cfg.group]];
    if (!allowedManifestGroups.includes(entry.group)) {
      errors.push(
        `Group mismatch for ${cfg.id}: expected ${allowedManifestGroups.join('|')}, got ${entry.group}`
      );
    }
    if (cfg.targets.length !== entry.levels.length) {
      errors.push(
        `Base tier count mismatch for ${cfg.id}: project=${cfg.targets.length} vs manifest=${entry.levels.length}`
      );
    }
    if (cfg.titleVi !== entry.displayName && cfg.id !== 'always-moving') {
      errors.push(`Display name mismatch for ${cfg.id}: "${cfg.titleVi}" vs "${entry.displayName}"`);
    }
    const manifestThresholds = entry.levels.map(l => l.threshold);

    chainRows.push({
      projectId: cfg.id,
      assetKey,
      group: cfg.group,
      manifestGroup: entry.group,
      projectTitleVi: cfg.titleVi,
      manifestDisplayName: entry.displayName,
      targets: cfg.targets,
      manifestThresholds,
      levelAssets: entry.levels.map(l => l.asset),
      lockedAsset: entry.lockedAsset,
    });
  }

  const specialRows: Array<{
    projectId: string;
    assetKey: string;
    projectTitleVi: string;
    manifestDisplayName: string;
    asset: string;
    lockedAsset: string;
  }> = [];

  for (const spec of SPECIAL_BADGES) {
    const assetKey = SPECIAL_ID_TO_ASSET_KEY[spec.id];
    if (!assetKey) {
      errors.push(`Unmapped special ID: ${spec.id}`);
      continue;
    }
    const entry = SPECIALS_BY_ASSET_KEY.get(assetKey);
    if (!entry) {
      errors.push(`Manifest missing special assetKey: ${assetKey}`);
      continue;
    }
    if (spec.titleVi !== entry.displayName) {
      errors.push(`Special name mismatch for ${spec.id}: "${spec.titleVi}" vs "${entry.displayName}"`);
    }
    specialRows.push({
      projectId: spec.id,
      assetKey,
      projectTitleVi: spec.titleVi,
      manifestDisplayName: entry.displayName,
      asset: entry.asset,
      lockedAsset: entry.lockedAsset,
    });
  }

  const lockedAssets = Object.values(manifest.groups).map(g => g.lockedAsset);

  if (chainRows.length !== 12) errors.push(`Expected 12 chains, got ${chainRows.length}`);
  const totalLevels = chainRows.reduce((acc, r) => acc + r.levelAssets.length, 0);
  if (totalLevels !== 68) errors.push(`Expected 68 level assets, got ${totalLevels}`);
  if (specialRows.length !== 11) errors.push(`Expected 11 special badges, got ${specialRows.length}`);
  if (lockedAssets.length !== 5) errors.push(`Expected 5 locked assets, got ${lockedAssets.length}`);

  return {
    valid: errors.length === 0,
    errors,
    chainRows,
    specialRows,
    lockedAssets,
  };
}
