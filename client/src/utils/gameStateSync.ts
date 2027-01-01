import { userApi } from '../services/api';
import { emptyWallet, loadWallet, saveWallet, WalletState } from './coinWallet';
import { loadWordListProgress, saveWordListProgress, seedProgress, WordListProgressMap } from './wordListProgress';

const TOKEN_KEY = 'authToken';

let saveTimer: number | null = null;
let pendingUserId: number | null = null;

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function hasWordProgress(progress: WordListProgressMap): boolean {
  return Object.values(progress).some(
    (item) => item.seen || item.learnCorrect > 0 || item.practiceCorrect > 0 || item.beeCorrectTotal > 0
  );
}

function hasWalletData(wallet: Partial<WalletState> | null | undefined): boolean {
  if (!wallet) return false;
  return Boolean(
    (wallet.owned && wallet.owned.length > 0) ||
      (typeof wallet.coins === 'number' && wallet.coins !== emptyWallet().coins) ||
      (wallet.dress && Object.keys(wallet.dress).length > 0) ||
      (wallet.house?.placed && wallet.house.placed.length > 0)
  );
}

export async function hydrateGameState(userId: number): Promise<void> {
  if (userId <= 0) return;

  const localProgress = loadWordListProgress(userId);
  const localWallet = loadWallet(userId);

  try {
    const remote = await userApi.getGameState(userId);
    const remoteProgress = remote.wordProgress as WordListProgressMap;
    const remoteWallet = remote.wallet as Partial<WalletState>;
    const remoteHasData = hasWordProgress({ ...seedProgress(), ...remoteProgress }) || hasWalletData(remoteWallet);

    if (remoteHasData) {
      saveWordListProgress(userId, { ...seedProgress(), ...remoteProgress });
      if (hasWalletData(remoteWallet)) {
        saveWallet(userId, { ...emptyWallet(), ...remoteWallet, dress: { ...remoteWallet.dress }, house: { ...emptyWallet().house, ...remoteWallet.house, placed: remoteWallet.house?.placed ?? [] } });
      }
      return;
    }

    if (hasWordProgress(localProgress) || hasWalletData(localWallet)) {
      await userApi.saveGameState(userId, { wordProgress: localProgress, wallet: localWallet });
    }
  } catch (error) {
    console.error('Error loading saved game:', error);
  }
}

export function queueGameStateSave(userId: number): void {
  if (userId <= 0) return;
  pendingUserId = userId;
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void flushGameStateSave();
  }, 400);
}

async function flushGameStateSave(): Promise<void> {
  const userId = pendingUserId;
  pendingUserId = null;
  saveTimer = null;
  if (!userId || userId <= 0) return;

  try {
    await userApi.saveGameState(userId, {
      wordProgress: loadWordListProgress(userId),
      wallet: loadWallet(userId),
    });
  } catch (error) {
    console.error('Error saving game:', error);
  }
}
