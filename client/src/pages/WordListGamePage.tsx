import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import { useRewards } from '../contexts/RewardsContext';
import CoinBadge from '../components/Rewards/CoinBadge';
import { RoundReward } from '../utils/coinWallet';
import {
  HIVE_TITLES,
  THIRD_GRADE_WORDS,
  StudyWord,
  getWordByText,
  wordsForHive,
} from '../data/thirdGradeWords';
import speechService from '../utils/speechService';
import {
  WordListProgressMap,
  applyBeeResult,
  applyLearnResult,
  applyPracticeResult,
  countByStage,
  emptyWordProgress,
  getMasteryStage,
  isMastered,
  loadWordListProgress,
  pickPracticeWords,
  saveWordListProgress,
} from '../utils/wordListProgress';
import { queueGameStateSave } from '../utils/gameStateSync';

type Screen = 'hub' | 'play' | 'summary';
type GameMode = 'learn' | 'practice' | 'bee' | 'championship';
type PracticeKind = 'scramble' | 'missing' | 'spell';
type PlayPhase = 'study' | 'guess' | 'retry' | 'correct';

interface SessionResult {
  word: string;
  firstTry: boolean;
}

const MODE_COPY: Record<GameMode, { title: string; subtitle: string; emoji: string }> = {
  learn: {
    title: 'Look, Cover, Spell',
    subtitle: 'See the word, hide it, then write it from memory.',
    emoji: '👀',
  },
  practice: {
    title: 'Honey Quest',
    subtitle: 'Unscramble, fill letters, and spell the next words that need work.',
    emoji: '🍯',
  },
  bee: {
    title: 'Spelling Bee Stage',
    subtitle: 'Hear the word, then spell it with no letters showing.',
    emoji: '🎤',
  },
  championship: {
    title: 'Clear the List',
    subtitle: 'Spell all 50 words from hearing. Two clean bee wins master a word.',
    emoji: '👑',
  },
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z]/g, '');
}

function missingPattern(word: string): string[] {
  return word.split('').map((letter, index) => {
    if (index === 0 || index === word.length - 1) return letter;
    return index % 2 === 0 ? letter : '_';
  });
}

async function speakSafe(text: string, rate = 0.85): Promise<boolean> {
  try {
    await speechService.speak(text, { rate, pitch: 1.05 });
    return true;
  } catch {
    return false;
  }
}

async function speakBeeWord(word: StudyWord): Promise<boolean> {
  const spoken = word.spokenAs ?? word.word;
  const first = await speakSafe(`The word is ${spoken}.`);
  const meaning = await speakSafe(word.definition, 0.9);
  const example = await speakSafe(word.sentence, 0.9);
  const again = await speakSafe(`${spoken}.`);
  return first && meaning && example && again;
}

