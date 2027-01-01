import { STARTER_COINS, ShopItem, getShopItem } from '../data/shopItems';

export interface EquippedDress {
  hat?: string;
  face?: string;
  neck?: string;
  back?: string;
  held?: string;
  shoes?: string;
  wings?: string;
}

export interface HouseState {
  wall: string;
  floor: string;
  placed: string[];
}

export interface WalletState {
  coins: number;
  owned: string[];
  dress: EquippedDress;
  house: HouseState;
}

export interface RoundReward {
  base: number;
  firstTryBonus: number;
  finishBonus: number;
  championshipBonus: number;
  total: number;
}

const STORAGE_PREFIX = 'beeWallet:';

export function emptyWallet(): WalletState {
  return {
    coins: STARTER_COINS,
    owned: [],
    dress: {},
    house: {
      wall: 'default-wall',
      floor: 'default-floor',
      placed: [],
    },
  };
}

export function loadWallet(userId: number): WalletState {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) {
      const starter = emptyWallet();
      saveWallet(userId, starter);
      return starter;
    }
    const parsed = JSON.parse(raw) as Partial<WalletState>;
    return {
      ...emptyWallet(),
      ...parsed,
      dress: { ...parsed.dress },
      house: {
        ...emptyWallet().house,
        ...parsed.house,
        placed: parsed.house?.placed ?? [],
      },
      owned: parsed.owned ?? [],
      coins: typeof parsed.coins === 'number' ? parsed.coins : STARTER_COINS,
    };
  } catch {
    return emptyWallet();
  }
}

export function saveWallet(userId: number, wallet: WalletState): void {
  localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(wallet));
}

export function calculateRoundReward(
  firstTryCount: number,
  wordCount: number,
  championship: boolean
): RoundReward {
  const base = 4;
  const firstTryBonus = firstTryCount * 2;
  const finishBonus = wordCount >= 10 ? 5 : wordCount >= 5 ? 2 : 0;
  const championshipBonus = championship ? 20 : 0;
  return {
    base,
    firstTryBonus,
    finishBonus,
    championshipBonus,
    total: base + firstTryBonus + finishBonus + championshipBonus,
  };
}

export function addCoins(wallet: WalletState, amount: number): WalletState {
  return { ...wallet, coins: wallet.coins + amount };
}

export function buyItem(wallet: WalletState, item: ShopItem): WalletState | null {
  if (wallet.owned.includes(item.id) || wallet.coins < item.price) return null;

  const next: WalletState = {
    ...wallet,
    coins: wallet.coins - item.price,
    owned: [...wallet.owned, item.id],
    dress: { ...wallet.dress },
    house: { ...wallet.house, placed: [...wallet.house.placed] },
  };

  if (item.category === 'dress') {
    next.dress[item.slot as keyof EquippedDress] = item.id;
  } else if (item.category === 'house') {
    next.house.placed = placeHouseItem(next.house.placed, item);
  } else if (item.slot === 'wall') {
    next.house.wall = item.id;
  } else if (item.slot === 'floor') {
    next.house.floor = item.id;
  }

  return next;
}

export function toggleDressItem(wallet: WalletState, item: ShopItem): WalletState {
  if (!wallet.owned.includes(item.id) || item.category !== 'dress') return wallet;
  const slot = item.slot as keyof EquippedDress;
  const dress = { ...wallet.dress };
  if (dress[slot] === item.id) {
    delete dress[slot];
  } else {
    dress[slot] = item.id;
  }
  return { ...wallet, dress };
}

export function toggleHouseItem(wallet: WalletState, item: ShopItem): WalletState {
  if (!wallet.owned.includes(item.id) || item.category !== 'house') return wallet;
  const placed = wallet.house.placed.includes(item.id)
    ? wallet.house.placed.filter((id) => id !== item.id)
    : placeHouseItem(wallet.house.placed, item);
  return { ...wallet, house: { ...wallet.house, placed } };
}

export function applyStyleItem(wallet: WalletState, item: ShopItem): WalletState {
  if (!wallet.owned.includes(item.id) || item.category !== 'style') return wallet;
  if (item.slot === 'wall') {
    return { ...wallet, house: { ...wallet.house, wall: item.id } };
  }
  return { ...wallet, house: { ...wallet.house, floor: item.id } };
}

function placeHouseItem(placed: string[], item: ShopItem): string[] {
  const withoutSameSlot = placed.filter((id) => getShopItem(id)?.slot !== item.slot);
  return [...withoutSameSlot, item.id];
}
