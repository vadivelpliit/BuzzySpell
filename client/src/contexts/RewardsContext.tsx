import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ShopItem, getShopItem } from '../data/shopItems';
import { useUser } from './UserContext';
import {
  RoundReward,
  WalletState,
  addCoins,
  applyStyleItem,
  buyItem,
  calculateRoundReward,
  emptyWallet,
  loadWallet,
  saveWallet,
  toggleDressItem,
  toggleHouseItem,
} from '../utils/coinWallet';
import { queueGameStateSave } from '../utils/gameStateSync';

interface RewardsContextType {
  wallet: WalletState;
  awardRound: (firstTryCount: number, wordCount: number, championship: boolean) => RoundReward;
  purchase: (itemId: string) => boolean;
  wearOrRemove: (itemId: string) => void;
  placeOrRemove: (itemId: string) => void;
  useStyle: (itemId: string) => void;
}

const RewardsContext = createContext<RewardsContextType | undefined>(undefined);

export function RewardsProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useUser();
  const [wallet, setWallet] = useState<WalletState>(emptyWallet());
  const walletRef = useRef(wallet);
  walletRef.current = wallet;

  useEffect(() => {
    if (!currentUser) {
      setWallet(emptyWallet());
      return;
    }
    setWallet(loadWallet(currentUser.id));
  }, [currentUser]);

  const persist = (next: WalletState) => {
    walletRef.current = next;
    setWallet(next);
    if (currentUser) {
      saveWallet(currentUser.id, next);
      queueGameStateSave(currentUser.id);
    }
  };

  const awardRound = (firstTryCount: number, wordCount: number, championship: boolean) => {
    const reward = calculateRoundReward(firstTryCount, wordCount, championship);
    persist(addCoins(walletRef.current, reward.total));
    return reward;
  };

  const purchase = (itemId: string) => {
    const item = getShopItem(itemId);
    if (!item) return false;
    const next = buyItem(walletRef.current, item);
    if (!next) return false;
    persist(next);
    return true;
  };

  const wearOrRemove = (itemId: string) => {
    const item = getShopItem(itemId);
    if (!item) return;
    persist(toggleDressItem(walletRef.current, item));
  };

  const placeOrRemove = (itemId: string) => {
    const item = getShopItem(itemId);
    if (!item) return;
    persist(toggleHouseItem(walletRef.current, item));
  };

  const useStyle = (itemId: string) => {
    const item = getShopItem(itemId);
    if (!item) return;
    persist(applyStyleItem(walletRef.current, item));
  };

  return (
    <RewardsContext.Provider value={{ wallet, awardRound, purchase, wearOrRemove, placeOrRemove, useStyle }}>
      {children}
    </RewardsContext.Provider>
  );
}

export function useRewards() {
  const context = useContext(RewardsContext);
  if (!context) {
    throw new Error('useRewards must be used within a RewardsProvider');
  }
  return context;
}

export function useOwnedItem(itemId?: string): ShopItem | undefined {
  return itemId ? getShopItem(itemId) : undefined;
}
