import { Router, Request, Response } from 'express';
import {
  userQueries,
  spellingQueries,
  readingQueries,
  masteredWordsQueries,
  streakQueries,
  avatarQueries,
  wordAttemptsQueries,
  sessionQueries,
  gameStateQueries,
} from '../database/db';
import {
  validateUserId,
  validateSpellingResult,
  validateReadingResult,
} from '../middleware/validation';
import { loginLimiter } from '../middleware/rateLimiter';
import { requireStudentAuth } from '../middleware/auth';
import { createSessionToken, hashPin, isValidPin, verifyPin } from '../utils/pin';

const router = Router();

type UserRow = {
  id: number;
  name: string;
  grade: number;
  pin_hash?: string | null;
  pin_salt?: string | null;
  has_pin?: number;
  created_at: string;
  last_active: string;
};

function toPublicUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    grade: user.grade,
    created_at: user.created_at,
    last_active: user.last_active,
    hasPin: Boolean(user.has_pin ?? user.pin_hash),
  };
}

function startSession(userId: number) {
  const token = createSessionToken();
  sessionQueries.create.run(token, userId);
  userQueries.updateLastActive.run(userId);
  return token;
}

function parseJsonObject(value: string | null | undefined) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Create new user
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, grade = 2, pin } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    if (!isValidPin(pin)) {
      return res.status(400).json({ error: 'PIN must be 4 digits' });
    }

    const { salt, hash } = hashPin(pin);
    const result = userQueries.create.run(name, grade, hash, salt);
    const userId = Number((result as any).lastInsertRowid);
    
    // Initialize avatar
    avatarQueries.initialize.run(userId);
    
    const user = userQueries.getById.get(userId) as UserRow;
    const token = startSession(userId);
    res.status(201).json({ user: toPublicUser(user), token });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Get all users
router.get('/', async (req: Request, res: Response) => {
  try {
    const users = (userQueries.getAll.all() as UserRow[]).map(toPublicUser);
    res.json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

router.post('/:id/login', validateUserId, loginLimiter, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { pin } = req.body;
    const user = userQueries.getById.get(userId) as UserRow | undefined;

    if (!user) {
      return res.status(404).json({ error: 'Student not found' });
    }

    if (!user.pin_hash) {
      return res.status(409).json({ error: 'Set a 4-digit PIN for this student first' });
    }

    if (!isValidPin(pin) || !verifyPin(pin, user.pin_salt ?? null, user.pin_hash ?? null)) {
      return res.status(401).json({ error: 'That PIN did not match. Try again.' });
    }

    const token = startSession(userId);
    res.json({ user: toPublicUser(user), token });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ error: 'Failed to log in' });
  }
});

router.post('/:id/pin', validateUserId, loginLimiter, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { pin } = req.body;
    const user = userQueries.getById.get(userId) as UserRow | undefined;

    if (!user) {
      return res.status(404).json({ error: 'Student not found' });
    }

    if (user.pin_hash) {
      return res.status(409).json({ error: 'This student already has a PIN' });
    }

    if (!isValidPin(pin)) {
      return res.status(400).json({ error: 'PIN must be 4 digits' });
    }

    const { salt, hash } = hashPin(pin);
    userQueries.setPin.run(hash, salt, userId);
    const token = startSession(userId);
    const updated = userQueries.getById.get(userId) as UserRow;
    res.json({ user: toPublicUser(updated), token });
  } catch (error) {
    console.error('Error setting PIN:', error);
    res.status(500).json({ error: 'Failed to set PIN' });
  }
});

router.get('/:id/game-state', validateUserId, requireStudentAuth, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const row = gameStateQueries.get.get(userId) as
      | { word_progress_json: string; wallet_json: string; updated_at: string }
      | undefined;

    res.json({
      wordProgress: parseJsonObject(row?.word_progress_json),
      wallet: parseJsonObject(row?.wallet_json),
      updatedAt: row?.updated_at ?? null,
    });
  } catch (error) {
    console.error('Error loading game state:', error);
    res.status(500).json({ error: 'Failed to load game state' });
  }
});

router.put('/:id/game-state', validateUserId, requireStudentAuth, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const wordProgress = req.body?.wordProgress ?? {};
    const wallet = req.body?.wallet ?? {};

    gameStateQueries.upsert.run(userId, JSON.stringify(wordProgress), JSON.stringify(wallet));
    res.json({ success: true });
  } catch (error) {
    console.error('Error saving game state:', error);
    res.status(500).json({ error: 'Failed to save game state' });
  }
});

