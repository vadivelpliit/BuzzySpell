import { DEFAULT_FLOOR, DEFAULT_WALL, getShopItem } from '../../data/shopItems';
import { HouseState, EquippedDress } from '../../utils/coinWallet';
import DressUpBee from './DressUpBee';

interface BeeHouseSceneProps {
  house: HouseState;
  dress: EquippedDress;
}

export default function BeeHouseScene({ house, dress }: BeeHouseSceneProps) {
  const wall = getShopItem(house.wall)?.wallClass ?? DEFAULT_WALL;
  const floor = getShopItem(house.floor)?.floorClass ?? DEFAULT_FLOOR;
  const placed = house.placed.map((id) => getShopItem(id)).filter(Boolean);
  const bySlot = Object.fromEntries(placed.map((item) => [item!.slot, item!]));

  return (
    <div className="rounded-3xl overflow-hidden shadow-xl border-4 border-amber-200">
      <div className={`relative min-h-[18rem] bg-gradient-to-b ${wall} px-4 pt-4 pb-2`}>
        {bySlot.window && (
          <span className="absolute left-6 top-6 text-5xl" aria-hidden>
            {bySlot.window.emoji}
          </span>
        )}
        {bySlot.wallArt && (
          <span className="absolute right-8 top-8 text-5xl" aria-hidden>
            {bySlot.wallArt.emoji}
          </span>
        )}
        {bySlot.shelf && (
          <span className="absolute left-8 bottom-28 text-5xl" aria-hidden>
            {bySlot.shelf.emoji}
          </span>
        )}
        {bySlot.lamp && (
          <span className="absolute right-10 bottom-28 text-5xl" aria-hidden>
            {bySlot.lamp.emoji}
          </span>
        )}
        {bySlot.plant && (
          <span className="absolute left-24 bottom-24 text-4xl" aria-hidden>
            {bySlot.plant.emoji}
          </span>
        )}
        <div className="flex justify-center pt-10 pb-2">
          <DressUpBee dress={dress} />
        </div>
        {bySlot.pet && (
          <span className="absolute right-16 bottom-20 text-4xl animate-bounce" aria-hidden>
            {bySlot.pet.emoji}
          </span>
        )}
        {bySlot.treasure && (
          <span className="absolute right-6 bottom-16 text-4xl" aria-hidden>
            {bySlot.treasure.emoji}
          </span>
        )}
      </div>
      <div className={`relative h-24 bg-gradient-to-b ${floor}`}>
        {bySlot.rug && (
          <span className="absolute left-1/2 top-2 -translate-x-1/2 text-5xl" aria-hidden>
            {bySlot.rug.emoji}
          </span>
        )}
        {bySlot.seat && (
          <span className="absolute left-8 top-4 text-4xl" aria-hidden>
            {bySlot.seat.emoji}
          </span>
        )}
      </div>
    </div>
  );
}
