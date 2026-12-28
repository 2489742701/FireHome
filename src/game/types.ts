export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'frontier' | 'veteran' | 'warlord';

export type ResourceType = 'wood' | 'stone' | 'gold' | 'food';

export interface ResourceBag {
  wood: number;
  stone: number;
  gold: number;
  food: number;
}

export type FactionId = 'player' | 'crimson' | 'cobalt' | 'emerald' | 'plum';

export interface FactionMeta {
  id: FactionId;
  name: string;
  color: string;
  light: string;
  dark: string;
  glow: string;
  personality: 'player' | 'aggressive' | 'builder' | 'scavenger' | 'balanced';
}

export const WORLD_WIDTH = 2800;
export const WORLD_HEIGHT = 2100;
export const VICTORY_SCORE = 650;
export const UPKEEP_INTERVAL = 24; // seconds between wall upkeep deductions
export const BASE_TERRITORY_RADIUS = 205;
export const BASE_CREW_CAP = 5;
export const PLAYER_MAX_HP = 120;
export const PLAYER_SPEED = 205;
export const DASH_COOLDOWN = 2.4;
export const DASH_DURATION = 0.19;
export const RESPAWN_TIME = 3.5;

export const FACTIONS: Record<FactionId, FactionMeta> = {
  player: {
    id: 'player',
    name: 'Amber Warden',
    color: '#f59e0b',
    light: '#fcd34d',
    dark: '#78350f',
    glow: 'rgba(245, 158, 11, 0.28)',
    personality: 'player',
  },
  crimson: {
    id: 'crimson',
    name: 'Redpine Raiders',
    color: '#dc2626',
    light: '#f87171',
    dark: '#7f1d1d',
    glow: 'rgba(220, 38, 38, 0.25)',
    personality: 'aggressive',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Bluewater Pact',
    color: '#2563eb',
    light: '#60a5fa',
    dark: '#1e3a8a',
    glow: 'rgba(37, 99, 235, 0.25)',
    personality: 'builder',
  },
  emerald: {
    id: 'emerald',
    name: 'Mossbound Clan',
    color: '#10b981',
    light: '#6ee7b7',
    dark: '#064e3b',
    glow: 'rgba(16, 185, 129, 0.25)',
    personality: 'scavenger',
  },
  plum: {
    id: 'plum',
    name: 'Duskvale Order',
    color: '#9333ea',
    light: '#c084fc',
    dark: '#581c87',
    glow: 'rgba(147, 51, 234, 0.25)',
    personality: 'balanced',
  },
};

export const RIVAL_IDS: FactionId[] = ['crimson', 'cobalt', 'emerald', 'plum'];

export type BuildingType =
  | 'watchtower'
  | 'lumber_mill'
  | 'quarry'
  | 'farm'
  | 'barracks'
  | 'brazier'
  | 'spike_trap';

export interface BuildingSpec {
  type: BuildingType;
  label: string;
  hotkey: string;
  summary: string;
  radius: number;
  maxHp: number;
  cost: ResourceBag;
  upgradeCostBase: ResourceBag;
  scoreValue: number;
  maxCount?: number;
}

