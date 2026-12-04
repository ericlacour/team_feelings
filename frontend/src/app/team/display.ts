/**
 * Calculs d'affichage des résultats, repris de `web/app.js` (design D3) : moyenne à une décimale,
 * humeur, couleurs, jauge, tendance, jetons et votants. Fonctions pures, testées seules.
 */
import { SprintResults } from '../api/models';
import { MESSAGES } from '../messages.fr';

/** Nombre de votes à partir duquel les résultats d'un sprint sont visibles. */
export const ANONYMITY_MIN = 3;
export const SCALE_MIN = 3;
export const SCALE_MAX = 10;
export const NAME_MAX = 40;
export const SPRINT_LABEL_MAX = 30;
export const COMMENT_MAX = 200;

/** « 3,8 » : une décimale, virgule. */
export const formatAverage = (value: number): string =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Position de la moyenne sur l'échelle, de 0 (1) à 1 (X). */
export const position = (average: number, scale: number): number => (average - 1) / (scale - 1);

const MOODS: readonly (readonly [number, string])[] = [
  [0.2, 'Sprint difficile'],
  [0.4, 'Mitigé'],
  [0.6, 'Correct'],
  [0.8, 'Bonne humeur'],
  [Infinity, 'Excellent'],
];

export const moodWord = (t: number): string => MOODS.find(([max]) => t < max)![1];

/** Rampe rouge → orange → ambre → vert, interpolée en teinte (TSL). */
const RAMP = [
  [2, 72, 50],
  [30, 82, 52],
  [44, 82, 50],
  [150, 50, 38],
] as const;

export function rampHsl(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(x));
  const u = x - i;
  return RAMP[i].map((value, j) => value + (RAMP[i + 1][j] - value) * u) as [
    number,
    number,
    number,
  ];
}

export function moodColor(t: number, alpha = 1): string {
  const [h, s, l] = rampHsl(t);
  return `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}% / ${alpha})`;
}

export function moodTextColor(t: number): string {
  const [h, s] = rampHsl(t);
  return `hsl(${h.toFixed(1)} ${s.toFixed(1)}% 28%)`;
}

/** Jauge : demi-cercle de centre (86, 88) et de rayon 72, de 1 (à gauche) à X (à droite). */
export const GAUGE = { cx: 86, cy: 88, r: 72, width: 14 } as const;

export function gaugePoint(t: number): [number, number] {
  const angle = Math.PI * (1 - t);
  return [GAUGE.cx + GAUGE.r * Math.cos(angle), GAUGE.cy - GAUGE.r * Math.sin(angle)];
}

export function gaugeArc(t0: number, t1: number): string {
  const [x0, y0] = gaugePoint(t0);
  const [x1, y1] = gaugePoint(t1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${GAUGE.r} ${GAUGE.r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export interface GaugeSegment {
  readonly track: string;
  readonly trackColor: string;
  readonly fill: string | null;
  readonly fillColor: string;
}

/** Segments de la jauge (un par intervalle entre deux notes), remplis jusqu'à `value`. */
export function gaugeSegments(scale: number, value: number): GaugeSegment[] {
  const t = position(value, scale);
  const gap = 0.006;
  const segments: GaugeSegment[] = [];
  for (let i = 0; i < scale - 1; i++) {
    const t0 = i / (scale - 1) + gap;
    const t1 = (i + 1) / (scale - 1) - gap;
    const middle = (i + 0.5) / (scale - 1);
    segments.push({
      track: gaugeArc(t0, t1),
      trackColor: moodColor(middle, 0.22),
      fill: t > t0 ? gaugeArc(t0, Math.min(t1, t)) : null,
      fillColor: moodColor(middle),
    });
  }
  return segments;
}

/** Visage dont la bouche sourit plus ou moins selon `t`. */
export function moodFace(t: number) {
  const k = (t - 0.5) * 2;
  const mouthY = 64 - k * 4;
  return {
    color: moodColor(t),
    eyeHeight: 7 - Math.max(0, k) * 2,
    mouth: `M30 ${mouthY} Q50 ${64 + k * 18} 70 ${mouthY}`,
  };
}

export type TrendDirection = 'hausse' | 'baisse' | 'stable';

export interface Trend {
  readonly direction: TrendDirection;
  readonly text: string;
  readonly title: string;
  readonly label: string;
}

/**
 * Écart entre les moyennes affichées (arrondies à une décimale avant la soustraction), ou `null`
 * sans sprint précédent chiffré ou sans moyenne pour le sprint choisi.
 */
export function trend(results: SprintResults): Trend | null {
  const previous = results.previous;
  if (!previous || previous.average === null || results.average === null) return null;
  const delta = (Math.round(results.average * 10) - Math.round(previous.average * 10)) / 10;
  const direction: TrendDirection = delta > 0 ? 'hausse' : delta < 0 ? 'baisse' : 'stable';
  const text =
    delta > 0
      ? `▲ +${formatAverage(delta)}`
      : delta < 0
        ? `▼ −${formatAverage(-delta)}`
        : '= stable';
  const title = `par rapport à ${previous.label} (${formatAverage(previous.average)})`;
  const head =
    direction === 'stable'
      ? 'Stable'
      : `${direction === 'hausse' ? 'Hausse' : 'Baisse'} de ${formatAverage(Math.abs(delta))}`;
  return { direction, text, title, label: `${head} ${title}` };
}

/** Au-delà de 5 votes sur une note, 4 jetons et « +n ». */
export const TOKENS_MAX = 5;

export interface TokenColumn {
  readonly note: number;
  readonly label: string;
  readonly tokens: readonly { readonly color: string; readonly delay: string }[];
  readonly more: string | null;
}

export function tokenColumns(distribution: readonly number[]): TokenColumn[] {
  const scale = distribution.length;
  return distribution.map((count, index) => {
    const t = index / (scale - 1);
    const shown = count > TOKENS_MAX ? TOKENS_MAX - 1 : count;
    return {
      note: index + 1,
      label: MESSAGES.results.tokenLabel(index + 1, count),
      tokens: Array.from({ length: shown }, (_, k) => ({
        color: moodColor(t),
        delay: `${index * 40 + k * 60}ms`,
      })),
      more: count > shown ? `+${count - shown}` : null,
    };
  });
}

/** Environ deux lignes en 12 px dans la carte. */
export const VOTERS_MAX_CHARS = 110;

/** Votants (jamais leurs notes) : deux lignes au plus, le reste résumé par « et N autres ». */
export function votersText(voters: readonly string[]): { text: string; title: string } {
  const shown: string[] = [];
  let length = 0;
  for (const pseudo of voters) {
    if (shown.length && length + pseudo.length + 2 > VOTERS_MAX_CHARS) break;
    shown.push(pseudo);
    length += pseudo.length + 2;
  }
  const others = voters.length - shown.length;
  return {
    text: MESSAGES.results.voters(shown, others),
    title: others ? voters.join(', ') : '',
  };
}

/** États exclusifs du bloc Résultats. */
export type ResultsState = 'vide' | 'en-cours' | 'insuffisant' | 'resultats';

export function resultsState(results: SprintResults): ResultsState {
  if (results.votes === 0) return 'vide';
  if (!results.closed) return 'en-cours';
  return results.masked || results.average === null ? 'insuffisant' : 'resultats';
}
