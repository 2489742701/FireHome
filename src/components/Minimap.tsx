import { MinimapSnapshot, WORLD_HEIGHT, WORLD_WIDTH } from '../game/types';

interface MinimapProps {
  data: MinimapSnapshot;
}

export function Minimap({ data }: MinimapProps) {
  const w = 160;
  const h = 120;
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;

  return (
    <div className="relative w-[160px] h-[120px] rounded-lg overflow-hidden bg-[#1e271d]/90 border border-[#f3efe6]/20 shadow-lg">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block">
        {/* Subtle terrain grid rings */}
        <circle cx={w / 2} cy={h / 2} r={14} fill="rgba(235, 208, 142, 0.2)" stroke="rgba(235, 208, 142, 0.4)" strokeWidth="1" />

        {/* Roads toward center */}
        {data.camps.map((c, idx) => (
          <line
            key={`road-${idx}`}
            x1={c.x * sx}
            y1={c.y * sy}
            x2={w / 2}
            y2={h / 2}
            stroke="rgba(168, 146, 108, 0.35)"
            strokeWidth="1.5"
          />
        ))}

        {/* Campfire territory rings & cores */}
        {data.camps.map((c, idx) => (
          <g key={`camp-${idx}`}>
            {c.owner && (
              <circle
                cx={c.x * sx}
                cy={c.y * sy}
                r={Math.max(6, c.territoryRadius * sx)}
                fill={c.color}
                fillOpacity={0.2}
                stroke={c.color}
                strokeWidth="1"
              />
            )}
            <circle
              cx={c.x * sx}
              cy={c.y * sy}
              r={c.owner ? 3.5 : 3}
              fill={c.owner ? c.color : '#fde68a'}
              stroke="#141814"
              strokeWidth="0.9"
            />
          </g>
        ))}

        {/* Dropped loot satchels */}
        {data.loots.map((l, idx) => (
          <circle key={`loot-${idx}`} cx={l.x * sx} cy={l.y * sy} r={1.8} fill="#facc15" />
        ))}

        {/* Active units */}
        {data.units.map((u, idx) => (
          <circle
            key={`unit-${idx}`}
            cx={u.x * sx}
            cy={u.y * sy}
            r={u.faction === 'player' && u.isLeader ? 3.2 : u.isLeader ? 2.5 : 1.7}
            fill={u.faction === 'player' && u.isLeader ? '#fef08a' : u.color}
            stroke={u.isLeader ? '#111411' : 'none'}
            strokeWidth="0.8"
          />
        ))}
      </svg>
    </div>
  );
}
