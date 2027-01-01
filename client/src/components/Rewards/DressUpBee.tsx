import { getShopItem } from '../../data/shopItems';
import { EquippedDress } from '../../utils/coinWallet';

interface DressUpBeeProps {
  dress: EquippedDress;
  size?: 'small' | 'large';
}

export default function DressUpBee({ dress, size = 'large' }: DressUpBeeProps) {
  const hat = getShopItem(dress.hat ?? '');
  const face = getShopItem(dress.face ?? '');
  const neck = getShopItem(dress.neck ?? '');
  const back = getShopItem(dress.back ?? '');
  const held = getShopItem(dress.held ?? '');
  const shoes = getShopItem(dress.shoes ?? '');
  const wings = getShopItem(dress.wings ?? '');
  const beeSize = size === 'large' ? 'text-8xl' : 'text-6xl';
  const itemSize = size === 'large' ? 'text-4xl' : 'text-2xl';

  return (
    <div className="flex flex-col items-center justify-end">
      <div className={`h-12 flex items-end justify-center ${itemSize}`}>{hat?.emoji ?? ''}</div>
      <div className="relative flex items-center justify-center">
        {back && <span className={`absolute -left-2 top-6 ${itemSize}`} aria-hidden>{back.emoji}</span>}
        {wings && (
          <>
            <span className={`absolute -left-10 top-2 ${itemSize}`} aria-hidden>{wings.emoji}</span>
            <span className={`absolute -right-10 top-2 ${itemSize}`} aria-hidden>{wings.emoji}</span>
          </>
        )}
        <div className={`${beeSize} leading-none animate-float`}>🐝</div>
        {face && (
          <span className={`absolute left-1/2 top-[42%] -translate-x-1/2 ${itemSize}`} aria-hidden>
            {face.emoji}
          </span>
        )}
        {held && <span className={`absolute -right-8 bottom-1 ${itemSize}`} aria-hidden>{held.emoji}</span>}
      </div>
      <div className={`h-10 flex items-start justify-center ${itemSize}`}>{neck?.emoji ?? ''}</div>
      <div className={`h-10 flex items-start justify-center ${itemSize}`}>{shoes?.emoji ?? ''}</div>
    </div>
  );
}
