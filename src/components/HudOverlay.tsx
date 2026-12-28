import {
  Hammer,
  Shield,
  Users,
  Pause,
  Volume2,
  VolumeX,
  Heart,
  Backpack,
  Flame,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  hud: HudSnapshot;
  workbenchOpen: boolean;
  workbenchTab: 'build' | 'walls';
  crewOpen: boolean;
  onToggleWorkbench: (tab: 'build' | 'walls') => void;
  onToggleCrew: () => void;
  onQuickHeal: () => void;
  onPause: () => void;
  onToggleMute: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function HudOverlay({
  hud,
  workbenchOpen,
  workbenchTab,
  crewOpen,
  onToggleWorkbench,
  onToggleCrew,
  onQuickHeal,
  onPause,
  onToggleMute,
}: HudOverlayProps) {
  const stock = hud.camp.stockpile;
  const carried = hud.player.carried;
  const packPct = Math.min(100, (hud.player.carriedTotal / hud.player.carryCap) * 100);
  const hpPct = Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100));
  const scorePct = Math.min(100, (hud.camp.score / hud.camp.victoryScore) * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Hearth Banked Stockpile & Objective Score */}
        <div className="pointer-events-auto rounded-xl bg-[#161a16]/88 backdrop-blur-md border border-[#f3efe6]/16 px-4 py-2.5 shadow-lg space-y-1.5">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <span className="text-amber-300 font-semibold">W {stock.wood}</span>
            <span className="text-slate-300 font-semibold">S {stock.stone}</span>
            <span className="text-yellow-300 font-semibold">G {stock.gold}</span>
            <span className="text-rose-300 font-semibold">F {stock.food}</span>
            <span className="text-[#f3efe6]/25" aria-hidden="true">|</span>
            <span className="text-[#faf6ed] font-sans text-xs font-semibold tabular-nums">
              {hud.camp.score}/{hud.camp.victoryScore} Score
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#d6cec0]/75 tabular-nums">
            <div className="w-28 h-1.5 rounded-full bg-[#0c0f0c] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${scorePct}%` }}
              />
            </div>
            {hud.hasClaimedCamp ? (
              <span className={hud.camp.upkeepHealthy ? 'text-emerald-300/90' : 'text-rose-300 font-medium'}>
                {hud.camp.upkeepHealthy
                  ? `Walls T${hud.camp.wallTier} · Upkeep ${Math.ceil(hud.camp.upkeepTimer)}s`
                  : `Walls decaying · ${hud.camp.upkeepShortage}`}
              </span>
            ) : (
              <span className="text-amber-300">No campfire claimed yet</span>
            )}
          </div>
        </div>

        {/* Top-Center: Contextual Slim Alert Banner */}
        <div className="flex-1 flex justify-center">
          {(hud.alertText || hud.camp.underAttack || !hud.hasClaimedCamp) && (
            <div
              className={`rounded-lg px-4 py-2 text-xs font-medium shadow-lg backdrop-blur-md border whitespace-nowrap ${
                hud.alertTone === 'danger' || hud.camp.underAttack
                  ? 'bg-rose-950/90 border-rose-500/50 text-rose-100'
                  : hud.alertTone === 'warn'
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                    : hud.alertTone === 'good'
                      ? 'bg-emerald-950/90 border-emerald-500/45 text-emerald-100'
                      : 'bg-[#161a16]/90 border-[#f3efe6]/16 text-[#faf6ed]'
              }`}
            >
              {hud.alertText
                ? hud.alertText
                : hud.camp.underAttack
                  ? 'Your campfire perimeter is under attack!'
                  : hud.claimProgress > 0
                    ? `Claiming campfire... ${Math.round(hud.claimProgress * 100)}%`
                    : 'Walk into the nearby campfire ring to claim your territory'}
            </div>
          )}
        </div>

        {/* Top-Right: Rivals Counter, Controls & Minimap */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-[#161a16]/88 backdrop-blur-md border border-[#f3efe6]/16 px-3 py-2 shadow-lg text-xs">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span className="tabular-nums text-[#faf6ed] whitespace-nowrap">
              {hud.rivalsAlive} rivals active
            </span>
            <span className="text-[#f3efe6]/25" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#d6cec0]/80">{formatTime(hud.elapsed)}</span>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="ml-1 p-1 rounded hover:bg-[#f3efe6]/10 text-[#d6cec0]/80 hover:text-[#faf6ed] transition-colors"
            >
              {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="p-1 rounded hover:bg-[#f3efe6]/10 text-[#d6cec0]/80 hover:text-[#faf6ed] transition-colors"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
          <Minimap data={hud.minimap} />
        </div>
      </div>

      {/* Respawn overlay banner when player falls */}
      {!hud.player.alive && hud.hasClaimedCamp && (
        <div className="self-center rounded-xl bg-[#161a16]/94 border border-rose-500/40 px-6 py-3 text-center shadow-2xl">
          <p className="font-display text-lg text-[#faf6ed]">Recovering at Campfire</p>
          <p className="text-xs text-[#d6cec0]/80 mt-0.5 tabular-nums">
            Back in {hud.player.respawnTimer.toFixed(1)}s · Dropped loot can still be reclaimed
          </p>
        </div>
      )}

      {/* Bottom Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Vitals & Carried Pack */}
        <div className="pointer-events-auto rounded-xl bg-[#161a16]/90 backdrop-blur-md border border-[#f3efe6]/16 px-4 py-3 shadow-lg w-[268px] space-y-2.5">
          {/* HP */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#e6dfd1]/85 font-medium">Health</span>
              <span className="font-mono tabular-nums text-[#faf6ed]">
                {hud.player.hp}/{hud.player.maxHp}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#0d100d] overflow-hidden">
              <div
                className={`h-full transition-all ${hpPct > 45 ? 'bg-emerald-400' : hpPct > 22 ? 'bg-amber-400' : 'bg-rose-500'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Dash & Quick Heal */}
          <div className="flex items-center gap-2 text-xs">
            <div className="flex-1 space-y-1">
              <div className="flex justify-between text-[10px] text-[#d6cec0]/70">
                <span>Dash · Space</span>
                <span className="font-mono tabular-nums">
                  {hud.player.dashReady >= 1 ? 'Ready' : `${Math.round(hud.player.dashReady * 100)}%`}
                </span>
              </div>
              <div className="w-full h-1 rounded-full bg-[#0d100d] overflow-hidden">
                <div
                  className="h-full bg-amber-300 transition-all"
                  style={{ width: `${hud.player.dashReady * 100}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={onQuickHeal}
              disabled={!hud.player.alive || hud.player.foodAvailable < 5 || hud.player.hp >= hud.player.maxHp}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#232b23] hover:bg-emerald-900/60 disabled:opacity-45 text-emerald-200 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Heart className="w-3 h-3" />
              Heal (Q)
            </button>
          </div>

          {/* Carried Pack (Return to campfire alive!) */}
          <div className="border-t border-[#f3efe6]/12 pt-2 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-amber-200 font-medium">
                <Backpack className="w-3.5 h-3.5" />
                Carried Pack
              </span>
              <span className="font-mono tabular-nums text-[#faf6ed]">
                {hud.player.carriedTotal}/{hud.player.carryCap}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#0d100d] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${packPct}%` }}
              />
            </div>
            {hud.player.carriedTotal > 0 ? (
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#d6cec0]/85">
                <span>
                  {carried.wood}W · {carried.stone}S · {carried.gold}G · {carried.food}F
                </span>
                <span className="font-sans text-[10px] text-amber-300">
                  {hud.inOwnTerritory ? 'Banking' : 'Return home'}
                </span>
              </div>
            ) : (
              <p className="text-[10px] text-[#d6cec0]/60">
                Chop trees, mine stone &amp; gold, then bring loot back alive.
              </p>
            )}
          </div>
        </div>

        {/* Bottom-Center: Primary Action Dock */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#161a16]/90 backdrop-blur-md border border-[#f3efe6]/16 p-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => onToggleWorkbench('build')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              workbenchOpen && workbenchTab === 'build'
                ? 'bg-amber-500 text-[#141814]'
                : 'text-[#faf6ed] hover:bg-[#f3efe6]/10'
            }`}
          >
            <Hammer className="w-4 h-4" />
            Workbench
            <span className="text-[10px] opacity-65 font-mono">B</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleWorkbench('walls')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              workbenchOpen && workbenchTab === 'walls'
                ? 'bg-amber-500 text-[#141814]'
                : !hud.camp.upkeepHealthy
                  ? 'text-rose-300 hover:bg-rose-950/40'
                  : 'text-[#faf6ed] hover:bg-[#f3efe6]/10'
            }`}
          >
            <Shield className="w-4 h-4" />
            Walls
            <span className="text-[10px] opacity-65 font-mono">V</span>
          </button>
          <button
            type="button"
            onClick={onToggleCrew}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              crewOpen
                ? 'bg-amber-500 text-[#141814]'
                : 'text-[#faf6ed] hover:bg-[#f3efe6]/10'
            }`}
          >
            <Users className="w-4 h-4" />
            Crew
            <span className="text-[10px] font-mono tabular-nums opacity-75">
              {hud.camp.crewCount}/{hud.camp.crewCap}
            </span>
          </button>
        </div>

        {/* Bottom-Right: Compact Rival Standings */}
        <div className="hidden md:block pointer-events-auto rounded-xl bg-[#161a16]/86 backdrop-blur-md border border-[#f3efe6]/14 px-3.5 py-2.5 shadow-lg w-[196px]">
          <p className="text-[11px] text-[#d6cec0]/70 mb-1.5">Frontier Standings</p>
          <div className="space-y-1 text-xs">
            {hud.rivals.map((r) => (
              <div
                key={r.id}
                className={`flex items-center justify-between gap-2 ${r.alive ? 'text-[#e6dfd1]' : 'text-[#8c8578] line-through'}`}
              >
                <span className="truncate">{r.name}</span>
                <span className="font-mono tabular-nums text-[11px] shrink-0">
                  {r.alive ? r.score : 'Out'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
