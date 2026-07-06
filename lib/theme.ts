// lib/theme.ts
// Single source of truth for Nuri's visual system.
// Rule: never hardcode colors / radii / accents in a screen — import from here.

// ─────────────────────────────────────────────────────────────────────────────
// Per-artist accent — ONE pastel accent per group, never saturated.
// `accentSoft` is the ~14% fill used for chips, glows, pattern ribbons.
// Keys are lowercased group ids — must match real `groups.id` values.
// ─────────────────────────────────────────────────────────────────────────────
export type GroupAccent = { accent: string; accentSoft: string };

export const accents: Record<string, GroupAccent> = {
  bts: { accent: '#B79CFF', accentSoft: 'rgba(183,156,255,0.14)' },
  blackpink: { accent: '#F6A7C8', accentSoft: 'rgba(246,167,200,0.15)' },
  newjeans: { accent: '#9EDCFF', accentSoft: 'rgba(158,220,255,0.15)' },
  ive: { accent: '#C8B8FF', accentSoft: 'rgba(200,184,255,0.14)' },
  lesserafim: { accent: '#FFCAA8', accentSoft: 'rgba(255,202,168,0.14)' },
  aespa: { accent: '#98F0D3', accentSoft: 'rgba(152,240,211,0.14)' },
};

export const FALLBACK_ACCENT: GroupAccent = accents.bts;
export const onAccent = '#1A1430';

/** Resolve a group's accent, falling back to BTS purple for unknown/missing ids.
 *  Lessons + per-video thumbnails use this so each item shows ITS OWN group colour. */
export function accentFor(groupId?: string | null): GroupAccent {
  if (!groupId) return FALLBACK_ACCENT;
  return accents[groupId.toLowerCase()] ?? FALLBACK_ACCENT;
}

// ─────────────────────────────────────────────────────────────────────────────
// Daily accent rotation — deterministic, per LOCAL day, no server/storage.
// index = dayOfYear % groupCount. Rolls at local midnight (well, at next app
// launch after midnight, since it's computed once at module load).
// ─────────────────────────────────────────────────────────────────────────────
export function dayOfYear(d: Date = new Date()): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86_400_000);
}

export function dailyAccentIndex(groupCount: number, d: Date = new Date()): number {
  if (groupCount <= 0) return 0;
  return dayOfYear(d) % groupCount;
}

// ── App-wide daily accent ──────────────────────────────────────────────────
// The whole app's chrome (buttons, kickers, chips, streak, borders) wears the
// colour of whichever group "owns" today. ADD A GROUP ID HERE when its content
// goes live and it will join the rotation — keep this in the same order as your
// `groups.sort_order` so the chrome colour matches Home's Featured pick.
export const ROTATION_GROUPS = ['bts']; // e.g. ['bts', 'blackpink', 'newjeans']

const dailyGroupId = ROTATION_GROUPS[dailyAccentIndex(ROTATION_GROUPS.length)];
export const dailyAccent = accentFor(dailyGroupId).accent;
export const dailyAccentSoft = accentFor(dailyGroupId).accentSoft;
export const dailyGroup = dailyGroupId;

// ─────────────────────────────────────────────────────────────────────────────
// Core palette. `accent` / `accentSoft` are TODAY'S accent, so every screen that
// uses colors.accent recolours automatically once a 2nd group joins ROTATION_GROUPS.
// ─────────────────────────────────────────────────────────────────────────────
export const colors = {
  bg: '#0E0E10',
  card: '#18181B',
  card2: '#232329',
  text: '#FFFFFF',
  text2: '#B8B8C2',
  divider: '#2D2D34',

  good: '#7BE0A6',
  goodSoft: 'rgba(123,224,166,0.14)',
  attribution: '#6A6A76',

  accent: dailyAccent,
  accentSoft: dailyAccentSoft,
};

export const radius = { sm: 12, md: 14, card: 18, lg: 24, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

export const font = {
  family: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  weight: { regular: '400', medium: '500', semibold: '600', bold: '700' },
} as const;

export const theme = { colors, radius, spacing, font } as const;