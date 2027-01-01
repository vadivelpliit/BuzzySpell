import { CSSProperties, PointerEvent, useRef, useState } from 'react';
import { getShopItem, ShopItem } from '../../data/shopItems';
import { EquippedDress, HouseState } from '../../utils/coinWallet';
import DressUpBee from './DressUpBee';

interface BeeHouseSceneProps {
  house: HouseState;
  dress: EquippedDress;
}

const WALL_COLORS: Record<string, { front: string; side: string }> = {
  'default-wall': { front: '#FFE7A8', side: '#F0C56A' },
  'wall-sky': { front: '#BAE6FD', side: '#7DD3FC' },
  'wall-garden': { front: '#BBF7D0', side: '#86EFAC' },
  'wall-night': { front: '#C4B5FD', side: '#A78BFA' },
  'wall-candy': { front: '#FBCFE8', side: '#F9A8D4' },
};

const FLOOR_COLORS: Record<string, string> = {
  'default-floor': '#F3C96B',
  'floor-wood': '#B45309',
  'floor-cloud': '#E2E8F0',
  'floor-honey': '#F59E0B',
};

const DEFAULT_YAW = -34;
const DEFAULT_PITCH = -18;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function BeeHouseScene({ house, dress }: BeeHouseSceneProps) {
  const wall = WALL_COLORS[house.wall] ?? WALL_COLORS['default-wall'];
  const floor = FLOOR_COLORS[house.floor] ?? FLOOR_COLORS['default-floor'];
  const placed = house.placed.map((id) => getShopItem(id)).filter((item): item is ShopItem => Boolean(item));
  const bySlot = Object.fromEntries(placed.map((item) => [item.slot, item]));
  const [yaw, setYaw] = useState(DEFAULT_YAW);
  const [pitch, setPitch] = useState(DEFAULT_PITCH);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const roomStyle = {
    '--room-yaw': `${yaw}deg`,
    '--room-pitch': `${pitch}deg`,
    '--wall-front': wall.front,
    '--wall-side': wall.side,
    '--floor-color': floor,
  } as CSSProperties;

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, yaw, pitch };
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const nextYaw = dragRef.current.yaw + (event.clientX - dragRef.current.x) * 0.35;
    const nextPitch = dragRef.current.pitch - (event.clientY - dragRef.current.y) * 0.2;
    setYaw(clamp(nextYaw, -58, 18));
    setPitch(clamp(nextPitch, -28, -8));
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  return (
    <div className="bee-room-shell">
      <div
        className="bee-room-viewport"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="img"
        aria-label="3D bee house room. Drag to look around."
      >
        <div className="bee-room" style={roomStyle}>
          <div className="bee-room-face bee-room-back">
            <div className="bee-room-honeycomb" />
            {bySlot.window && (
              <span className="bee-room-wall-item bee-room-window" title={bySlot.window.name}>
                {bySlot.window.emoji}
              </span>
            )}
            {bySlot.wallArt && (
              <span className="bee-room-wall-item bee-room-art" title={bySlot.wallArt.name}>
                {bySlot.wallArt.emoji}
              </span>
            )}
          </div>
          <div className="bee-room-face bee-room-left">
            <div className="bee-room-honeycomb" />
            {bySlot.shelf && (
              <span className="bee-room-wall-item bee-room-shelf" title={bySlot.shelf.name}>
                {bySlot.shelf.emoji}
              </span>
            )}
          </div>
          <div className="bee-room-face bee-room-right">
            <div className="bee-room-honeycomb" />
          </div>
          <div className="bee-room-face bee-room-floor">
            {bySlot.rug && (
              <span className="bee-room-flat bee-room-rug" title={bySlot.rug.name}>
                {bySlot.rug.emoji}
              </span>
            )}
            {bySlot.seat && (
              <span className="bee-room-stand bee-room-seat" title={bySlot.seat.name}>
                {bySlot.seat.emoji}
              </span>
            )}
            {bySlot.lamp && (
              <span className="bee-room-stand bee-room-lamp" title={bySlot.lamp.name}>
                {bySlot.lamp.emoji}
              </span>
            )}
            {bySlot.plant && (
              <span className="bee-room-stand bee-room-plant" title={bySlot.plant.name}>
                {bySlot.plant.emoji}
              </span>
            )}
            {bySlot.treasure && (
              <span className="bee-room-stand bee-room-treasure" title={bySlot.treasure.name}>
                {bySlot.treasure.emoji}
              </span>
            )}
            {bySlot.pet && (
              <span className="bee-room-stand bee-room-pet" title={bySlot.pet.name}>
                {bySlot.pet.emoji}
              </span>
            )}
            <div className="bee-room-stand bee-room-bee">
              <DressUpBee dress={dress} size="small" />
            </div>
          </div>
        </div>
      </div>
      <div className="bee-room-controls">
        <button type="button" onClick={() => setYaw((value) => clamp(value - 12, -58, 18))}>
          Turn left
        </button>
        <button
          type="button"
          onClick={() => {
            setYaw(DEFAULT_YAW);
            setPitch(DEFAULT_PITCH);
          }}
        >
          Front view
        </button>
        <button type="button" onClick={() => setYaw((value) => clamp(value + 12, -58, 18))}>
          Turn right
        </button>
      </div>
      <p className="bee-room-hint">Drag the room to look around.</p>
    </div>
  );
}