export const BUILDING_SPECS: Record<BuildingType, BuildingSpec> = {
  watchtower: {
    type: 'watchtower',
    label: 'Watchtower',
    hotkey: '1',
    summary: 'Auto-fires arrows at nearby raiders',
    radius: 22,
    maxHp: 170,
    cost: { wood: 18, stone: 10, gold: 0, food: 0 },
    upgradeCostBase: { wood: 14, stone: 14, gold: 6, food: 0 },
    scoreValue: 35,
  },
  lumber_mill: {
    type: 'lumber_mill',
    label: 'Lumber Mill',
    hotkey: '2',
    summary: 'Produces Wood over time',
    radius: 24,
    maxHp: 140,
    cost: { wood: 14, stone: 8, gold: 0, food: 0 },
    upgradeCostBase: { wood: 12, stone: 12, gold: 4, food: 0 },
    scoreValue: 30,
  },
  quarry: {
    type: 'quarry',
    label: 'Quarry Rig',
    hotkey: '3',
    summary: 'Produces Stone over time',
    radius: 24,
    maxHp: 165,
    cost: { wood: 18, stone: 6, gold: 4, food: 0 },
    upgradeCostBase: { wood: 14, stone: 10, gold: 8, food: 0 },
    scoreValue: 35,
  },
  farm: {
    type: 'farm',
    label: 'Farm Plot',
    hotkey: '4',
    summary: 'Produces Food and heals nearby allies',
    radius: 25,
    maxHp: 110,
    cost: { wood: 12, stone: 4, gold: 0, food: 0 },
    upgradeCostBase: { wood: 10, stone: 8, gold: 4, food: 0 },
    scoreValue: 25,
  },
  barracks: {
    type: 'barracks',
    label: 'Barracks Tent',
    hotkey: '5',
    summary: '+2 crew cap and stronger teammates',
    radius: 27,
    maxHp: 190,
    cost: { wood: 22, stone: 12, gold: 10, food: 6 },
    upgradeCostBase: { wood: 16, stone: 16, gold: 12, food: 8 },
    scoreValue: 45,
    maxCount: 2,
  },
  brazier: {
    type: 'brazier',
    label: 'Beacon Brazier',
    hotkey: '6',
    summary: 'Expands territory walls and hearth glow',
    radius: 20,
    maxHp: 150,
    cost: { wood: 16, stone: 14, gold: 12, food: 0 },
    upgradeCostBase: { wood: 16, stone: 18, gold: 14, food: 0 },
    scoreValue: 50,
    maxCount: 2,
  },
  spike_trap: {
    type: 'spike_trap',
    label: 'Spike Trap',
    hotkey: '7',
    summary: 'Damages and slows enemy intruders',
    radius: 19,
    maxHp: 90,
    cost: { wood: 10, stone: 6, gold: 0, food: 0 },
    upgradeCostBase: { wood: 8, stone: 8, gold: 0, food: 0 },
    scoreValue: 18,
  },
};

export const BUILDING_LIST: BuildingSpec[] = [
  BUILDING_SPECS.watchtower,
  BUILDING_SPECS.lumber_mill,
  BUILDING_SPECS.quarry,
  BUILDING_SPECS.farm,
  BUILDING_SPECS.barracks,
  BUILDING_SPECS.brazier,
  BUILDING_SPECS.spike_trap,
];

export interface WallTierSpec {
  tier: 1 | 2 | 3;
  name: string;
  segmentHp: number;
  upgradeCost: ResourceBag;
  upkeep: ResourceBag;
  repairCostPerSegment: ResourceBag;
}

export const WALL_TIERS: Record<1 | 2 | 3, WallTierSpec> = {
  1: {
    tier: 1,
    name: 'Timber Palisade',
    segmentHp: 125,
    upgradeCost: { wood: 0, stone: 0, gold: 0, food: 0 },
    upkeep: { wood: 6, stone: 0, gold: 0, food: 0 },
    repairCostPerSegment: { wood: 2, stone: 0, gold: 0, food: 0 },
  },
  2: {
    tier: 2,
    name: 'Reinforced Stone Wall',
    segmentHp: 260,
    upgradeCost: { wood: 26, stone: 28, gold: 8, food: 0 },
    upkeep: { wood: 6, stone: 6, gold: 0, food: 0 },
    repairCostPerSegment: { wood: 2, stone: 2, gold: 0, food: 0 },
  },
  3: {
    tier: 3,
    name: 'Iron-Bound Bastion',
    segmentHp: 440,
    upgradeCost: { wood: 32, stone: 48, gold: 24, food: 0 },
    upkeep: { wood: 4, stone: 8, gold: 5, food: 0 },
    repairCostPerSegment: { wood: 1, stone: 3, gold: 1, food: 0 },
  },
};

export type TeammateRole = 'swordsman' | 'gatherer' | 'archer';
export type TeammateOrder = 'follow' | 'guard' | 'gather';

export interface TeammateSpec {
  role: TeammateRole;
  label: string;
  summary: string;
  cost: ResourceBag;
  hp: number;
  damage: number;
  range: number;
  speed: number;
  defaultOrder: TeammateOrder;
}

