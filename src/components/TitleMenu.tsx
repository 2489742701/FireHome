import { useState } from 'react';
import { Difficulty } from '../game/types';

interface TitleMenuProps {
  bestRecord: {
    highScore: number;
    wins: number;
    fastestWinSec: number | null;
  };
  onStart: (difficulty: Difficulty) => void;
}

const HERO_IMG = '/src/assets/images/title_frontier_camp_1798424265420.jpg';

const DIFFICULTIES: { id: Difficulty; label: string; note: string }[] = [
  { id: 'frontier', label: 'Frontier', note: 'Relaxed rivals' },
  { id: 'veteran', label: 'Veteran', note: 'Balanced skirmishes' },
  { id: 'warlord', label: 'Warlord', note: 'Aggressive raiders' },
];

export function TitleMenu({ bestRecord, onStart }: TitleMenuProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('veteran');
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#141814] overflow-hidden">
      {/* Full-bleed painted frontier illustration with graceful fallback */}
      {!imgFailed ? (
        <img
          src={HERO_IMG}
          alt="Circular palisade camp surrounding a glowing stone campfire in an autumn pine wilderness"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#233222] via-[#1c231a] to-[#2e2217]" />
      )}

      {/* Measured contrast scrim ensuring >= 4.5:1 legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#121612]/95 via-[#121612]/62 to-[#121612]/45" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#121612]/90 via-[#121612]/50 to-transparent" />

      <div className="relative z-10 w-full max-w-[1040px] px-8 py-12 flex flex-col justify-between gap-10">
        <div className="max-w-xl">
          <p className="text-xs tracking-wide text-amber-300/90 font-medium mb-3">
            Frontier Survival · Territory &amp; Raiding
          </p>
          <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight text-[#faf6ed] leading-[1.05] text-balance">
            Hearthbound
          </h1>
          <p className="mt-4 text-base text-[#e6dfd1]/90 leading-relaxed max-w-lg">
            Claim a stone campfire to raise perimeter walls automatically, venture out for wood, stone, gold, and food, fight rival adventurers, and return home alive with your pack intact.
          </p>

          {/* Compact 3-item frontier briefing */}
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-[#f3efe6]/18 pt-5 text-sm">
            <div>
              <p className="font-semibold text-[#faf6ed]">Claim &amp; Fortify</p>
              <p className="mt-1 text-xs text-[#d6cec0]/85 leading-relaxed">
                Auto-built walls ring your camp; spend upkeep resources to keep them standing.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#faf6ed]">Workbench Builds</p>
              <p className="mt-1 text-xs text-[#d6cec0]/85 leading-relaxed">
                Place watchtowers, mills, quarries, farms, barracks, braziers, and traps.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#faf6ed]">Recruit Crew</p>
              <p className="mt-1 text-xs text-[#d6cec0]/85 leading-relaxed">
                Hire swordsmen, gatherers, and archers to follow you or guard home.
              </p>
            </div>
          </div>

          {/* Difficulty segmented selector */}
          <div className="mt-8">
            <p className="text-xs text-[#d6cec0]/80 mb-2">Rival Difficulty</p>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#161a16]/85 border border-[#f3efe6]/16">
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`px-4 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-amber-500 text-[#141814] shadow-sm'
                        : 'text-[#e6dfd1]/80 hover:text-[#faf6ed] hover:bg-[#f3efe6]/10'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <span className="ml-3 text-xs text-[#d6cec0]/75">
              {DIFFICULTIES.find((d) => d.id === difficulty)?.note}
            </span>
          </div>

          {/* Primary action */}
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onStart(difficulty)}
              className="px-8 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-[#141814] font-semibold text-sm whitespace-nowrap shrink-0 transition-colors shadow-lg"
            >
              Start Game
            </button>
            <div className="text-xs text-[#d6cec0]/80 leading-relaxed">
              <span>WASD Move</span>
              <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
              <span>Click Attack &amp; Gather</span>
              <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
              <span>Space Dash</span>
              <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
              <span>B Workbench</span>
              <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
              <span>R Crew</span>
            </div>
          </div>
        </div>

        {/* Quiet record line from localStorage */}
        {(bestRecord.highScore > 0 || bestRecord.wins > 0) && (
          <div className="text-xs text-[#d6cec0]/75 tabular-nums border-t border-[#f3efe6]/12 pt-4">
            <span>Best Score: {bestRecord.highScore}</span>
            <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
            <span>Victories: {bestRecord.wins}</span>
            {bestRecord.fastestWinSec !== null && (
              <>
                <span className="mx-2 text-[#f3efe6]/30" aria-hidden="true">·</span>
                <span>Fastest Win: {Math.floor(bestRecord.fastestWinSec / 60)}m {bestRecord.fastestWinSec % 60}s</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
