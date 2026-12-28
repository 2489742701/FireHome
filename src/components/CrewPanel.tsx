import { X, Users, UserMinus } from 'lucide-react';
import {
  HudSnapshot,
  TEAMMATE_SPECS,
  TeammateOrder,
  TeammateRole,
  canAfford,
} from '../game/types';

interface CrewPanelProps {
  hud: HudSnapshot;
  onClose: () => void;
  onRecruit: (role: TeammateRole) => void;
  onSetOrder: (unitId: number, order: TeammateOrder) => void;
  onSetAllOrder: (order: TeammateOrder) => void;
  onDismiss: (unitId: number) => void;
}

const ROLE_ORDER: TeammateRole[] = ['swordsman', 'gatherer', 'archer'];
const ORDERS: { id: TeammateOrder; label: string }[] = [
  { id: 'follow', label: 'Follow' },
  { id: 'guard', label: 'Guard' },
  { id: 'gather', label: 'Gather' },
];

export function CrewPanel({
  hud,
  onClose,
  onRecruit,
  onSetOrder,
  onSetAllOrder,
  onDismiss,
}: CrewPanelProps) {
  const stock = hud.camp.stockpile;
  const full = hud.camp.crewCount >= hud.camp.crewCap;

  return (
    <aside className="fixed left-4 bottom-24 z-30 w-[348px] max-h-[66vh] flex flex-col rounded-xl bg-[#161a16]/94 backdrop-blur-md border border-[#f3efe6]/18 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#f3efe6]/12">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-[#faf6ed]">Crew &amp; Orders</h2>
          <span className="text-xs font-mono tabular-nums text-[#d6cec0]/70">
            {hud.camp.crewCount}/{hud.camp.crewCap}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close crew panel"
          className="p-1.5 rounded-md text-[#d6cec0]/75 hover:text-[#faf6ed] hover:bg-[#f3efe6]/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 overflow-y-auto panel-scroll space-y-4">
        {/* Recruit section */}
        <div className="space-y-2">
          <p className="text-xs text-[#d6cec0]/75">Recruit Teammate</p>
          {ROLE_ORDER.map((role) => {
            const spec = TEAMMATE_SPECS[role];
            const ok = hud.hasClaimedCamp && !full && canAfford(stock, spec.cost);
            return (
              <div
                key={role}
                className="flex items-center justify-between gap-3 py-2 border-b border-[#f3efe6]/10 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#faf6ed]">{spec.label}</p>
                  <p className="text-[11px] text-[#d6cec0]/70 truncate">{spec.summary}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums">
                    {spec.cost.wood > 0 && (
                      <span className={stock.wood >= spec.cost.wood ? 'text-[#e6dfd1]/80' : 'text-rose-400'}>
                        {spec.cost.wood}W
                      </span>
                    )}
                    {spec.cost.gold > 0 && (
                      <span className={stock.gold >= spec.cost.gold ? 'text-[#e6dfd1]/80' : 'text-rose-400'}>
                        {spec.cost.gold}G
                      </span>
                    )}
                    {spec.cost.food > 0 && (
                      <span className={stock.food >= spec.cost.food ? 'text-[#e6dfd1]/80' : 'text-rose-400'}>
                        {spec.cost.food}F
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!ok}
                  onClick={() => onRecruit(role)}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-[#2a2f2a] disabled:text-[#8f897e] text-[#141814] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  Recruit
                </button>
              </div>
            );
          })}
          {full && (
            <p className="text-[11px] text-amber-300">
              Crew cap reached · Build a Barracks Tent to recruit more.
            </p>
          )}
        </div>

        {/* Squad-wide quick orders */}
        {hud.teammates.length > 0 && (
          <div className="space-y-2.5 border-t border-[#f3efe6]/14 pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#d6cec0]/75">Active Roster</p>
              <div className="flex items-center gap-1">
                {ORDERS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onSetAllOrder(o.id)}
                    className="px-2 py-1 rounded bg-[#232923] hover:bg-[#303830] text-[10px] font-medium text-[#e6dfd1] whitespace-nowrap transition-colors"
                  >
                    All {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {hud.teammates.map((m) => (
                <div key={m.id} className="space-y-1.5 pb-2 border-b border-[#f3efe6]/10 last:border-b-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-[#faf6ed]">{m.name}</span>
                      <span className="mx-1.5 text-[#f3efe6]/30" aria-hidden="true">·</span>
                      <span className="text-xs text-[#d6cec0]/75 capitalize">{m.role}</span>
                      {m.carriedTotal > 0 && (
                        <>
                          <span className="mx-1.5 text-[#f3efe6]/30" aria-hidden="true">·</span>
                          <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                            {m.carriedTotal} loot
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-[#d6cec0]/75">
                        {m.hp}/{m.maxHp}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDismiss(m.id)}
                        title="Dismiss teammate"
                        aria-label={`Dismiss ${m.name}`}
                        className="p-1 rounded text-[#d6cec0]/50 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {/* Segmented order toggle */}
                  <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0f130f]/80">
                    {ORDERS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => onSetOrder(m.id, o.id)}
                        className={`flex-1 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                          m.order === o.id
                            ? 'bg-amber-500 text-[#141814]'
                            : 'text-[#d6cec0]/75 hover:text-[#faf6ed]'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