export const TEAMMATE_SPECS: Record<TeammateRole, TeammateSpec> = {
  swordsman: {
    role: 'swordsman',
    label: 'Swordsman',
    summary: 'Sturdy melee fighter for raids or gates',
    cost: { wood: 8, stone: 0, gold: 12, food: 10 },
    hp: 95,
    damage: 18,
    range: 34,
    speed: 158,
    defaultOrder: 'follow',
  },
  gatherer: {
    role: 'gatherer',
    label: 'Gatherer',
    summary: 'Harvests supplies and returns them home',
    cost: { wood: 10, stone: 0, gold: 8, food: 8 },
    hp: 65,
    damage: 9,
    range: 28,
    speed: 168,
    defaultOrder: 'gather',
  },
  archer: {
    role: 'archer',
    label: 'Archer',
    summary: 'Ranged bowman ideal for wall defense',
    cost: { wood: 14, stone: 0, gold: 15, food: 8 },
    hp: 70,
    damage: 15,
    range: 245,
    speed: 152,
    defaultOrder: 'guard',
  },
};

export type ResourceNodeKind = 'tree' | 'rock' | 'gold' | 'berry' | 'crate';

export interface ResourceNode {
  id: number;
  kind: ResourceNodeKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  yieldType: ResourceType;
  yieldAmount: number;
  respawnTimer: number;
  hitFlash: number;
  swayPhase: number;
  scale: number;
  variant: number;
}

export interface WallSegment {
  id: number;
  index: number;
  angle: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  isGate: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
  buildAnim: number; // 0..1 rising from ground
}

export interface Building {
  id: number;
  type: BuildingType;
  faction: FactionId;
  x: number;
  y: number;
  radius: number;
  tier: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  cooldown: number;
  prodTimer: number;
  hitFlash: number;
  buildAnim: number;
  angle: number;
}

export interface Campfire {
  id: number;
  x: number;
  y: number;
  owner: FactionId | null;
  claimProgress: number;
  claimingFaction: FactionId | null;
  hp: number;
  maxHp: number;
  radius: number;
  territoryRadius: number;
  wallTier: 1 | 2 | 3;
  walls: WallSegment[];
  buildings: Building[];
  stockpile: ResourceBag;
  upkeepTimer: number;
  upkeepHealthy: boolean;
  upkeepShortage: string;
  underAttackTimer: number;
  hitFlash: number;
  smokeTimer: number;
  bankedTotal: number;
  score: number;
  kills: number;
}

export interface Unit {
  id: number;
  faction: FactionId;
  isLeader: boolean;
  role: TeammateRole | 'leader';
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackCooldown: number;
  swingAnim: number;
  swingAngle: number;
  dashTimer: number;
  dashCooldown: number;
  dashVx: number;
  dashVy: number;
  hitFlash: number;
  slowTimer: number;
  walkPhase: number;
  carried: ResourceBag;
  carryCap: number;
  order: TeammateOrder;
  alive: boolean;
  respawnTimer: number;
  aiState: 'claim' | 'gather' | 'return' | 'raid' | 'defend' | 'flee' | 'follow' | 'roam';
  aiTimer: number;
  targetId: number | null;
  targetCampId: number | null;
  wanderX: number;
  wanderY: number;
}

export interface LootDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  resources: ResourceBag;
  age: number;
  ttl: number;
  bobPhase: number;
}

export interface Projectile {
  id: number;
  faction: FactionId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity?: number;
  kind?: 'dot' | 'spark' | 'smoke' | 'ring' | 'arc' | 'leaf';
  tx?: number;
  ty?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size?: number;
}

export interface RoadPath {
  points: { x: number; y: number }[];
}

export interface GroundDecal {
  x: number;
  y: number;
  radius: number;
  kind: 'tuft' | 'flower' | 'pebble' | 'leaf' | 'moss';
  angle: number;
  color: string;
}

export interface TeammateSnapshot {
  id: number;
  name: string;
  role: TeammateRole;
  order: TeammateOrder;
  hp: number;
  maxHp: number;
  carriedTotal: number;
}

export interface BuildingSnapshot {
  id: number;
  type: BuildingType;
  label: string;
  tier: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  upgradeCost: ResourceBag | null;
  refund: ResourceBag;
}

