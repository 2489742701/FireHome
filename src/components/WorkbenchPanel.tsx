import { X, Hammer, ShieldCheck, Wrench, Trash2, ArrowUp } from 'lucide-react';
import {
  BUILDING_LIST,
  BuildingType,
  HudSnapshot,
  ResourceBag,
  WALL_TIERS,
  canAfford,
} from '../game/types';

interface WorkbenchPanelProps {
  tab: 'build' | 'walls';
  onTabChange: (tab: 'build' | 'walls') => void;
  hud: HudSnapshot;
  onClose: () => void;
  onSelectPlacing: (type: BuildingType | null) => void;
  onUpgradeWalls: () => void;
  onRepairWalls: () => void;
  onUpgradeBuilding: () => void;
  onDemolishBuilding: () => void;
}

function CostLine({ cost, stock }: { cost: ResourceBag; stock: ResourceBag }) {
  const parts: { label: string; val: number; ok: boolean }[] = [];
  if (cost.wood > 0) parts.push({ label: 'W', val: cost.wood, ok: stock.wood >= cost.wood });
  if (cost.stone > 0) parts.push({ label: 'S', val: cost.stone, ok: stock.stone >= cost.stone });
  if (cost.gold > 0) parts.push({ label: 'G', val: cost.gold, ok: stock.gold >= cost.gold });
  if (cost.food > 0) parts.push({ label: 'F', val: cost.food, ok: stock.food >= cost.food });

  return (
    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
      {parts.map((p) => (
        <span key={p.label} className={p.ok ? 'text-[#e6dfd1]/85' : 'text-rose-400'}>
          {p.val}
          {p.label}
        </span>
      ))}
    </div>
  );
}

