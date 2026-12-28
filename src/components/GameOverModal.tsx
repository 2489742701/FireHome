import { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

export function GameOverModal({ hud, onRestart, onTitle }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f130f]/80 backdrop-blur-sm p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#181c18] border border-[#f3efe6]/20 p-7 shadow-2xl space-y-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-amber-300/90">
            {hud.victory ? 'Frontier Claimed' : 'Match Ended'}
          </p>
          <h2 className="font-display text-3xl font-bold text-[#faf6ed] mt-1">
            {hud.victory ? 'Victory' : 'Campfire Lost'}
          </h2>
          <p className="text-sm text-[#d6cec0]/85 mt-1.5">{hud.endReason}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-b border-[#f3efe6]/12 py-4 text-sm">
          <div>
            <p className="text-xs text-[#d6cec0]/65">Hearth Score</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#faf6ed]">
              {hud.stats.score}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#d6cec0]/65">Time Survived</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#faf6ed]">
              {formatTime(hud.stats.time)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#d6cec0]/65">Rivals Defeated</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#faf6ed]">
              {hud.stats.kills}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#d6cec0]/65">Buildings Placed</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#faf6ed]">
              {hud.stats.buildingsBuilt}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#141814] font-semibold text-sm whitespace-nowrap transition-colors"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-5 py-3 rounded-lg bg-[#252b25] hover:bg-[#313831] text-[#faf6ed] font-medium text-sm whitespace-nowrap transition-colors"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
}
