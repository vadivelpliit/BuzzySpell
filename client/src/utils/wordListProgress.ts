import { THIRD_GRADE_WORDS } from '../data/thirdGradeWords';

export type MasteryStage = 'new' | 'learning' | 'practicing' | 'mastered';

export interface WordProgress {
  seen: boolean;
  learnCorrect: number;
  practiceCorrect: number;
  beeCorrectStreak: number;
  beeCorrectTotal: number;
  misses: number;
  lastPracticed: string | null;
}

export type WordListProgressMap = Record<string, WordProgress>;

const STORAGE_PREFIX = 'thirdGradeWordProgress:';

export function emptyWordProgress(): WordProgress {
  return {
    seen: false,
    learnCorrect: 0,
    practiceCorrect: 0,
    beeCorrectStreak: 0,
    beeCorrectTotal: 0,
    misses: 0,
    lastPracticed: null,
  };
}

export function loadWordListProgress(userId: number): WordListProgressMap {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return seedProgress();
    const parsed = JSON.parse(raw) as WordListProgressMap;
    const seeded = seedProgress();
    for (const word of THIRD_GRADE_WORDS) {
      seeded[word.word] = { ...emptyWordProgress(), ...parsed[word.word] };
    }
    return seeded;
  } catch {
    return seedProgress();
  }
}

export function saveWordListProgress(userId: number, progress: WordListProgressMap): void {
  localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(progress));
}

export function seedProgress(): WordListProgressMap {
  const map: WordListProgressMap = {};
  for (const word of THIRD_GRADE_WORDS) {
    map[word.word] = emptyWordProgress();
  }
  return map;
}

export function getMasteryStage(progress: WordProgress): MasteryStage {
  if (progress.beeCorrectStreak >= 2 && progress.beeCorrectTotal >= 2) return 'mastered';
  if (progress.practiceCorrect > 0 || progress.beeCorrectTotal > 0) return 'practicing';
  if (progress.learnCorrect > 0 || progress.seen) return 'learning';
  return 'new';
}

export function isMastered(progress: WordProgress): boolean {
  return getMasteryStage(progress) === 'mastered';
}

export function countByStage(progress: WordListProgressMap): Record<MasteryStage, number> {
  const counts: Record<MasteryStage, number> = {
    new: 0,
    learning: 0,
    practicing: 0,
    mastered: 0,
  };
  for (const word of THIRD_GRADE_WORDS) {
    counts[getMasteryStage(progress[word.word] ?? emptyWordProgress())] += 1;
  }
  return counts;
}

export function applyLearnResult(progress: WordProgress, correct: boolean): WordProgress {
  return {
    ...progress,
    seen: true,
    learnCorrect: correct ? progress.learnCorrect + 1 : progress.learnCorrect,
    misses: correct ? progress.misses : progress.misses + 1,
    lastPracticed: new Date().toISOString(),
  };
}

export function applyPracticeResult(progress: WordProgress, correct: boolean): WordProgress {
  return {
    ...progress,
    seen: true,
    practiceCorrect: correct ? progress.practiceCorrect + 1 : progress.practiceCorrect,
    misses: correct ? progress.misses : progress.misses + 1,
    lastPracticed: new Date().toISOString(),
  };
}

export function applyBeeResult(progress: WordProgress, correct: boolean): WordProgress {
  return {
    ...progress,
    seen: true,
    beeCorrectStreak: correct ? progress.beeCorrectStreak + 1 : 0,
    beeCorrectTotal: correct ? progress.beeCorrectTotal + 1 : progress.beeCorrectTotal,
    misses: correct ? progress.misses : progress.misses + 1,
    lastPracticed: new Date().toISOString(),
  };
}

export function pickPracticeWords(
  progress: WordListProgressMap,
  pool: string[],
  count: number
): string[] {
  const ranked = [...pool].sort((a, b) => {
    const pa = progress[a] ?? emptyWordProgress();
    const pb = progress[b] ?? emptyWordProgress();
    const aMastered = isMastered(pa) ? 1 : 0;
    const bMastered = isMastered(pb) ? 1 : 0;
    if (aMastered !== bMastered) return aMastered - bMastered;
    if (pa.beeCorrectStreak !== pb.beeCorrectStreak) return pa.beeCorrectStreak - pb.beeCorrectStreak;
    if (pa.misses !== pb.misses) return pb.misses - pa.misses;
    const aTime = pa.lastPracticed ? Date.parse(pa.lastPracticed) : 0;
    const bTime = pb.lastPracticed ? Date.parse(pb.lastPracticed) : 0;
    return aTime - bTime;
  });
  return ranked.slice(0, Math.min(count, ranked.length));
}