export function WorkbenchPanel({
  tab,
  onTabChange,
  hud,
  onClose,
  onSelectPlacing,
  onUpgradeWalls,
  onRepairWalls,
  onUpgradeBuilding,
  onDemolishBuilding,
}: WorkbenchPanelProps) {
  const stock = hud.camp.stockpile;
  const currentWall = WALL_TIERS[hud.camp.wallTier];
  const nextWall = hud.camp.wallTier < 3 ? WALL_TIERS[(hud.camp.wallTier + 1) as 2 | 3] : null;
  const needsRepair = hud.camp.damagedWalls > 0 || hud.camp.breachedWalls > 0;

  return (
    <aside className="fixed right-4 bottom-20 z-30 w-[332px] max-h-[68vh] flex flex-col rounded-xl bg-[#161a16]/94 backdrop-blur-md border border-[#f3efe6]/18 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#f3efe6]/12">
        <div className="flex items-center gap-2">
          <Hammer className="w-4 h-4 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-[#faf6ed]">Workbench</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close workbench"
          className="p-1.5 rounded-md text-[#d6cec0]/75 hover:text-[#faf6ed] hover:bg-[#f3efe6]/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented tabs */}
      <div className="px-4 pt-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0f130f]/80">
          <button
            type="button"
            onClick={() => onTabChange('build')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === 'build'
                ? 'bg-amber-500 text-[#141814]'
                : 'text-[#d6cec0]/80 hover:text-[#faf6ed]'
            }`}
          >
            Buildings
          </button>
          <button
            type="button"
            onClick={() => onTabChange('walls')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === 'walls'
                ? 'bg-amber-500 text-[#141814]'
                : 'text-[#d6cec0]/80 hover:text-[#faf6ed]'
            }`}
          >
            Territory Walls
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 overflow-y-auto panel-scroll space-y-3">
        {!hud.hasClaimedCamp && (
          <p className="text-xs text-amber-300/90 leading-relaxed">
            Claim a campfire first to unlock building placement and automatic perimeter walls.
          </p>
        )}

        {/* Selected placed building inspector */}
        {hud.selectedBuilding && tab === 'build' && (
          <div className="pb-3 border-b border-[#f3efe6]/14 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold text-[#faf6ed]">
                {hud.selectedBuilding.label} · Tier {hud.selectedBuilding.tier}
              </p>
              <span className="text-xs font-mono tabular-nums text-[#d6cec0]/75">
                {hud.selectedBuilding.hp}/{hud.selectedBuilding.maxHp} HP
              </span>
            </div>
            <div className="flex items-center gap-2">
              {hud.selectedBuilding.upgradeCost ? (
                <button
                  type="button"
                  onClick={onUpgradeBuilding}
                  disabled={!canAfford(stock, hud.selectedBuilding.upgradeCost)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-[#2a2f2a] disabled:text-[#8f897e] text-[#141814] text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  Upgrade
                </button>
              ) : (
                <span className="flex-1 text-xs text-amber-300 font-medium">Max Tier</span>
              )}
              <button
                type="button"
                onClick={onDemolishBuilding}
                className="flex items-center gap-1 px-3 py-2 rounded-lg bg-[#242924] hover:bg-rose-900/60 text-[#e6dfd1] text-xs font-medium whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
            {hud.selectedBuilding.upgradeCost && (
              <CostLine cost={hud.selectedBuilding.upgradeCost} stock={stock} />
            )}
          </div>
        )}

        {tab === 'build' ? (
          <div className="space-y-1.5">
            {hud.placingType && (
              <div className="flex items-center justify-between text-xs text-amber-300 pb-1">
                <span>Click inside your camp to place · Right-click cancels</span>
                <button
                  type="button"
                  onClick={() => onSelectPlacing(null)}
                  className="underline hover:text-amber-200 whitespace-nowrap ml-2"
                >
                  Cancel
                </button>
              </div>
            )}
            {BUILDING_LIST.map((spec) => {
              const affordable = hud.hasClaimedCamp && canAfford(stock, spec.cost);
              const active = hud.placingType === spec.type;
              const currentCount =
                spec.type === 'barracks'
                  ? hud.camp.barracksCount
                  : spec.type === 'brazier'
                    ? hud.camp.brazierCount
                    : 0;
              const maxed = spec.maxCount !== undefined && currentCount >= spec.maxCount;
              return (
                <button
                  key={spec.type}
                  type="button"
                  disabled={!hud.hasClaimedCamp || maxed}
                  onClick={() => onSelectPlacing(active ? null : spec.type)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/70'
                      : affordable && !maxed
                        ? 'bg-[#202620]/70 hover:bg-[#272e27] border-[#f3efe6]/10'
                        : 'bg-[#1a1e1a]/50 border-[#f3efe6]/8 opacity-65'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#faf6ed]">
                      {spec.label}
                      {spec.maxCount !== undefined && (
                        <span className="ml-1.5 text-[11px] font-mono text-[#d6cec0]/65">
                          {currentCount}/{spec.maxCount}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] font-mono text-[#d6cec0]/50">{spec.hotkey}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#d6cec0]/75">{spec.summary}</p>
                  <div className="mt-1.5">
                    {maxed ? (
                      <span className="text-[11px] text-amber-300/80">Build limit reached</span>
                    ) : (
                      <CostLine cost={spec.cost} stock={stock} />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#faf6ed]">
                  {currentWall.name} · Tier {hud.camp.wallTier}
                </p>
                <p className="text-xs text-[#d6cec0]/75 mt-0.5 tabular-nums">
                  {hud.camp.wallCount} segments · {hud.camp.territoryRadius}px radius
                </p>
              </div>
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${
                  hud.camp.upkeepHealthy ? 'text-emerald-400' : 'text-rose-400'
                }`}
              />
            </div>

            {/* Wall health & maintenance breakdown */}
            <div className="space-y-2 border-t border-b border-[#f3efe6]/12 py-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#d6cec0]/80">Maintenance Cycle</span>
                <span className="font-mono tabular-nums text-[#faf6ed]">
                  {Math.ceil(hud.camp.upkeepTimer)}s
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#0e120e] overflow-hidden">
                <div
                  className={`h-full transition-all ${hud.camp.upkeepHealthy ? 'bg-emerald-400' : 'bg-rose-400'}`}
                  style={{ width: `${Math.max(4, (1 - hud.camp.upkeepTimer / 24) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#d6cec0]/80">Upkeep per cycle</span>
                <CostLine cost={currentWall.upkeep} stock={stock} />
              </div>
              <p className={`text-[11px] ${hud.camp.upkeepHealthy ? 'text-emerald-300/90' : 'text-rose-300'}`}>
                {hud.camp.upkeepHealthy
                  ? 'Healthy · Auto-repairs damaged walls on upkeep'
                  : `Decaying · Missing ${hud.camp.upkeepShortage}`}
              </p>
              {needsRepair && (
                <p className="text-[11px] text-amber-300 tabular-nums">
                  {hud.camp.breachedWalls > 0 ? `${hud.camp.breachedWalls} breached` : ''}
                  {hud.camp.breachedWalls > 0 && hud.camp.damagedWalls > 0 ? ' · ' : ''}
                  {hud.camp.damagedWalls > 0 ? `${hud.camp.damagedWalls} damaged` : ''}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={!hud.hasClaimedCamp || !needsRepair}
                onClick={onRepairWalls}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#262d26] hover:bg-[#313a31] disabled:opacity-45 text-[#faf6ed] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                <Wrench className="w-3.5 h-3.5" />
                Repair All Segments
              </button>

              {nextWall ? (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={!hud.hasClaimedCamp || !canAfford(stock, nextWall.upgradeCost)}
                    onClick={onUpgradeWalls}
                    className="w-full px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-[#2a2f2a] disabled:text-[#8f897e] text-[#141814] text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    Upgrade to {nextWall.name}
                  </button>
                  <div className="flex items-center justify-between text-[11px] text-[#d6cec0]/75">
                    <span>Upgrade cost</span>
                    <CostLine cost={nextWall.upgradeCost} stock={stock} />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-amber-300 font-medium text-center pt-1">
                  Perimeter walls at maximum bastion tier
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