// Delete a student profile
router.delete('/:id', validateUserId, loginLimiter, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const user = userQueries.getById.get(userId) as UserRow | undefined;

    if (!user) {
      return res.status(404).json({ error: 'Student not found' });
    }

    if (user.pin_hash) {
      const pin = req.body?.pin;
      if (!isValidPin(pin) || !verifyPin(pin, user.pin_salt ?? null, user.pin_hash ?? null)) {
        return res.status(401).json({ error: 'Enter the PIN to delete this student.' });
      }
    }

    sessionQueries.deleteByUser.run(userId);
    userQueries.deleteById.run(userId);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Get user progress
router.get('/:id/progress', validateUserId, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const grade = parseInt(req.query.grade as string) || 2;
    
    const spellingProgress = spellingQueries.getProgress.all(userId, grade);
    const readingProgress = readingQueries.getProgress.all(userId, grade);
    const highestLevel = spellingQueries.getHighestLevel.get(userId, grade) as any;
    const avatar = avatarQueries.get.get(userId);
    const currentStreak = streakQueries.getCurrentStreak.get(userId, userId) as any;
    
    res.json({
      spelling: spellingProgress,
      reading: readingProgress,
      highestLevel: highestLevel?.max_level || 0,
      avatar,
      currentStreak: currentStreak?.current_streak || 0,
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({ error: 'Failed to fetch progress' });
  }
});

// Save spelling result
router.post('/:id/spelling-result', validateUserId, validateSpellingResult, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { grade, level, difficulty, score, total_words, passed, words_attempted } = req.body;
    
    // Save spelling progress
    spellingQueries.saveResult.run(userId, grade, level, difficulty, score, total_words, passed);
    
    // Update avatar XP
    const xpGained = score * 10;
    const avatar = avatarQueries.get.get(userId) as any;
    const newTotalXP = (avatar?.total_xp || 0) + xpGained;
    const newLevel = Math.floor(newTotalXP / 1000) + 1;
    const appearance = newLevel <= 3 ? 'baby' : newLevel <= 6 ? 'worker' : 'queen';
    
    avatarQueries.updateXP.run(xpGained, newLevel, appearance, userId);
    
    // Log word attempts for phonics tracking
    if (words_attempted && Array.isArray(words_attempted)) {
      for (const attempt of words_attempted) {
        wordAttemptsQueries.log.run(
          userId,
          attempt.word,
          attempt.user_input,
          attempt.correct,
          attempt.phonics_hint || null
        );
        
        // Add to mastered words if correct
        if (attempt.correct) {
          masteredWordsQueries.add.run(
            userId,
            attempt.word,
            attempt.definition || '',
            attempt.origin || '',
            attempt.phonics_pattern || ''
          );
        }
      }
    }
    
    // Update daily streak
    const today = new Date().toISOString().split('T')[0];
    streakQueries.updateStreak.run(userId, today, 5, 1); // 5 minutes per activity
    
    userQueries.updateLastActive.run(userId);
    
    res.json({ success: true, xpGained, newLevel, appearance });
  } catch (error) {
    console.error('Error saving spelling result:', error);
    res.status(500).json({ error: 'Failed to save spelling result' });
  }
});

// Save reading result
router.post('/:id/reading-result', validateUserId, validateReadingResult, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { grade, level, story_id, story_number, score, total_questions, passed } = req.body;
    
    // Save reading progress
    readingQueries.saveResult.run(userId, grade, level, story_id, story_number, score, total_questions, passed);
    
    // Update avatar XP
    const xpGained = score * 20;
    const avatar = avatarQueries.get.get(userId) as any;
    const newTotalXP = (avatar?.total_xp || 0) + xpGained;
    const newLevel = Math.floor(newTotalXP / 1000) + 1;
    const appearance = newLevel <= 3 ? 'baby' : newLevel <= 6 ? 'worker' : 'queen';
    
    avatarQueries.updateXP.run(xpGained, newLevel, appearance, userId);
    
    // Update daily streak
    const today = new Date().toISOString().split('T')[0];
    streakQueries.updateStreak.run(userId, today, 10, 1); // 10 minutes per story
    
    userQueries.updateLastActive.run(userId);
    
    res.json({ success: true, xpGained, newLevel, appearance });
  } catch (error) {
    console.error('Error saving reading result:', error);
    res.status(500).json({ error: 'Failed to save reading result' });
  }
});

// Get mastered words (Golden Hive)
router.get('/:id/golden-hive', validateUserId, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const words = masteredWordsQueries.getAll.all(userId);
    res.json({ words });
  } catch (error) {
    console.error('Error fetching golden hive:', error);
    res.status(500).json({ error: 'Failed to fetch golden hive' });
  }
});

// Update daily streak
router.post('/:id/streak', validateUserId, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { minutes, activities = 1 } = req.body;
    
    if (!minutes || minutes <= 0) {
      return res.status(400).json({ error: 'Invalid minutes value' });
    }
    
    const today = new Date().toISOString().split('T')[0];
    streakQueries.updateStreak.run(userId, today, minutes, activities);
    
    const currentStreak = streakQueries.getCurrentStreak.get(userId, userId) as any;
    
    res.json({ success: true, currentStreak: currentStreak?.current_streak || 0 });
  } catch (error) {
    console.error('Error updating streak:', error);
    res.status(500).json({ error: 'Failed to update streak' });
  }
});

// Get avatar state
router.get('/:id/avatar', validateUserId, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const avatar = avatarQueries.get.get(userId);
    res.json({ avatar });
  } catch (error) {
    console.error('Error fetching avatar:', error);
    res.status(500).json({ error: 'Failed to fetch avatar' });
  }
});

// Update avatar state
router.put('/:id/avatar', validateUserId, async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const { accessories } = req.body;
    
    if (accessories) {
      avatarQueries.updateAccessories.run(JSON.stringify(accessories), userId);
    }
    
    const avatar = avatarQueries.get.get(userId);
    res.json({ avatar });
  } catch (error) {
    console.error('Error updating avatar:', error);
    res.status(500).json({ error: 'Failed to update avatar' });
  }
});

export default router;
