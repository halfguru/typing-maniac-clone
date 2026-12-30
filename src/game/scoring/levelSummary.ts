export interface LevelSummary {
  accuracy: number;
  accuracyBonus: number;
  perfectBonus: number;
  total: number;
}

export interface LevelSummaryInput {
  correctCount: number;
  wrongSubmitCount: number;
  lostCount: number;
  level: number;
  wordLengthMean: number;
  wordsToLevelUp: number;
}

/**
 * Mirrors the original `ModeloPuntaje` level summary:
 * accuracy = floor(100 * correct / (correct + wrong + lost));
 * perfectRaw = 10 * (6 * wordLengthMean + 2 * level) * wordsToLevelUp;
 * accuracyBonus = floor(accuracy * perfectRaw / 100);
 * perfectBonus = perfectRaw only when accuracy is 100%.
 */
export function computeLevelSummary(input: LevelSummaryInput): LevelSummary {
  const totalWords = input.correctCount + input.wrongSubmitCount + input.lostCount;
  const accuracy = totalWords === 0 ? 0 : Math.trunc((100 * input.correctCount) / totalWords);
  const perfectRaw = 10 * (6 * input.wordLengthMean + 2 * input.level) * input.wordsToLevelUp;
  const accuracyBonus = Math.trunc((accuracy * perfectRaw) / 100);
  const perfectBonus = accuracy === 100 ? perfectRaw : 0;
  return {
    accuracy,
    accuracyBonus,
    perfectBonus,
    total: accuracyBonus + perfectBonus,
  };
}
