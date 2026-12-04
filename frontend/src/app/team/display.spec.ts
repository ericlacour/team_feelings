import { describe, expect, it } from 'vitest';

import { SprintResults } from '../api/models';
import {
  formatAverage,
  gaugePoint,
  gaugeSegments,
  moodColor,
  moodFace,
  moodTextColor,
  moodWord,
  position,
  rampHsl,
  resultsState,
  tokenColumns,
  trend,
  votersText,
} from './display';

const results = (over: Partial<SprintResults>): SprintResults => ({
  sprintId: 12,
  label: 'Sprint 2',
  scale: 10,
  closed: true,
  votes: 4,
  average: 7.5,
  distribution: [0, 0, 0, 0, 1, 1, 1, 1, 0, 0],
  voters: ['alice', 'Bob', 'Carole', 'Dan'],
  convertedCount: 0,
  masked: false,
  missing: 0,
  previous: null,
  ...over,
});

describe('Affichage des résultats (spec resultats-sprint)', () => {
  it('moyenne à une décimale avec une virgule', () => {
    expect(formatAverage(4)).toBe('4,0');
    expect(formatAverage(11 / 3)).toBe('3,7');
    expect(formatAverage(3.25)).toBe('3,3');
  });

  it.each([
    [7.5, 10, 'Bonne humeur'],
    [1.5, 5, 'Sprint difficile'],
    [2.2, 5, 'Mitigé'],
    [3, 5, 'Correct'],
    [5, 5, 'Excellent'],
  ])('humeur : %s sur %s → « %s »', (average, scale, word) => {
    expect(moodWord(position(average, scale))).toBe(word);
  });

  it('rampe de couleurs bornée, du rouge au vert', () => {
    expect(rampHsl(-1)).toEqual([2, 72, 50]);
    expect(rampHsl(2)).toEqual([150, 50, 38]);
    expect(moodColor(0, 0.5)).toBe('hsl(2.0 72.0% 50.0% / 0.5)');
    expect(moodTextColor(1)).toBe('hsl(150.0 50.0% 28%)');
  });

  it('Jauge remplie jusqu’à 7,5 sur 10 : segments pleins jusqu’à la moyenne', () => {
    const segments = gaugeSegments(10, 7.5);
    expect(segments).toHaveLength(9);
    expect(segments.filter((s) => s.fill)).toHaveLength(7);
    expect(gaugePoint(0)[0]).toBeCloseTo(14);
    expect(gaugePoint(0)[1]).toBeCloseTo(88);
    expect(gaugePoint(1)[0]).toBeCloseTo(158);
  });

  it('visage plus ou moins souriant', () => {
    expect(moodFace(1).eyeHeight).toBe(5);
    expect(moodFace(0).mouth).toBe('M30 68 Q50 46 70 68');
  });

  it('Hausse : 6,3 puis 7,5 → « ▲ +1,2 », libellé accessible avec le sprint précédent', () => {
    expect(trend(results({ previous: { label: 'Sprint 1', average: 6.3 } }))).toEqual({
      direction: 'hausse',
      text: '▲ +1,2',
      title: 'par rapport à Sprint 1 (6,3)',
      label: 'Hausse de 1,2 par rapport à Sprint 1 (6,3)',
    });
  });

  it('Écart calculé sur les moyennes affichées : 6,25 puis 8,0 → « ▲ +1,7 »', () => {
    expect(trend(results({ average: 8, previous: { label: 'S', average: 6.25 } }))?.text).toBe(
      '▲ +1,7',
    );
  });

  it('Baisse et stable', () => {
    const down = trend(results({ average: 6, previous: { label: 'S', average: 7.2 } }))!;
    expect(down.text).toBe('▼ −1,2');
    expect(down.label).toBe('Baisse de 1,2 par rapport à S (7,2)');
    const flat = trend(results({ average: 7.04, previous: { label: 'S', average: 6.96 } }))!;
    expect(flat.text).toBe('= stable');
    expect(flat.label).toBe('Stable par rapport à S (7,0)');
  });

  it('Premier sprint, sprint précédent sans moyenne, sprint choisi sans moyenne : pas de tendance', () => {
    expect(trend(results({ previous: null }))).toBeNull();
    expect(trend(results({ previous: { label: 'S', average: null } }))).toBeNull();
    expect(trend(results({ average: null, previous: { label: 'S', average: 5 } }))).toBeNull();
  });

  it('Pile de jetons : 6 votes sur la note 6 → 4 jetons et « +2 », texte accessible', () => {
    const columns = tokenColumns([0, 0, 0, 0, 0, 6, 1]);
    expect(columns[5].tokens).toHaveLength(4);
    expect(columns[5].more).toBe('+2');
    expect(columns[5].label).toBe('note 6 : 6 votes');
    expect(columns[6].label).toBe('note 7 : 1 vote');
    expect(columns[0].tokens).toHaveLength(0);
    expect(columns[6].tokens[0].delay).toBe('240ms');
  });

  it('Votants : liste complète, ou deux lignes et « et N autres »', () => {
    expect(votersText(['alice', 'Bob', 'Carole'])).toEqual({
      text: 'Ont voté : alice, Bob, Carole',
      title: '',
    });
    const many = Array.from({ length: 30 }, (_, i) => `Membre${i}`);
    const long = votersText(many);
    expect(long.text).toMatch(/ et \d+ autres$/);
    expect(long.title).toBe(many.join(', '));
  });

  it('états exclusifs : aucun vote, ouvert, sous le seuil, résultats', () => {
    expect(resultsState(results({ votes: 0 }))).toBe('vide');
    expect(resultsState(results({ closed: false, average: null }))).toBe('en-cours');
    expect(resultsState(results({ masked: true, average: null }))).toBe('insuffisant');
    expect(resultsState(results({}))).toBe('resultats');
  });
});
