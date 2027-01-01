interface CoinBadgeProps {
  coins: number;
  size?: 'small' | 'large';
}

export default function CoinBadge({ coins, size = 'small' }: CoinBadgeProps) {
  const large = size === 'large';
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-yellow-300 to-amber-400 text-gray-900 font-bold shadow-md ${
        large ? 'px-5 py-2 text-2xl' : 'px-3 py-1 text-lg'
      }`}
    >
      <span className={large ? 'text-3xl' : 'text-xl'} aria-hidden>
        🪙
      </span>
      <span>{coins}</span>
      <span className={large ? 'text-lg' : 'text-sm'}>gold</span>
    </div>
  );
}