export interface RivalSummary {
  id: FactionId;
  name: string;
  color: string;
  score: number;
  alive: boolean;
  wallTier: 1 | 2 | 3;
  crewCount: number;
}

export interface MinimapSnapshot {
  playerX: number;
  playerY: number;
  camps: {
    x: number;
    y: number;
    owner: FactionId | null;
    color: string;
    territoryRadius: number;
    alive: boolean;
  }[];
  units: {
    x: number;
    y: number;
    faction: FactionId;
    isLeader: boolean;
    color: string;
  }[];
  loots: { x: number; y: number }[];
}

export interface HudSnapshot {
  gameState: GameState;
  elapsed: number;
  difficulty: Difficulty;
  hasClaimedCamp: boolean;
  inOwnTerritory: boolean;
  claimProgress: number;
  alertText: string;
  alertTone: 'info' | 'warn' | 'danger' | 'good';
  player: {
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnTimer: number;
    dashReady: number; // 0..1
    carried: ResourceBag;
    carriedTotal: number;
    carryCap: number;
    foodAvailable: number;
  };
  camp: {
    hp: number;
    maxHp: number;
    stockpile: ResourceBag;
    territoryRadius: number;
    wallTier: 1 | 2 | 3;
    wallCount: number;
    damagedWalls: number;
    breachedWalls: number;
    upkeepTimer: number;
    upkeepHealthy: boolean;
    upkeepShortage: string;
    underAttack: boolean;
    score: number;
    victoryScore: number;
    crewCap: number;
    crewCount: number;
    barracksCount: number;
    brazierCount: number;
  };
  teammates: TeammateSnapshot[];
  selectedBuilding: BuildingSnapshot | null;
  placingType: BuildingType | null;
  rivals: RivalSummary[];
  rivalsAlive: number;
  victory: boolean;
  endReason: string;
  stats: {
    score: number;
    time: number;
    kills: number;
    bankedTotal: number;
    buildingsBuilt: number;
    wallsUpgraded: number;
  };
  bestRecord: {
    highScore: number;
    wins: number;
    fastestWinSec: number | null;
  };
  minimap: MinimapSnapshot;
  muted: boolean;
  dayPhase: number;
}

export function emptyBag(): ResourceBag {
  return { wood: 0, stone: 0, gold: 0, food: 0 };
}

export function bagTotal(bag: ResourceBag): number {
  return bag.wood + bag.stone + bag.gold + bag.food;
}

export function canAfford(stock: ResourceBag, cost: ResourceBag): boolean {
  return (
    stock.wood >= cost.wood &&
    stock.stone >= cost.stone &&
    stock.gold >= cost.gold &&
    stock.food >= cost.food
  );
}

export function spendBag(stock: ResourceBag, cost: ResourceBag): void {
  stock.wood -= cost.wood;
  stock.stone -= cost.stone;
  stock.gold -= cost.gold;
  stock.food -= cost.food;
}

export function addBag(target: ResourceBag, delta: ResourceBag): void {
  target.wood += delta.wood;
  target.stone += delta.stone;
  target.gold += delta.gold;
  target.food += delta.food;
}

export function bagScoreValue(bag: ResourceBag): number {
  return bag.wood * 1 + bag.stone * 1.5 + bag.gold * 3 + bag.food * 1;
}

export function buildingUpgradeCost(type: BuildingType, currentTier: 1 | 2 | 3): ResourceBag | null {
  if (currentTier >= 3) return null;
  const base = BUILDING_SPECS[type].upgradeCostBase;
  const mult = currentTier === 1 ? 1 : 1.75;
  return {
    wood: Math.round(base.wood * mult),
    stone: Math.round(base.stone * mult),
    gold: Math.round(base.gold * mult),
    food: Math.round(base.food * mult),
  };
}

export function buildingRefund(type: BuildingType, tier: 1 | 2 | 3): ResourceBag {
  const c = BUILDING_SPECS[type].cost;
  const factor = tier === 1 ? 0.5 : tier === 2 ? 0.8 : 1.1;
  return {
    wood: Math.floor(c.wood * factor),
    stone: Math.floor(c.stone * factor),
    gold: Math.floor(c.gold * factor),
    food: Math.floor(c.food * factor),
  };
}
