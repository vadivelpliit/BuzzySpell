import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BeeHouseScene from '../components/Rewards/BeeHouseScene';
import CoinBadge from '../components/Rewards/CoinBadge';
import DressUpBee from '../components/Rewards/DressUpBee';
import { useRewards } from '../contexts/RewardsContext';
import { SHOP_ITEMS, ShopCategory, ShopItem } from '../data/shopItems';

const TABS: { id: ShopCategory; label: string }[] = [
  { id: 'dress', label: 'Dress Up' },
  { id: 'house', label: 'House Things' },
  { id: 'style', label: 'Paint & Floors' },
];

export default function BeeHousePage() {
  const navigate = useNavigate();
  const { wallet, purchase, wearOrRemove, placeOrRemove, useStyle } = useRewards();
  const [tab, setTab] = useState<ShopCategory>('dress');
  const [message, setMessage] = useState('Earn gold coins by finishing spelling games.');

  const items = useMemo(() => SHOP_ITEMS.filter((item) => item.category === tab), [tab]);

  const handleBuy = (item: ShopItem) => {
    if (wallet.owned.includes(item.id)) {
      handleUse(item);
      return;
    }
    if (wallet.coins < item.price) {
      setMessage(`You need ${item.price - wallet.coins} more gold coins for ${item.name}.`);
      return;
    }
    const bought = purchase(item.id);
    setMessage(bought ? `You bought ${item.name}! It is ready to use.` : 'That purchase did not work.');
  };

  const handleUse = (item: ShopItem) => {
    if (item.category === 'dress') {
      wearOrRemove(item.id);
      setMessage(`You changed your ${item.slot}.`);
    } else if (item.category === 'house') {
      placeOrRemove(item.id);
      setMessage(`You updated the house with ${item.name}.`);
    } else {
      useStyle(item.id);
      setMessage(`You used ${item.name}.`);
    }
  };

  return (
    <div className="min-h-screen p-4 py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-4xl font-bold text-bee-orange">My Bee House</h1>
            <p className="text-lg text-gray-700">Spend gold coins on dress-up and cozy house things.</p>
          </div>
          <CoinBadge coins={wallet.coins} size="large" />
        </div>

        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h2 className="text-2xl font-bold text-bee-orange mb-3 text-center">Your bee</h2>
            <DressUpBee dress={wallet.dress} />
            <p className="text-center text-gray-600 mt-2">Tap owned clothes to wear or take off.</p>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-bee-orange mb-3 text-center">Your house</h2>
            <BeeHouseScene house={wallet.house} dress={wallet.dress} />
          </div>
        </div>

        <div className="card mb-6">
          <div className="flex flex-wrap gap-2 mb-4">
            {TABS.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-full font-bold ${
                  tab === item.id ? 'bg-bee-yellow text-gray-900' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-lg text-gray-700 mb-4">{message}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const owned = wallet.owned.includes(item.id);
              const wearing =
                item.category === 'dress'
                  ? wallet.dress[item.slot as keyof typeof wallet.dress] === item.id
                  : item.category === 'house'
                    ? wallet.house.placed.includes(item.id)
                    : wallet.house.wall === item.id || wallet.house.floor === item.id;
              return (
                <div key={item.id} className="rounded-2xl border-4 border-hive-medium p-4 bg-hive-light">
                  <p className="text-5xl mb-2">{item.emoji}</p>
                  <h3 className="text-xl font-bold">{item.name}</h3>
                  <p className="text-gray-600 mb-3">{item.description}</p>
                  <p className="font-bold mb-3">🪙 {item.price} gold</p>
                  <button
                    onClick={() => handleBuy(item)}
                    className={`w-full py-2 rounded-full font-bold ${
                      owned ? 'bg-sky text-white' : 'bg-bee-yellow text-gray-900'
                    }`}
                  >
                    {owned ? (wearing ? 'Using · tap to change' : 'Use this') : 'Buy'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={() => navigate('/word-game')} className="btn-primary flex-1">
            Play for more coins
          </button>
          <button onClick={() => navigate('/')} className="btn-secondary flex-1">
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}
