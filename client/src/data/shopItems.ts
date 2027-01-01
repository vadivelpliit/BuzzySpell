export type ShopCategory = 'dress' | 'house' | 'style';
export type DressSlot = 'hat' | 'face' | 'neck' | 'back' | 'held' | 'shoes' | 'wings';
export type HouseSlot = 'rug' | 'seat' | 'lamp' | 'plant' | 'wallArt' | 'window' | 'pet' | 'shelf' | 'treasure';
export type StyleSlot = 'wall' | 'floor';

export interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  category: ShopCategory;
  slot: DressSlot | HouseSlot | StyleSlot;
  description: string;
  wallClass?: string;
  floorClass?: string;
}

export const STARTER_COINS = 12;

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'bow-pink', name: 'Pink Bow', emoji: '🎀', price: 8, category: 'dress', slot: 'hat', description: 'A bouncy bow for spelling stars.' },
  { id: 'flower-crown', name: 'Flower Crown', emoji: '🌸', price: 12, category: 'dress', slot: 'hat', description: 'A crown of garden flowers.' },
  { id: 'wizard-hat', name: 'Wizard Hat', emoji: '🎩', price: 16, category: 'dress', slot: 'hat', description: 'For magical spelling tricks.' },
  { id: 'princess-crown', name: 'Golden Crown', emoji: '👑', price: 28, category: 'dress', slot: 'hat', description: 'A shiny crown for list champions.' },
  { id: 'star-glasses', name: 'Star Glasses', emoji: '⭐', price: 10, category: 'dress', slot: 'face', description: 'See every letter sparkle.' },
  { id: 'heart-glasses', name: 'Heart Glasses', emoji: '💖', price: 10, category: 'dress', slot: 'face', description: 'Look at words with love.' },
  { id: 'cool-glasses', name: 'Cool Glasses', emoji: '😎', price: 12, category: 'dress', slot: 'face', description: 'Super cool bee style.' },
  { id: 'rainbow-scarf', name: 'Rainbow Scarf', emoji: '🌈', price: 12, category: 'dress', slot: 'neck', description: 'A cozy scarf for study time.' },
  { id: 'pearl-necklace', name: 'Pearl Necklace', emoji: '📿', price: 18, category: 'dress', slot: 'neck', description: 'Pretty pearls from the word list.' },
  { id: 'hero-cape', name: 'Hero Cape', emoji: '🦸', price: 20, category: 'dress', slot: 'back', description: 'A cape for brave spellers.' },
  { id: 'fairy-wings', name: 'Fairy Wings', emoji: '🧚', price: 24, category: 'dress', slot: 'wings', description: 'Extra sparkle for flying practice.' },
  { id: 'magic-wand', name: 'Magic Wand', emoji: '🪄', price: 14, category: 'dress', slot: 'held', description: 'Tap a tricky word and try again.' },
  { id: 'honey-pot', name: 'Honey Pot', emoji: '🍯', price: 10, category: 'dress', slot: 'held', description: 'A sweet snack after practice.' },
  { id: 'red-sneakers', name: 'Red Sneakers', emoji: '👟', price: 10, category: 'dress', slot: 'shoes', description: 'Ready to race through the list.' },
  { id: 'sparkle-boots', name: 'Sparkle Boots', emoji: '👢', price: 16, category: 'dress', slot: 'shoes', description: 'Boots that shine after every game.' },

  { id: 'cozy-rug', name: 'Honey Rug', emoji: '🟨', price: 10, category: 'house', slot: 'rug', description: 'A warm rug for the middle of the room.' },
  { id: 'flower-rug', name: 'Flower Rug', emoji: '🌼', price: 14, category: 'house', slot: 'rug', description: 'A rug covered in tiny flowers.' },
  { id: 'bean-bag', name: 'Bean Bag', emoji: '🛋️', price: 16, category: 'house', slot: 'seat', description: 'A soft spot to sit and read.' },
  { id: 'honey-lamp', name: 'Honey Lamp', emoji: '💡', price: 10, category: 'house', slot: 'lamp', description: 'A glowing lamp for evening study.' },
  { id: 'flower-pot', name: 'Flower Pot', emoji: '🪴', price: 8, category: 'house', slot: 'plant', description: 'A happy plant by the wall.' },
  { id: 'star-painting', name: 'Star Painting', emoji: '🖼️', price: 12, category: 'house', slot: 'wallArt', description: 'A picture of a smiling star.' },
  { id: 'sunny-window', name: 'Sunny Window', emoji: '🪟', price: 14, category: 'house', slot: 'window', description: 'Let the sunshine in.' },
  { id: 'ladybug-pet', name: 'Ladybug Pal', emoji: '🐞', price: 22, category: 'house', slot: 'pet', description: 'A tiny friend who loves words.' },
  { id: 'bookshelf', name: 'Story Shelf', emoji: '📚', price: 18, category: 'house', slot: 'shelf', description: 'Books for quiet reading time.' },
  { id: 'treasure-chest', name: 'Coin Chest', emoji: '🧰', price: 20, category: 'house', slot: 'treasure', description: 'A chest for saved gold coins.' },
  { id: 'teddy-bear', name: 'Teddy Bear', emoji: '🧸', price: 14, category: 'house', slot: 'seat', description: 'A cuddly reading buddy.' },
  { id: 'fairy-lights', name: 'Fairy Lights', emoji: '✨', price: 12, category: 'house', slot: 'wallArt', description: 'Twinkle lights across the wall.' },

  { id: 'wall-sky', name: 'Sky Walls', emoji: '🩵', price: 12, category: 'style', slot: 'wall', description: 'Paint the walls a soft sky blue.', wallClass: 'from-sky-200 to-sky-300' },
  { id: 'wall-garden', name: 'Garden Walls', emoji: '💚', price: 12, category: 'style', slot: 'wall', description: 'Paint the walls a leafy green.', wallClass: 'from-green-200 to-emerald-300' },
  { id: 'wall-night', name: 'Night Walls', emoji: '💜', price: 18, category: 'style', slot: 'wall', description: 'A cozy night-sky purple.', wallClass: 'from-indigo-300 to-purple-400' },
  { id: 'wall-candy', name: 'Candy Walls', emoji: '🩷', price: 16, category: 'style', slot: 'wall', description: 'Sweet pink walls.', wallClass: 'from-pink-200 to-rose-300' },
  { id: 'floor-wood', name: 'Wood Floor', emoji: '🟫', price: 10, category: 'style', slot: 'floor', description: 'A warm wooden floor.', floorClass: 'from-amber-700 to-amber-800' },
  { id: 'floor-cloud', name: 'Cloud Floor', emoji: '🤍', price: 12, category: 'style', slot: 'floor', description: 'A fluffy cloud floor.', floorClass: 'from-slate-100 to-slate-200' },
  { id: 'floor-honey', name: 'Honey Floor', emoji: '🟧', price: 12, category: 'style', slot: 'floor', description: 'A golden honey floor.', floorClass: 'from-yellow-400 to-amber-500' },
];

export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}

export const DEFAULT_WALL = 'from-amber-100 to-orange-100';
export const DEFAULT_FLOOR = 'from-amber-200 to-yellow-300';