export default function WordListGamePage() {
  const navigate = useNavigate();
  const { currentUser } = useUser();
  const { wallet, awardRound } = useRewards();
  const inputRef = useRef<HTMLInputElement>(null);

  const [progress, setProgress] = useState<WordListProgressMap>({});
  const [screen, setScreen] = useState<Screen>('hub');
  const [mode, setMode] = useState<GameMode>('learn');
  const [queue, setQueue] = useState<StudyWord[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<PlayPhase>('study');
  const [practiceKind, setPracticeKind] = useState<PracticeKind>('spell');
  const [typed, setTyped] = useState('');
  const [built, setBuilt] = useState<string[]>([]);
  const [tiles, setTiles] = useState<string[]>([]);
  const [usedTiles, setUsedTiles] = useState<number[]>([]);
  const [firstTry, setFirstTry] = useState(true);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [roundReward, setRoundReward] = useState<RoundReward | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    setProgress(loadWordListProgress(currentUser.id));
  }, [currentUser]);

  const currentWord = queue[index];
  const stageCounts = useMemo(() => countByStage(progress), [progress]);
  const masteredCount = stageCounts.mastered;
  const trickyWords = THIRD_GRADE_WORDS.filter((word) => !isMastered(progress[word.word] ?? emptyWordProgress()));

  const persist = (next: WordListProgressMap) => {
    setProgress(next);
    if (currentUser) {
      saveWordListProgress(currentUser.id, next);
      queueGameStateSave(currentUser.id);
    }
  };

  const resetRoundUi = (word: StudyWord, nextMode: GameMode, nextKind: PracticeKind) => {
    setTyped('');
    setBuilt([]);
    setUsedTiles([]);
    setFirstTry(true);
    setStatusMessage('');
    if (nextMode === 'learn') {
      setPhase('study');
    } else {
      setPhase('guess');
    }
    if (nextKind === 'scramble') {
      setTiles(shuffle(word.word.split('')));
    }
  };

  const startSession = (nextMode: GameMode, words: StudyWord[]) => {
    if (words.length === 0) return;
    speechService.unlock();
    const firstKind: PracticeKind = nextMode === 'practice' ? 'scramble' : 'spell';
    setMode(nextMode);
    setQueue(words);
    setIndex(0);
    setResults([]);
    setPracticeKind(firstKind);
    setRoundReward(null);
    resetRoundUi(words[0], nextMode, firstKind);
    setScreen('play');
  };

  const startLearnHive = (hive: 1 | 2 | 3 | 4 | 5) => {
    startSession('learn', wordsForHive(hive));
  };

  const startPractice = () => {
    const pool = (trickyWords.length > 0 ? trickyWords : THIRD_GRADE_WORDS).map((word) => word.word);
    const picked = pickPracticeWords(progress, pool, 10)
      .map((word) => getWordByText(word))
      .filter((word): word is StudyWord => Boolean(word));
    startSession('practice', picked);
  };

  const startBee = (allWords = false) => {
    const source = allWords
      ? THIRD_GRADE_WORDS
      : (trickyWords.length > 0 ? trickyWords : THIRD_GRADE_WORDS);
    const picked = allWords
      ? shuffle(source)
      : pickPracticeWords(progress, source.map((word) => word.word), 10)
          .map((word) => getWordByText(word))
          .filter((word): word is StudyWord => Boolean(word));
    startSession(allWords ? 'championship' : 'bee', picked);
  };

  const reportSpeechResult = (ok: boolean) => {
    if (!ok) {
      setStatusMessage('Sound did not play. Turn up the volume, then tap Hear the word again.');
    }
  };

  const hearCurrent = async (beeStyle = false) => {
    if (!currentWord) return;
    speechService.unlock();
    setSpeaking(true);
    const ok = beeStyle || mode === 'bee' || mode === 'championship'
      ? await speakBeeWord(currentWord)
      : await speakSafe(currentWord.spokenAs ?? currentWord.word);
    setSpeaking(false);
    reportSpeechResult(ok);
  };

  const hearMeaning = async () => {
    if (!currentWord) return;
    speechService.unlock();
    setSpeaking(true);
    const ok = await speakSafe(currentWord.definition, 0.9);
    setSpeaking(false);
    reportSpeechResult(ok);
  };

  const hearExample = async () => {
    if (!currentWord) return;
    speechService.unlock();
    setSpeaking(true);
    const ok = await speakSafe(currentWord.sentence, 0.9);
    setSpeaking(false);
    reportSpeechResult(ok);
  };

  const hearTrick = async () => {
    if (!currentWord) return;
    speechService.unlock();
    setSpeaking(true);
    const ok = await speakSafe(currentWord.trick, 0.9);
    setSpeaking(false);
    reportSpeechResult(ok);
  };

  useEffect(() => {
    if (screen !== 'play' || !currentWord) return;
    const beeStyle = mode === 'bee' || mode === 'championship' || phase === 'guess';
    void hearCurrent(beeStyle && mode !== 'learn');
    window.setTimeout(() => inputRef.current?.focus(), 50);
    // Speak when a new word or guess phase begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, currentWord?.word, phase, mode]);

  const markProgress = (word: string, correct: boolean, playMode: GameMode) => {
    const current = progress[word] ?? emptyWordProgress();
    let updated = current;
    if (playMode === 'learn') updated = applyLearnResult(current, correct);
    else if (playMode === 'practice') updated = applyPracticeResult(current, correct);
    else updated = applyBeeResult(current, correct);
    persist({ ...progress, [word]: updated });
  };

  const goNext = (wasFirstTry: boolean) => {
    if (!currentWord) return;
    const nextResults = [...results, { word: currentWord.word, firstTry: wasFirstTry }];
    setResults(nextResults);
    if (index >= queue.length - 1) {
      const firstTryCount = nextResults.filter((item) => item.firstTry).length;
      setRoundReward(awardRound(firstTryCount, nextResults.length, mode === 'championship'));
      setScreen('summary');
      return;
    }
    const nextIndex = index + 1;
    const nextWord = queue[nextIndex];
    const nextKind: PracticeKind =
      mode === 'practice'
        ? (['scramble', 'missing', 'spell'] as PracticeKind[])[nextIndex % 3]
        : 'spell';
    setIndex(nextIndex);
    setPracticeKind(nextKind);
    resetRoundUi(nextWord, mode, nextKind);
  };

  const handleCorrect = () => {
    if (!currentWord) return;
    markProgress(currentWord.word, firstTry, mode);
    setPhase('correct');
    setStatusMessage(firstTry ? 'You spelled it!' : 'You got it after another look.');
    void speakSafe('Yes!');
  };

  const handleWrong = () => {
    if (!currentWord) return;
    if (firstTry) markProgress(currentWord.word, false, mode);
    setFirstTry(false);
    setPhase('retry');
    setTyped('');
    setBuilt([]);
    setUsedTiles([]);
    setStatusMessage('Look at the letters, then spell it once more.');
    void speakSafe(currentWord.word);
  };

  const checkAnswer = (answer: string) => {
    if (!currentWord) return;
    if (normalize(answer) === currentWord.word) {
      if (phase === 'retry') {
        setPhase('correct');
        setStatusMessage('Now those letters are in the right order.');
        return;
      }
      handleCorrect();
    } else if (phase === 'retry') {
      setStatusMessage('Copy each letter carefully.');
      setTyped('');
      setBuilt([]);
      setUsedTiles([]);
    } else {
      handleWrong();
    }
  };

  const submitTyped = (event: FormEvent) => {
    event.preventDefault();
    if (!typed.trim()) return;
    checkAnswer(typed);
  };

  const addTile = (letter: string, tileIndex: number) => {
    if (usedTiles.includes(tileIndex) || phase === 'correct') return;
    const nextBuilt = [...built, letter];
    const nextUsed = [...usedTiles, tileIndex];
    setBuilt(nextBuilt);
    setUsedTiles(nextUsed);
    if (nextBuilt.length === currentWord.word.length) {
      checkAnswer(nextBuilt.join(''));
    }
  };

  const undoTile = () => {
    if (built.length === 0) return;
    setBuilt(built.slice(0, -1));
    setUsedTiles(usedTiles.slice(0, -1));
  };

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <button onClick={() => navigate('/users')} className="btn-primary">
          Select a student first
        </button>
      </div>
    );
  }

  if (screen === 'hub') {
    return (
      <div className="min-h-screen p-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-5xl mb-2">🐝</p>
            <h1 className="text-4xl md:text-5xl font-bold text-bee-orange mb-3">
              3rd Grade Spelling Game
            </h1>
            <p className="text-xl text-gray-700 max-w-3xl mx-auto">
              Spell every word on the class list until it is clear. A word is mastered after two
              correct spelling-bee tries in a row.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <CoinBadge coins={wallet.coins} size="large" />
              <button
                onClick={() => {
                  speechService.unlock();
                  void speakSafe('Sound is on. Let’s spell!');
                }}
                className="btn-secondary"
              >
                🔊 Turn on sound
              </button>
              <button onClick={() => navigate('/bee-house')} className="btn-primary">
                Visit Bee House
              </button>
            </div>
          </div>

          <div className="card mb-6 bg-gradient-to-br from-hive-light to-hive-medium">
            <div className="flex flex-col gap-4 mb-4">
              <div>
                <p className="text-lg text-gray-700">Mastered words</p>
                <p className="text-4xl font-bold text-bee-orange">
                  {masteredCount} / {THIRD_GRADE_WORDS.length}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <StagePill label="New" value={stageCounts.new} color="bg-gray-200" />
                <StagePill label="Learning" value={stageCounts.learning} color="bg-blue-200" />
                <StagePill label="Practice" value={stageCounts.practicing} color="bg-yellow-200" />
                <StagePill label="Mastered" value={stageCounts.mastered} color="bg-green-200" />
              </div>
            </div>
            <div className="w-full h-4 bg-white rounded-full overflow-hidden">
              <div
                className="h-full bg-bee-gold transition-all"
                style={{ width: `${(masteredCount / THIRD_GRADE_WORDS.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-8">
            <ModeCard
              emoji="👀"
              title="Look, Cover, Spell"
              text="Study a honeycomb of 10 words. See it, hide it, then write it."
              onClick={() => startLearnHive(1)}
              extra={
                <div className="flex flex-wrap gap-2 mt-4">
                  {([1, 2, 3, 4, 5] as const).map((hive) => (
                    <button
                      key={hive}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        startLearnHive(hive);
                      }}
                      className="px-3 py-2 rounded-full bg-white/80 text-gray-900 font-bold"
                    >
                      {HIVE_TITLES[hive]}
                    </button>
                  ))}
                </div>
              }
            />
            <ModeCard
              emoji="🍯"
              title="Honey Quest"
              text="A 10-word game that picks the words that still need practice."
              onClick={startPractice}
            />
            <ModeCard
              emoji="🎤"
              title="Spelling Bee Stage"
              text="Hear the word, meaning, and example, then spell it from memory."
              onClick={() => startBee(false)}
            />
            <ModeCard
              emoji="👑"
              title="Clear the List"
              text="Championship round: all 50 words, audio only."
              onClick={() => startBee(true)}
            />
          </div>

          <div className="card mb-6">
            <h2 className="text-2xl font-bold text-bee-orange mb-4">Word map</h2>
            <p className="text-gray-600 mb-4">
              Tap a word to practice it. Green means mastered.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {THIRD_GRADE_WORDS.map((word) => {
                const stage = getMasteryStage(progress[word.word] ?? emptyWordProgress());
                return (
                  <button
                    key={word.word}
                    onClick={() => startSession('bee', [word])}
                    className={`rounded-xl px-2 py-3 font-bold text-sm sm:text-base ${stageClass(stage)}`}
                  >
                    {word.word}
                  </button>
                );
              })}
            </div>
          </div>

          {trickyWords.length > 0 && (
            <div className="card mb-6">
              <h2 className="text-2xl font-bold text-bee-orange mb-2">Still practicing</h2>
              <p className="text-lg text-gray-700 break-words">
                {trickyWords.map((word) => word.word).join(', ')}
              </p>
            </div>
          )}

          <button onClick={() => navigate('/')} className="btn-secondary w-full">
            ← Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'summary') {
    const firstTryCount = results.filter((item) => item.firstTry).length;
    const stillNeed = queue.filter((word) => !isMastered(progress[word.word] ?? emptyWordProgress()));
    return (
      <div className="min-h-screen p-4 flex items-center justify-center">
        <div className="card max-w-2xl w-full text-center">
          <p className="text-6xl mb-4">{masteredCount === 50 ? '👑' : '🌟'}</p>
          <h1 className="text-4xl font-bold text-bee-orange mb-4">Round complete</h1>
          <p className="text-2xl mb-2">
            First-try spellings: {firstTryCount} / {results.length}
          </p>
          <p className="text-xl text-gray-700 mb-4">
            Mastered so far: {masteredCount} / 50
          </p>
          {roundReward && (
            <div className="mb-6 rounded-2xl bg-gradient-to-br from-yellow-100 to-amber-200 p-4 animate-coin-pop">
              <p className="text-5xl mb-2">🪙</p>
              <p className="text-3xl font-bold text-bee-orange">+{roundReward.total} gold coins!</p>
              <p className="text-lg text-gray-700 mt-2">
                Finish bonus {roundReward.base}
                {roundReward.firstTryBonus > 0 ? ` · first tries +${roundReward.firstTryBonus}` : ''}
                {roundReward.finishBonus > 0 ? ` · long round +${roundReward.finishBonus}` : ''}
                {roundReward.championshipBonus > 0 ? ` · championship +${roundReward.championshipBonus}` : ''}
              </p>
              <div className="mt-3 flex justify-center">
                <CoinBadge coins={wallet.coins} />
              </div>
            </div>
          )}
          {stillNeed.length > 0 ? (
            <p className="text-lg mb-6">
              Keep going with: {stillNeed.map((word) => word.word).join(', ')}
            </p>
          ) : (
            <p className="text-xl mb-6">Every word in this round is mastered. Beautiful spelling!</p>
          )}
          <div className="flex flex-col sm:flex-row gap-3">
            <button onClick={() => navigate('/bee-house')} className="btn-primary flex-1">
              Spend coins in Bee House
            </button>
            <button onClick={() => setScreen('hub')} className="btn-secondary flex-1">
              Back to game map
            </button>
          </div>
          <button onClick={startPractice} className="mt-3 w-full px-6 py-3 rounded-full bg-gray-200 font-bold">
            Play another quest
          </button>
        </div>
      </div>
    );
  }

  if (!currentWord) return null;

  const showWord =
    (mode === 'learn' && phase === 'study') ||
    phase === 'retry' ||
    phase === 'correct';
  const canType = phase === 'guess' || phase === 'retry';
  const useScramble = mode === 'practice' && practiceKind === 'scramble' && phase !== 'retry';

  return (
    <div className="min-h-screen p-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <button onClick={() => setScreen('hub')} className="btn-secondary self-start">
            ← Map
          </button>
          <p className="text-xl font-bold text-bee-orange text-center">
            {MODE_COPY[mode].emoji} {MODE_COPY[mode].title}
          </p>
          <p className="text-lg font-bold sm:text-right">
            {index + 1} / {queue.length}
          </p>
        </div>

        <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-bee-yellow"
            style={{ width: `${((index + (phase === 'correct' ? 1 : 0)) / queue.length) * 100}%` }}
          />
        </div>

        <div className="card">
          <p className="text-center text-lg text-gray-600 mb-2">
            {currentWord.partOfSpeech} · {HIVE_TITLES[currentWord.hive]}
          </p>

          {showWord ? (
            <h2 className="text-5xl md:text-6xl font-bold text-center tracking-wide mb-4">
              {currentWord.word}
            </h2>
          ) : (
            <h2 className="text-4xl font-bold text-center text-bee-orange mb-4">
              Spell the word
            </h2>
          )}

          <div className="flex flex-wrap justify-center gap-3 mb-4">
            <button
              onClick={() => void hearCurrent(mode !== 'learn' || phase !== 'study')}
              className="btn-primary text-xl"
              disabled={speaking}
            >
              {speaking ? '🔊 Speaking...' : '🔊 Hear the word'}
            </button>
            <button
              onClick={() => void hearMeaning()}
              className="btn-secondary text-lg"
              disabled={speaking}
            >
              🔊 Hear the meaning
            </button>
            <button
              onClick={() => void hearExample()}
              className="btn-secondary text-lg"
              disabled={speaking}
            >
              🔊 Hear the example
            </button>
            {(phase === 'retry' || phase === 'correct') && (
              <button
                onClick={() => void hearTrick()}
                className="px-6 py-3 rounded-full bg-hive-medium font-bold"
                disabled={speaking}
              >
                🔊 Hear the spelling trick
              </button>
            )}
          </div>
          <p className="text-center text-gray-600 mb-4">
            Meaning and example are audio only, so you spell from listening.
          </p>

          {mode === 'practice' && practiceKind === 'missing' && phase === 'guess' && (
            <p className="text-4xl font-mono tracking-[0.4em] text-center mb-4">
              {missingPattern(currentWord.word).join(' ')}
            </p>
          )}

          {mode === 'learn' && phase === 'study' && (
            <div className="text-center">
              <p className="text-xl mb-4">Look at every letter. Then cover the word and spell it.</p>
              <button
                onClick={() => {
                  setPhase('guess');
                  setTyped('');
                }}
                className="btn-primary text-xl"
              >
                Cover the word
              </button>
            </div>
          )}

          {canType && useScramble && (
            <div>
              <p className="text-center text-xl mb-3">Tap the letters in order.</p>
              <div className="min-h-[64px] flex justify-center gap-2 flex-wrap mb-4">
                {currentWord.word.split('').map((_, letterIndex) => (
                  <span
                    key={letterIndex}
                    className="w-12 h-14 rounded-xl bg-hive-medium flex items-center justify-center text-3xl font-bold"
                  >
                    {built[letterIndex] ?? ''}
                  </span>
                ))}
              </div>
              <div className="flex justify-center gap-2 flex-wrap mb-4">
                {tiles.map((letter, tileIndex) => (
                  <button
                    key={`${letter}-${tileIndex}`}
                    type="button"
                    onClick={() => addTile(letter, tileIndex)}
                    disabled={usedTiles.includes(tileIndex)}
                    className={`w-12 h-14 rounded-xl text-2xl font-bold ${
                      usedTiles.includes(tileIndex)
                        ? 'bg-gray-200 text-gray-400'
                        : 'bg-bee-yellow hover:bg-bee-gold'
                    }`}
                  >
                    {letter}
                  </button>
                ))}
              </div>
              <div className="flex justify-center">
                <button type="button" onClick={undoTile} className="btn-secondary">
                  Undo letter
                </button>
              </div>
            </div>
          )}

          {canType && !useScramble && (
            <form onSubmit={submitTyped} className="space-y-4">
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={phase === 'retry' ? 'Type the word again...' : 'Type the word here...'}
                className="input-field text-center text-3xl"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              <div className="flex flex-wrap justify-center gap-3">
                <button type="submit" className="btn-primary text-xl">
                  Check spelling
                </button>
              </div>
            </form>
          )}

          {statusMessage && (
            <div
              className={`mt-6 p-4 rounded-xl text-center text-xl font-bold ${
                phase === 'correct' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
              }`}
            >
              {statusMessage}
            </div>
          )}

          {phase === 'correct' && (
            <div className="text-center mt-6">
              <p className="text-4xl mb-3">{firstTry ? '🎉' : '💪'}</p>
              <button onClick={() => goNext(firstTry)} className="btn-primary text-xl">
                {index >= queue.length - 1 ? 'See results' : 'Next word'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StagePill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`rounded-xl px-2 py-2 ${color}`}>
      <p className="text-sm font-bold">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function ModeCard({
  emoji,
  title,
  text,
  onClick,
  extra,
}: {
  emoji: string;
  title: string;
  text: string;
  onClick: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="card text-left bg-gradient-to-br from-bee-yellow to-bee-gold">
      <button type="button" onClick={onClick} className="w-full text-left">
        <p className="text-4xl mb-2">{emoji}</p>
        <h2 className="text-2xl font-bold mb-2">{title}</h2>
        <p className="text-lg text-gray-800">{text}</p>
      </button>
      {extra}
    </div>
  );
}

function stageClass(stage: ReturnType<typeof getMasteryStage>): string {
  if (stage === 'mastered') return 'bg-green-200 text-green-900';
  if (stage === 'practicing') return 'bg-yellow-200 text-yellow-900';
  if (stage === 'learning') return 'bg-blue-200 text-blue-900';
  return 'bg-white text-gray-800 border border-gray-200';
}
