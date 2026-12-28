import { sound } from './audio';
import {
  BASE_CREW_CAP,
  BASE_TERRITORY_RADIUS,
  BUILDING_SPECS,
  Building,
  BuildingType,
  Campfire,
  DASH_COOLDOWN,
  DASH_DURATION,
  Difficulty,
  FACTIONS,
  FactionId,
  FloatingText,
  GameState,
  GroundDecal,
  HudSnapshot,
  LootDrop,
  PLAYER_MAX_HP,
  PLAYER_SPEED,
  Particle,
  Projectile,
  RESPAWN_TIME,
  RIVAL_IDS,
  ResourceBag,
  ResourceNode,
  RoadPath,
  TEAMMATE_SPECS,
  TeammateOrder,
  TeammateRole,
  UPKEEP_INTERVAL,
  Unit,
  VICTORY_SCORE,
  WALL_TIERS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WallSegment,
  addBag,
  bagScoreValue,
  bagTotal,
  buildingRefund,
  buildingUpgradeCost,
  canAfford,
  emptyBag,
  spendBag,
} from './types';
import { generateWorld } from './worldGen';

const STORAGE_KEY = 'hearthbound_records_v1';

interface SavedRecords {
  highScore: number;
  wins: number;
  fastestWinSec: number | null;
}

const MATE_NAMES = [
  'Rowan', 'Bram', 'Tessa', 'Milo', 'Sera', 'Alden', 'Nora', 'Fen', 'Kael', 'Wren',
  'Orin', 'Lina', 'Dax', 'Hana', 'Corin', 'Vera', 'Joss', 'Mira', 'Toby', 'Edda',
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { d: number; cx: number; cy: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return { d: dist(px, py, x1, y1), cx: x1, cy: y1 };
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { d: Math.hypot(px - cx, py - cy), cx, cy };
}

function loadRecords(): SavedRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { highScore: 0, wins: 0, fastestWinSec: null };
    const parsed = JSON.parse(raw) as Partial<SavedRecords>;
    return {
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      fastestWinSec: typeof parsed.fastestWinSec === 'number' ? parsed.fastestWinSec : null,
    };
  } catch {
    return { highScore: 0, wins: 0, fastestWinSec: null };
  }
}

function saveRecords(r: SavedRecords): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
  } catch {
    // ignore storage errors
  }
}

export class GameEngine {
  public gameState: GameState = 'TITLE_MENU';
  public difficulty: Difficulty = 'veteran';
  public elapsed = 0;
  public dayPhase = 0; // cycles slowly for warm dusk ambiance

  public campfires: Campfire[] = [];
  public nodes: ResourceNode[] = [];
  public roads: RoadPath[] = [];
  public decals: GroundDecal[] = [];
  public units: Unit[] = [];
  public loots: LootDrop[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public centerClearing = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 225 };

  public camX = WORLD_WIDTH / 2;
  public camY = WORLD_HEIGHT / 2;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitStop = 0;

  // Player controls
  public keys = new Set<string>();
  public mouseScreenX = 0;
  public mouseScreenY = 0;
  public mouseWorldX = WORLD_WIDTH / 2;
  public mouseWorldY = WORLD_HEIGHT / 2;
  public mouseDown = false;
  public viewportW = 1280;
  public viewportH = 720;

  public placingType: BuildingType | null = null;
  public selectedBuildingId: number | null = null;

  public victory = false;
  public endReason = '';
  public buildingsBuilt = 0;
  public wallsUpgraded = 0;
  public records: SavedRecords = loadRecords();

  private alertText = '';
  private alertTone: 'info' | 'warn' | 'danger' | 'good' = 'info';
  private alertTimer = 0;

  private nextUnitId = 1;
  private nextWallId = 1;
  private nextBuildingId = 1;
  private nextLootId = 1;
  private nextProjId = 1;
  private hudEmitTimer = 0;
  private nameIdx = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;

  constructor(onHudUpdate: (snap: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.initWorld('veteran', true);
  }

  public initWorld(difficulty: Difficulty, stayOnTitle = false): void {
    this.difficulty = difficulty;
    const world = generateWorld(Date.now() + Math.random() * 10000);
    this.campfires = world.campfires;
    this.nodes = world.nodes;
    this.roads = world.roads;
    this.decals = world.decals;
    this.centerClearing = world.centerClearing;

    this.units = [];
    this.loots = [];
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.elapsed = 0;
    this.dayPhase = 0.1;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitStop = 0;
    this.placingType = null;
    this.selectedBuildingId = null;
    this.victory = false;
    this.endReason = '';
    this.buildingsBuilt = 0;
    this.wallsUpgraded = 0;
    this.nextUnitId = 1;
    this.nextWallId = 1;
    this.nextBuildingId = 1;
    this.nextLootId = 1;
    this.nextProjId = 1;
    this.alertText = '';
    this.alertTimer = 0;

    // Spawn player leader right below campfire #0
    const player: Unit = {
      id: this.nextUnitId++,
      faction: 'player',
      isLeader: true,
      role: 'leader',
      name: FACTIONS.player.name,
      x: world.playerSpawn.x,
      y: world.playerSpawn.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: 15,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      speed: PLAYER_SPEED,
      attackCooldown: 0,
      swingAnim: 0,
      swingAngle: -Math.PI / 2,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      hitFlash: 0,
      slowTimer: 0,
      walkPhase: 0,
      carried: emptyBag(),
      carryCap: 90,
      order: 'follow',
      alive: true,
      respawnTimer: 0,
      aiState: 'roam',
      aiTimer: 0,
      targetId: null,
      targetCampId: null,
      wanderX: world.playerSpawn.x,
      wanderY: world.playerSpawn.y,
    };
    this.units.push(player);

    // Spawn 4 rival leaders near campfires #1..4
    RIVAL_IDS.forEach((fid, idx) => {
      const c = this.campfires[idx + 1];
      const angle = Math.atan2(this.centerClearing.y - c.y, this.centerClearing.x - c.x);
      const sx = c.x + Math.cos(angle) * 76;
      const sy = c.y + Math.sin(angle) * 76;
      const hpBoost = difficulty === 'warlord' ? 28 : difficulty === 'veteran' ? 10 : -15;
      this.units.push({
        id: this.nextUnitId++,
        faction: fid,
        isLeader: true,
        role: 'leader',
        name: FACTIONS[fid].name,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        angle,
        radius: 15,
        hp: 105 + hpBoost,
        maxHp: 105 + hpBoost,
        speed: difficulty === 'warlord' ? 172 : difficulty === 'veteran' ? 160 : 145,
        attackCooldown: 0,
        swingAnim: 0,
        swingAngle: angle,
        dashTimer: 0,
        dashCooldown: 0,
        dashVx: 0,
        dashVy: 0,
        hitFlash: 0,
        slowTimer: 0,
        walkPhase: 0,
        carried: emptyBag(),
        carryCap: 75,
        order: 'follow',
        alive: true,
        respawnTimer: 0,
        aiState: 'claim',
        aiTimer: 0.2,
        targetId: null,
        targetCampId: c.id,
        wanderX: c.x,
        wanderY: c.y,
      });
    });

    this.camX = stayOnTitle ? this.campfires[0].x : player.x;
    this.camY = stayOnTitle ? this.campfires[0].y - 40 : player.y;

    this.gameState = stayOnTitle ? 'TITLE_MENU' : 'PLAYING';
    if (!stayOnTitle) {
      this.showAlert('Step into the nearby campfire ring to claim your territory', 'info', 6);
    }
    this.emitHud();
  }

  public startGame(difficulty: Difficulty): void {
    this.initWorld(difficulty, false);
    sound.claimCamp();
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.mouseDown = false;
      this.keys.clear();
      this.emitHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.initWorld(this.difficulty, true);
  }

  public toggleMute(): void {
    sound.toggleMute();
    this.emitHud();
  }

  public setViewport(w: number, h: number): void {
    this.viewportW = Math.max(1, w);
    this.viewportH = Math.max(1, h);
  }

  public setMouseScreen(x: number, y: number): void {
    this.mouseScreenX = x;
    this.mouseScreenY = y;
    this.updateMouseWorld();
  }

  private updateMouseWorld(): void {
    this.mouseWorldX = this.camX - this.viewportW / 2 + this.mouseScreenX;
    this.mouseWorldY = this.camY - this.viewportH / 2 + this.mouseScreenY;
  }

  public setPlacingType(type: BuildingType | null): void {
    this.placingType = type;
    if (type) {
      this.selectedBuildingId = null;
    }
    this.emitHud();
  }

  public clearSelection(): void {
    this.placingType = null;
    this.selectedBuildingId = null;
    this.emitHud();
  }

  public getPlayer(): Unit | undefined {
    return this.units.find((u) => u.faction === 'player' && u.isLeader);
  }

  public getCampByOwner(faction: FactionId): Campfire | undefined {
    return this.campfires.find((c) => c.owner === faction && c.hp > 0);
  }

  public getCrewCap(camp: Campfire): number {
    let cap = BASE_CREW_CAP;
    for (const b of camp.buildings) {
      if (b.type === 'barracks') {
        cap += 1 + b.tier; // tier 1 = +2, tier 2 = +3, tier 3 = +4
      }
    }
    return cap;
  }

  public getTeammates(faction: FactionId): Unit[] {
    return this.units.filter((u) => u.faction === faction && !u.isLeader && u.alive);
  }

  public showAlert(text: string, tone: 'info' | 'warn' | 'danger' | 'good', duration = 4): void {
    this.alertText = text;
    this.alertTone = tone;
    this.alertTimer = duration;
  }

  private addShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private addText(x: number, y: number, text: string, color: string, size = 13): void {
    this.texts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      size,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed = 110, kind: Particle['kind'] = 'dot'): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.5 + Math.random() * 3.5,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
        color,
        kind,
      });
    }
  }

  private spawnArc(x: number, y: number, tx: number, ty: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      tx,
      ty,
      size: 4.5,
      life: 0.42,
      maxLife: 0.42,
      color,
      kind: 'arc',
    });
  }

  // --- Territory & Auto-Wall Construction ---
  public rebuildWalls(camp: Campfire, preserveRatio = true): void {
    const segCount = 16;
    const tierSpec = WALL_TIERS[camp.wallTier];
    const oldHpByIndex = new Map<number, number>();
    if (preserveRatio && camp.walls.length === segCount) {
      camp.walls.forEach((w) => oldHpByIndex.set(w.index, w.hp / Math.max(1, w.maxHp)));
    }

    const r = camp.territoryRadius;
    const walls: WallSegment[] = [];
    for (let i = 0; i < segCount; i++) {
      const a1 = (i / segCount) * Math.PI * 2;
      const a2 = ((i + 1) / segCount) * Math.PI * 2;
      const midA = (a1 + a2) / 2;
      // 4 cardinal gates (indices 0, 4, 8, 12) let friendly units glide freely
      const isGate = i % 4 === 0;
      const gapShrink = isGate ? 0.04 : 0.0;
      const x1 = camp.x + Math.cos(a1 + gapShrink) * r;
      const y1 = camp.y + Math.sin(a1 + gapShrink) * r;
      const x2 = camp.x + Math.cos(a2 - gapShrink) * r;
      const y2 = camp.y + Math.sin(a2 - gapShrink) * r;
      const maxHp = isGate ? Math.round(tierSpec.segmentHp * 0.85) : tierSpec.segmentHp;
      const ratio = oldHpByIndex.has(i) ? oldHpByIndex.get(i)! : 1;
      walls.push({
        id: this.nextWallId++,
        index: i,
        angle: midA,
        x1,
        y1,
        x2,
        y2,
        mx: (x1 + x2) / 2,
        my: (y1 + y2) / 2,
        isGate,
        hp: preserveRatio ? Math.max(0, Math.round(maxHp * ratio)) : maxHp,
        maxHp,
        hitFlash: 0,
        buildAnim: preserveRatio ? 1 : 0,
      });
    }
    camp.walls = walls;
  }

  private recomputeTerritoryRadius(camp: Campfire): void {
    let r = BASE_TERRITORY_RADIUS;
    for (const b of camp.buildings) {
      if (b.type === 'brazier') {
        r += 42 + (b.tier - 1) * 20;
      }
    }
    if (Math.abs(r - camp.territoryRadius) > 1) {
      camp.territoryRadius = r;
      this.rebuildWalls(camp, true);
    }
  }

  private recomputeCampScore(camp: Campfire): void {
    let s = camp.bankedTotal;
    for (const b of camp.buildings) {
      s += BUILDING_SPECS[b.type].scoreValue * b.tier;
    }
    s += (camp.wallTier - 1) * 65;
    s += camp.kills * 45;
    camp.score = Math.round(s);
  }

  private claimCampfire(camp: Campfire, faction: FactionId): void {
    camp.owner = faction;
    camp.claimProgress = 1;
    camp.claimingFaction = null;
    camp.hp = camp.maxHp;
    camp.wallTier = 1;
    camp.territoryRadius = BASE_TERRITORY_RADIUS;
    camp.upkeepTimer = UPKEEP_INTERVAL;
    camp.upkeepHealthy = true;
    camp.upkeepShortage = '';
    // Starter hearth kit so player & rivals can immediately taste building and recruiting!
    camp.stockpile = { wood: 32, stone: 18, gold: 16, food: 16 };
    this.rebuildWalls(camp, false);
    this.spawnBurst(camp.x, camp.y, FACTIONS[faction].color, 26, 175, 'spark');
    this.particles.push({
      x: camp.x,
      y: camp.y,
      vx: 0,
      vy: 0,
      size: camp.territoryRadius,
      life: 0.65,
      maxLife: 0.65,
      color: FACTIONS[faction].color,
      kind: 'ring',
    });

    if (faction === 'player') {
      sound.claimCamp();
      this.addShake(7, 0.3);
      this.addText(camp.x, camp.y - 34, 'Campfire Claimed!', '#fcd34d', 17);
      this.showAlert('Perimeter walls raised! Gather supplies and bring them home alive.', 'good', 5);
    }
    this.emitHud();
  }

  // --- Player Actions ---
  public handleCanvasClick(button: number): void {
    if (this.gameState !== 'PLAYING') return;
    this.updateMouseWorld();

    if (button === 2) {
      if (this.placingType) {
        this.placingType = null;
        this.emitHud();
        return;
      }
      this.triggerDash();
      return;
    }

    // Placement mode
    if (this.placingType) {
      const ok = this.tryPlaceBuilding('player', this.placingType, this.mouseWorldX, this.mouseWorldY);
      if (ok && !this.keys.has('ShiftLeft') && !this.keys.has('ShiftRight')) {
        this.placingType = null;
      }
      this.emitHud();
      return;
    }

    // Check if clicking directly on one of player's placed buildings (only if close/not mid-combat click)
    const camp = this.getCampByOwner('player');
    if (camp && dist(this.mouseWorldX, this.mouseWorldY, camp.x, camp.y) < camp.territoryRadius + 10) {
      for (const b of camp.buildings) {
        if (dist(this.mouseWorldX, this.mouseWorldY, b.x, b.y) <= b.radius + 6) {
          this.selectedBuildingId = b.id;
          this.emitHud();
          return;
        }
      }
    }

    if (this.selectedBuildingId !== null) {
      this.selectedBuildingId = null;
      this.emitHud();
    }

    this.triggerPlayerSwing();
  }

  public triggerDash(): void {
    const p = this.getPlayer();
    if (!p || !p.alive || p.dashCooldown > 0 || p.dashTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.angle);
      dy = Math.sin(p.angle);
    } else {
      const l = Math.hypot(dx, dy);
      dx /= l;
      dy /= l;
    }
    p.dashVx = dx * 560;
    p.dashVy = dy * 560;
    p.dashTimer = DASH_DURATION;
    p.dashCooldown = DASH_COOLDOWN;
    this.spawnBurst(p.x, p.y, '#e7dec8', 8, 95, 'smoke');
    sound.dash();
  }

  public triggerQuickHeal(): void {
    const p = this.getPlayer();
    if (!p || !p.alive || p.hp >= p.maxHp) return;
    const camp = this.getCampByOwner('player');
    const foodCost = 5;
    if (p.carried.food >= foodCost) {
      p.carried.food -= foodCost;
    } else if (camp && camp.stockpile.food >= foodCost) {
      camp.stockpile.food -= foodCost;
    } else {
      this.showAlert('Need 5 Food to heal', 'warn', 2.2);
      return;
    }
    const healAmt = 40;
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    this.addText(p.x, p.y - 24, `+${healAmt} HP`, '#6ee7b7', 14);
    this.spawnBurst(p.x, p.y, '#6ee7b7', 10, 75, 'spark');
    sound.heal();
    this.emitHud();
  }

  public canPlaceBuildingAt(faction: FactionId, type: BuildingType, x: number, y: number): { ok: boolean; reason: string } {
    const camp = this.getCampByOwner(faction);
    if (!camp) return { ok: false, reason: 'Claim a campfire first' };
    const spec = BUILDING_SPECS[type];
    if (spec.maxCount) {
      const existing = camp.buildings.filter((b) => b.type === type).length;
      if (existing >= spec.maxCount) return { ok: false, reason: `Limit ${spec.maxCount} reached` };
    }
    if (!canAfford(camp.stockpile, spec.cost)) {
      return { ok: false, reason: 'Not enough banked supplies' };
    }
    const d = dist(x, y, camp.x, camp.y);
    if (d < camp.radius + spec.radius + 26) {
      return { ok: false, reason: 'Too close to campfire' };
    }
    if (d > camp.territoryRadius - spec.radius - 16) {
      return { ok: false, reason: 'Place inside territory walls' };
    }
    for (const b of camp.buildings) {
      if (dist(x, y, b.x, b.y) < b.radius + spec.radius + 14) {
        return { ok: false, reason: 'Overlaps another building' };
      }
    }
    return { ok: true, reason: '' };
  }

  public tryPlaceBuilding(faction: FactionId, type: BuildingType, x: number, y: number): boolean {
    const check = this.canPlaceBuildingAt(faction, type, x, y);
    if (!check.ok) {
      if (faction === 'player') {
        this.showAlert(check.reason, 'warn', 2.4);
      }
      return false;
    }
    const camp = this.getCampByOwner(faction)!;
    const spec = BUILDING_SPECS[type];
    spendBag(camp.stockpile, spec.cost);
    const b: Building = {
      id: this.nextBuildingId++,
      type,
      faction,
      x,
      y,
      radius: spec.radius,
      tier: 1,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      cooldown: 0.4,
      prodTimer: type === 'farm' ? 6 : 7,
      hitFlash: 0,
      buildAnim: 0,
      angle: 0,
    };
    camp.buildings.push(b);
    this.recomputeTerritoryRadius(camp);
    this.recomputeCampScore(camp);
    this.spawnBurst(x, y, '#f5d08a', 12, 90, 'smoke');

    if (faction === 'player') {
      this.buildingsBuilt++;
      sound.build();
      this.addText(x, y - 24, `${spec.label} built`, '#fcd34d', 13);
      if (type === 'brazier') {
        this.showAlert('Territory expanded and perimeter walls extended', 'good', 3);
      }
    }
    return true;
  }

  public upgradeSelectedBuilding(): void {
    const camp = this.getCampByOwner('player');
    if (!camp || this.selectedBuildingId === null) return;
    const b = camp.buildings.find((it) => it.id === this.selectedBuildingId);
    if (!b || b.tier >= 3) return;
    const cost = buildingUpgradeCost(b.type, b.tier);
    if (!cost || !canAfford(camp.stockpile, cost)) {
      this.showAlert('Not enough banked supplies to upgrade', 'warn', 2.4);
      return;
    }
    spendBag(camp.stockpile, cost);
    b.tier = (b.tier + 1) as 2 | 3;
    const newMax = Math.round(BUILDING_SPECS[b.type].maxHp * (b.tier === 2 ? 1.5 : 2.15));
    b.maxHp = newMax;
    b.hp = newMax;
    b.buildAnim = 0.25;
    this.recomputeTerritoryRadius(camp);
    this.recomputeCampScore(camp);
    sound.build();
    this.spawnBurst(b.x, b.y, '#fcd34d', 14, 110, 'spark');
    this.addText(b.x, b.y - 26, `Upgraded T${b.tier}`, '#fcd34d', 14);
    this.emitHud();
  }

  public demolishSelectedBuilding(): void {
    const camp = this.getCampByOwner('player');
    if (!camp || this.selectedBuildingId === null) return;
    const idx = camp.buildings.findIndex((it) => it.id === this.selectedBuildingId);
    if (idx === -1) return;
    const b = camp.buildings[idx];
    const ref = buildingRefund(b.type, b.tier);
    addBag(camp.stockpile, ref);
    camp.buildings.splice(idx, 1);
    this.selectedBuildingId = null;
    this.recomputeTerritoryRadius(camp);
    this.recomputeCampScore(camp);
    this.spawnBurst(b.x, b.y, '#d6c6a8', 10, 85, 'smoke');
    this.addText(b.x, b.y - 18, 'Refunded', '#e5e7eb', 12);
    this.emitHud();
  }

  public upgradeWalls(faction: FactionId = 'player'): boolean {
    const camp = this.getCampByOwner(faction);
    if (!camp || camp.wallTier >= 3) return false;
    const nextTier = (camp.wallTier + 1) as 2 | 3;
    const cost = WALL_TIERS[nextTier].upgradeCost;
    if (!canAfford(camp.stockpile, cost)) {
      if (faction === 'player') {
        this.showAlert(`Need ${cost.wood}W ${cost.stone}S ${cost.gold}G to upgrade walls`, 'warn', 2.8);
      }
      return false;
    }
    spendBag(camp.stockpile, cost);
    camp.wallTier = nextTier;
    this.rebuildWalls(camp, false);
    this.recomputeCampScore(camp);
    this.spawnBurst(camp.x, camp.y, '#cbd5e1', 18, 120, 'spark');
    if (faction === 'player') {
      this.wallsUpgraded++;
      sound.build();
      this.addText(camp.x, camp.y - 40, WALL_TIERS[nextTier].name, '#fcd34d', 15);
      this.showAlert(`All perimeter walls upgraded to ${WALL_TIERS[nextTier].name}`, 'good', 3.5);
      this.emitHud();
    }
    return true;
  }

  public repairAllWalls(faction: FactionId = 'player'): boolean {
    const camp = this.getCampByOwner(faction);
    if (!camp) return false;
    const needSegs = camp.walls.filter((w) => w.hp < w.maxHp);
    if (needSegs.length === 0) {
      if (faction === 'player') this.showAlert('All walls are already at full strength', 'info', 2);
      return false;
    }
    const per = WALL_TIERS[camp.wallTier].repairCostPerSegment;
    let repaired = 0;
    for (const w of needSegs) {
      if (canAfford(camp.stockpile, per)) {
        spendBag(camp.stockpile, per);
        w.hp = w.maxHp;
        w.buildAnim = 0.5;
        repaired++;
      } else {
        break;
      }
    }
    if (repaired === 0) {
      if (faction === 'player') this.showAlert('Not enough banked supplies to repair walls', 'warn', 2.5);
      return false;
    }
    camp.upkeepHealthy = true;
    camp.upkeepShortage = '';
    if (faction === 'player') {
      sound.build();
      this.addText(camp.x, camp.y - 36, `Repaired ${repaired} walls`, '#6ee7b7', 14);
      this.emitHud();
    }
    return true;
  }

  public recruitTeammate(faction: FactionId, role: TeammateRole): boolean {
    const camp = this.getCampByOwner(faction);
    if (!camp) {
      if (faction === 'player') this.showAlert('Claim a campfire before recruiting teammates', 'warn', 2.5);
      return false;
    }
    const current = this.getTeammates(faction).length;
    if (current >= this.getCrewCap(camp)) {
      if (faction === 'player') this.showAlert('Crew full — build a Barracks Tent for more slots', 'warn', 2.8);
      return false;
    }
    const spec = TEAMMATE_SPECS[role];
    if (!canAfford(camp.stockpile, spec.cost)) {
      if (faction === 'player') this.showAlert('Not enough banked supplies to recruit', 'warn', 2.5);
      return false;
    }
    spendBag(camp.stockpile, spec.cost);
    const barracksBonus = camp.buildings.filter((b) => b.type === 'barracks').reduce((a, b) => a + b.tier, 0);
    const spawnAngle = Math.random() * Math.PI * 2;
    const u: Unit = {
      id: this.nextUnitId++,
      faction,
      isLeader: false,
      role,
      name: MATE_NAMES[this.nameIdx++ % MATE_NAMES.length],
      x: camp.x + Math.cos(spawnAngle) * 56,
      y: camp.y + Math.sin(spawnAngle) * 56,
      vx: 0,
      vy: 0,
      angle: spawnAngle,
      radius: role === 'swordsman' ? 13 : 12,
      hp: Math.round(spec.hp * (1 + barracksBonus * 0.14)),
      maxHp: Math.round(spec.hp * (1 + barracksBonus * 0.14)),
      speed: spec.speed,
      attackCooldown: 0,
      swingAnim: 0,
      swingAngle: spawnAngle,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      hitFlash: 0,
      slowTimer: 0,
      walkPhase: Math.random() * 6,
      carried: emptyBag(),
      carryCap: role === 'gatherer' ? 42 : 20,
      order: spec.defaultOrder,
      alive: true,
      respawnTimer: 0,
      aiState: spec.defaultOrder === 'gather' ? 'gather' : spec.defaultOrder === 'guard' ? 'defend' : 'follow',
      aiTimer: 0.1,
      targetId: null,
      targetCampId: null,
      wanderX: camp.x,
      wanderY: camp.y,
    };
    this.units.push(u);
    this.spawnBurst(u.x, u.y, FACTIONS[faction].color, 10, 85, 'spark');
    if (faction === 'player') {
      sound.recruit();
      this.addText(u.x, u.y - 24, `${u.name} joined`, '#fcd34d', 13);
      this.emitHud();
    }
    return true;
  }

  public setTeammateOrder(unitId: number, order: TeammateOrder): void {
    const u = this.units.find((it) => it.id === unitId && it.faction === 'player' && !it.isLeader);
    if (!u) return;
    u.order = order;
    u.targetId = null;
    u.aiTimer = 0;
    u.aiState = order === 'gather' ? 'gather' : order === 'guard' ? 'defend' : 'follow';
    this.addText(
      u.x,
      u.y - 24,
      order === 'follow' ? 'Following' : order === 'guard' ? 'Guarding' : 'Gathering',
      '#e2e8f0',
      11
    );
    this.emitHud();
  }

  public setAllTeammatesOrder(order: TeammateOrder): void {
    const mates = this.getTeammates('player');
    mates.forEach((u) => {
      u.order = order;
      u.targetId = null;
      u.aiTimer = 0;
      u.aiState = order === 'gather' ? 'gather' : order === 'guard' ? 'defend' : 'follow';
    });
    if (mates.length > 0) {
      this.showAlert(
        order === 'follow'
          ? 'All teammates rallied to adventure with you'
          : order === 'guard'
            ? 'All teammates stationed to guard home'
            : 'All teammates sent to gather supplies',
        'info',
        2.5
      );
    }
    this.emitHud();
  }

  public dismissTeammate(unitId: number): void {
    const idx = this.units.findIndex((u) => u.id === unitId && u.faction === 'player' && !u.isLeader);
    if (idx === -1) return;
    const u = this.units[idx];
    const camp = this.getCampByOwner('player');
    if (camp && bagTotal(u.carried) > 0) {
      addBag(camp.stockpile, u.carried);
    }
    this.units.splice(idx, 1);
    this.emitHud();
  }

  // --- Combat & Harvesting ---
  private triggerPlayerSwing(): void {
    const p = this.getPlayer();
    if (!p || !p.alive || p.attackCooldown > 0) return;
    this.performMeleeSwing(p, 26, 62);
  }

  private performMeleeSwing(attacker: Unit, damage: number, reach: number): void {
    attacker.attackCooldown = attacker.isLeader ? 0.34 : 0.62;
    attacker.swingAnim = 0.2;
    attacker.swingAngle = attacker.angle;
    if (attacker.faction === 'player' && attacker.isLeader) sound.swing();

    const hitX = attacker.x + Math.cos(attacker.angle) * (reach * 0.56);
    const hitY = attacker.y + Math.sin(attacker.angle) * (reach * 0.56);
    const hitRad = reach * 0.62;

    let hitSomething = false;

    // 1. Enemy units
    for (const u of this.units) {
      if (!u.alive || u.faction === attacker.faction) continue;
      if (u.dashTimer > 0) continue;
      if (dist(hitX, hitY, u.x, u.y) <= hitRad + u.radius) {
        this.damageUnit(u, damage, attacker);
        hitSomething = true;
      }
    }

    // 2. Enemy walls & buildings & campfires
    for (const camp of this.campfires) {
      if (!camp.owner || camp.owner === attacker.faction || camp.hp <= 0) continue;
      if (dist(hitX, hitY, camp.x, camp.y) <= hitRad + camp.radius) {
        this.damageCampfire(camp, damage, attacker);
        hitSomething = true;
      }
      for (const b of camp.buildings) {
        if (b.hp <= 0) continue;
        if (dist(hitX, hitY, b.x, b.y) <= hitRad + b.radius) {
          b.hp -= damage;
          b.hitFlash = 0.16;
          camp.underAttackTimer = 5;
          this.spawnBurst(b.x, b.y, '#e2e8f0', 5, 75);
          if (attacker.faction === 'player' && attacker.isLeader) sound.hitEnemy();
          hitSomething = true;
          if (b.hp <= 0) {
            this.spawnBurst(b.x, b.y, '#f59e0b', 16, 130, 'smoke');
            this.dropLoot(b.x, b.y, { wood: 8, stone: 6, gold: 4, food: 0 });
            camp.buildings = camp.buildings.filter((it) => it.id !== b.id);
            this.recomputeTerritoryRadius(camp);
            this.recomputeCampScore(camp);
          }
        }
      }
      for (const w of camp.walls) {
        if (w.hp <= 0) continue;
        const ps = pointToSegmentDist(hitX, hitY, w.x1, w.y1, w.x2, w.y2);
        if (ps.d <= hitRad + 8) {
          w.hp -= damage;
          w.hitFlash = 0.16;
          camp.underAttackTimer = 5;
          this.spawnBurst(ps.cx, ps.cy, camp.wallTier === 1 ? '#b08968' : '#94a3b8', 6, 80);
          if (camp.owner === 'player') {
            sound.alarm();
          }
          if (attacker.faction === 'player' && attacker.isLeader) sound.chopWood();
          hitSomething = true;
          if (w.hp <= 0) {
            w.hp = 0;
            this.spawnBurst(w.mx, w.my, '#d6c6a8', 14, 120, 'smoke');
            if (camp.owner === 'player') {
              this.showAlert('A perimeter wall was breached!', 'danger', 4);
            }
          }
        }
      }
    }

    // 3. Resource nodes (leaders and gatherers/swordsmen can harvest!)
    if (!hitSomething || attacker.role === 'gatherer' || attacker.isLeader) {
      for (const node of this.nodes) {
        if (node.respawnTimer > 0) continue;
        if (dist(hitX, hitY, node.x, node.y) <= hitRad + node.radius) {
          const harvestDmg = attacker.role === 'gatherer' ? 18 : attacker.isLeader ? 18 : 10;
          node.hp -= harvestDmg;
          node.hitFlash = 0.16;
          hitSomething = true;

          if (attacker.faction === 'player' && attacker.isLeader) {
            if (node.kind === 'tree') sound.chopWood();
            else if (node.kind === 'berry') sound.pickBerry();
            else sound.mineStone();
          }

          const burstColor =
            node.kind === 'tree' ? '#658354' :
            node.kind === 'rock' ? '#9aa39a' :
            node.kind === 'gold' ? '#facc15' :
            node.kind === 'berry' ? '#e11d48' : '#d97706';
          this.spawnBurst(node.x, node.y, burstColor, 5, 85);

          // Chip gain on every swing + bonus burst when node breaks
          const space = attacker.carryCap - bagTotal(attacker.carried);
          if (space > 0) {
            const gain = Math.min(space, node.hp <= 0 ? node.yieldAmount : Math.ceil(node.yieldAmount * 0.35));
            attacker.carried[node.yieldType] += gain;
            if (attacker.faction === 'player' && attacker.isLeader) {
              const label =
                node.yieldType === 'wood' ? 'Wood' :
                node.yieldType === 'stone' ? 'Stone' :
                node.yieldType === 'gold' ? 'Gold' : 'Food';
              this.addText(node.x, node.y - 20, `+${gain} ${label}`, burstColor, 12);
            }
          }

          if (node.hp <= 0) {
            if (node.kind === 'crate') {
              // Bonus mixed loot from supply crates!
              this.dropLoot(node.x, node.y, { wood: 8, stone: 6, gold: 10, food: 6 });
            }
            node.respawnTimer = node.kind === 'crate' ? 75 : node.kind === 'gold' ? 52 : 34;
          }
          break;
        }
      }
    }

    if (hitSomething && attacker.faction === 'player' && attacker.isLeader) {
      this.addShake(2.8, 0.09);
    }
  }

  private damageUnit(target: Unit, damage: number, attacker: Unit | null): void {
    target.hp -= damage;
    target.hitFlash = 0.16;
    if (attacker) {
      const a = Math.atan2(target.y - attacker.y, target.x - attacker.x);
      target.vx += Math.cos(a) * 155;
      target.vy += Math.sin(a) * 155;
    }
    this.spawnBurst(target.x, target.y, FACTIONS[target.faction].light, 6, 95);

    if (attacker && (attacker.faction === 'player' || target.faction === 'player')) {
      this.addText(target.x, target.y - 20, `-${damage}`, target.faction === 'player' ? '#f87171' : '#fef08a', 13);
      sound.hitEnemy();
    }

    if (target.hp <= 0) {
      this.killUnit(target, attacker ? attacker.faction : null);
    }
  }

  private damageCampfire(camp: Campfire, damage: number, attacker: Unit | null): void {
    camp.hp -= damage;
    camp.hitFlash = 0.16;
    camp.underAttackTimer = 6;
    this.spawnBurst(camp.x, camp.y, '#fb923c', 7, 105, 'spark');
    if (camp.owner === 'player') {
      sound.alarm();
      this.showAlert('Your campfire is under attack!', 'danger', 3.5);
      this.addShake(5, 0.18);
    }
    if (camp.hp <= 0) {
      camp.hp = 0;
      const oldOwner = camp.owner;
      this.spawnBurst(camp.x, camp.y, '#f97316', 38, 220, 'spark');
      this.dropLoot(camp.x, camp.y, {
        wood: Math.min(40, Math.round(camp.stockpile.wood * 0.5)),
        stone: Math.min(35, Math.round(camp.stockpile.stone * 0.5)),
        gold: Math.min(35, Math.round(camp.stockpile.gold * 0.65)),
        food: Math.min(25, Math.round(camp.stockpile.food * 0.4)),
      });
      camp.walls = [];
      camp.buildings = [];
      camp.owner = null;
      camp.stockpile = emptyBag();

      // Defeat that faction's units
      if (oldOwner) {
        this.units.forEach((u) => {
          if (u.faction === oldOwner && u.alive) {
            u.alive = false;
            u.hp = 0;
            u.respawnTimer = 9999;
          }
        });
        if (attacker && attacker.faction !== oldOwner) {
          const attCamp = this.getCampByOwner(attacker.faction);
          if (attCamp) {
            attCamp.kills += 2;
            this.recomputeCampScore(attCamp);
          }
        }
        if (oldOwner === 'player') {
          this.finishGame(false, 'Your campfire was extinguished');
        } else {
          this.showAlert(`${FACTIONS[oldOwner].name} campfire destroyed!`, 'good', 4.5);
          this.checkVictory();
        }
      }
    }
  }

  private killUnit(unit: Unit, killerFaction: FactionId | null): void {
    unit.alive = false;
    unit.hp = 0;
    this.spawnBurst(unit.x, unit.y, FACTIONS[unit.faction].color, 16, 130, 'smoke');

    // Drop ALL carried supplies as stealable loot satchels!
    const carrySum = bagTotal(unit.carried);
    if (carrySum > 0) {
      this.dropLoot(unit.x, unit.y, { ...unit.carried });
      if (unit.faction === 'player' && unit.isLeader) {
        this.addText(unit.x, unit.y - 28, `Dropped ${carrySum} loot!`, '#fca5a5', 15);
      }
      unit.carried = emptyBag();
    } else if (unit.isLeader) {
      this.dropLoot(unit.x, unit.y, { wood: 5, stone: 4, gold: 8, food: 4 });
    }

    if (killerFaction && killerFaction !== unit.faction) {
      const kCamp = this.getCampByOwner(killerFaction);
      if (kCamp) {
        kCamp.kills += 1;
        this.recomputeCampScore(kCamp);
      }
    }

    if (unit.isLeader) {
      const ownCamp = this.getCampByOwner(unit.faction);
      if (ownCamp) {
        unit.respawnTimer = RESPAWN_TIME;
        if (unit.faction === 'player') {
          this.addShake(9, 0.35);
          this.showAlert('You fell! Respawning beside your campfire...', 'danger', 3.5);
        }
      } else if (unit.faction === 'player') {
        this.finishGame(false, 'You fell before claiming a campfire');
      } else {
        unit.respawnTimer = 6;
      }
    } else {
      // Teammate perished; remove permanently after death burst
      unit.respawnTimer = 999;
    }
  }

  private dropLoot(x: number, y: number, res: ResourceBag): void {
    if (bagTotal(res) <= 0) return;
    const a = Math.random() * Math.PI * 2;
    this.loots.push({
      id: this.nextLootId++,
      x,
      y,
      vx: Math.cos(a) * 65,
      vy: Math.sin(a) * 65,
      resources: { ...res },
      age: 0,
      ttl: 55,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private bankCarried(unit: Unit, camp: Campfire): void {
    const total = bagTotal(unit.carried);
    if (total <= 0) return;
    const scoreGain = bagScoreValue(unit.carried);
    addBag(camp.stockpile, unit.carried);
    camp.bankedTotal += scoreGain;
    this.recomputeCampScore(camp);

    const colors: Record<string, string> = {
      wood: '#a16207',
      stone: '#cbd5e1',
      gold: '#facc15',
      food: '#fb7185',
    };
    (['wood', 'stone', 'gold', 'food'] as const).forEach((k) => {
      if (unit.carried[k] > 0) {
        this.spawnArc(unit.x, unit.y, camp.x, camp.y, colors[k]);
      }
    });

    if (camp.owner === 'player') {
      sound.bankSupplies();
      this.addText(camp.x, camp.y - 34, `+${total} Banked`, '#fcd34d', 15);
    }

    unit.carried = emptyBag();
    this.checkVictory();
  }

  private checkVictory(): void {
    if (this.gameState !== 'PLAYING') return;
    const playerCamp = this.getCampByOwner('player');
    if (!playerCamp) return;

    if (playerCamp.score >= VICTORY_SCORE) {
      this.finishGame(true, `Reached ${VICTORY_SCORE} Hearth Score first`);
      return;
    }

    const aliveRivals = this.campfires.filter((c) => c.owner && c.owner !== 'player' && c.hp > 0);
    const rivalLeadersAlive = this.units.filter((u) => u.faction !== 'player' && u.isLeader && (u.alive || this.getCampByOwner(u.faction)));
    if (this.elapsed > 15 && aliveRivals.length === 0 && rivalLeadersAlive.length === 0) {
      this.finishGame(true, 'All rival campfires extinguished');
    }
  }

  private finishGame(won: boolean, reason: string): void {
    if (this.gameState === 'GAME_OVER') return;
    this.gameState = 'GAME_OVER';
    this.victory = won;
    this.endReason = reason;
    this.mouseDown = false;
    this.keys.clear();

    const pCamp = this.getCampByOwner('player');
    const finalScore = pCamp ? pCamp.score : 0;
    this.records.highScore = Math.max(this.records.highScore, finalScore);
    if (won) {
      this.records.wins += 1;
      if (this.records.fastestWinSec === null || this.elapsed < this.records.fastestWinSec) {
        this.records.fastestWinSec = Math.round(this.elapsed);
      }
      sound.victory();
    } else {
      sound.defeat();
    }
    saveRecords(this.records);
    this.emitHud();
  }

  // --- Main Fixed Update ---
  public step(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.gameState === 'TITLE_MENU') {
      // Gentle living pan around the starter campfire scene
      this.elapsed += dt;
      this.dayPhase = (this.dayPhase + dt * 0.008) % 1;
      const c = this.campfires[0];
      this.camX = c.x + Math.cos(this.elapsed * 0.16) * 140;
      this.camY = c.y + Math.sin(this.elapsed * 0.12) * 90;
      this.updateParticlesAndText(dt);
      return;
    }

    if (this.gameState !== 'PLAYING') {
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    this.elapsed += dt;
    this.dayPhase = (this.dayPhase + dt * 0.0065) % 1;
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertText = '';
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // 1. Update campfires (upkeep cycle, walls, buildings, passive regen)
    this.updateCampfires(dt);

    // 2. Update resource node respawn & flash
    for (const n of this.nodes) {
      if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
      if (n.respawnTimer > 0) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.hp = n.maxHp;
        }
      }
    }

    // 3. Update units (player + rivals + teammates)
    this.updateUnits(dt);

    // 4. Remove dead teammates
    this.units = this.units.filter((u) => u.isLeader || u.alive);

    // 5. Update loot drops & pickup
    this.updateLoots(dt);

    // 6. Update projectiles
    this.updateProjectiles(dt);

    // 7. Particles & floating text
    this.updateParticlesAndText(dt);

    // 8. Smooth camera follow player
    const p = this.getPlayer();
    if (p) {
      const targetX = p.x + Math.cos(p.angle) * (p.alive ? 24 : 0);
      const targetY = p.y + Math.sin(p.angle) * (p.alive ? 24 : 0);
      this.camX += (targetX - this.camX) * Math.min(1, dt * 8.5);
      this.camY += (targetY - this.camY) * Math.min(1, dt * 8.5);
      this.camX = clamp(this.camX, this.viewportW * 0.35, WORLD_WIDTH - this.viewportW * 0.35);
      this.camY = clamp(this.camY, this.viewportH * 0.35, WORLD_HEIGHT - this.viewportH * 0.35);
    }
    this.updateMouseWorld();

    // 9. Throttled HUD snapshot emit (~15Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateCampfires(dt: number): void {
    for (const camp of this.campfires) {
      if (camp.hitFlash > 0) camp.hitFlash = Math.max(0, camp.hitFlash - dt);
      if (camp.underAttackTimer > 0) camp.underAttackTimer = Math.max(0, camp.underAttackTimer - dt);

      // Gentle rising smoke embers from lit campfires
      camp.smokeTimer -= dt;
      if (camp.owner && camp.smokeTimer <= 0) {
        camp.smokeTimer = 0.22;
        this.particles.push({
          x: camp.x + (Math.random() - 0.5) * 14,
          y: camp.y - 6,
          vx: (Math.random() - 0.5) * 16,
          vy: -26 - Math.random() * 20,
          size: 3 + Math.random() * 3,
          life: 0.75 + Math.random() * 0.45,
          maxLife: 1.2,
          color: Math.random() > 0.35 ? '#fb923c' : '#fde047',
          kind: 'spark',
        });
      }

      if (!camp.owner) {
        // Check if any leader is inside the ring claiming it
        let claimant: FactionId | null = null;
        for (const u of this.units) {
          if (u.alive && u.isLeader && !this.getCampByOwner(u.faction)) {
            if (dist(u.x, u.y, camp.x, camp.y) < 105) {
              claimant = u.faction;
              break;
            }
          }
        }
        if (claimant) {
          camp.claimingFaction = claimant;
          camp.claimProgress += dt * (claimant === 'player' ? 1.1 : 0.8);
          if (camp.claimProgress >= 1) {
            this.claimCampfire(camp, claimant);
          }
        } else {
          camp.claimingFaction = null;
          camp.claimProgress = Math.max(0, camp.claimProgress - dt * 0.5);
        }
        continue;
      }

      // Passive campfire heal when no enemies right on top
      if (camp.underAttackTimer <= 0 && camp.hp < camp.maxHp) {
        camp.hp = Math.min(camp.maxHp, camp.hp + dt * 2.5);
      }

      // Animate walls
      for (const w of camp.walls) {
        if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
        if (w.buildAnim < 1) w.buildAnim = Math.min(1, w.buildAnim + dt * 3.2);
      }

      // Wall Maintenance Upkeep Cycle
      camp.upkeepTimer -= dt;
      if (camp.upkeepTimer <= 0) {
        camp.upkeepTimer = UPKEEP_INTERVAL;
        const upkeep = WALL_TIERS[camp.wallTier].upkeep;
        if (canAfford(camp.stockpile, upkeep)) {
          spendBag(camp.stockpile, upkeep);
          camp.upkeepHealthy = true;
          camp.upkeepShortage = '';
          // Auto-repair damaged segments & gently rebuild breached ones!
          for (const w of camp.walls) {
            if (w.hp < w.maxHp) {
              w.hp = Math.min(w.maxHp, w.hp + Math.round(w.maxHp * 0.35));
            }
          }
          if (camp.owner === 'player') {
            this.addText(camp.x, camp.y - 36, 'Walls Maintained', '#6ee7b7', 12);
          }
        } else {
          camp.upkeepHealthy = false;
          const missing: string[] = [];
          if (camp.stockpile.wood < upkeep.wood) missing.push(`${upkeep.wood - camp.stockpile.wood} Wood`);
          if (camp.stockpile.stone < upkeep.stone) missing.push(`${upkeep.stone - camp.stockpile.stone} Stone`);
          if (camp.stockpile.gold < upkeep.gold) missing.push(`${upkeep.gold - camp.stockpile.gold} Gold`);
          camp.upkeepShortage = missing.join(', ');
          // Decay every wall segment slowly
          for (const w of camp.walls) {
            if (w.hp > 0) {
              w.hp = Math.max(0, w.hp - Math.round(w.maxHp * 0.16));
            }
          }
          if (camp.owner === 'player') {
            this.showAlert(`Walls decaying · Need ${camp.upkeepShortage} for upkeep`, 'warn', 4.5);
          }
        }
      }

      // Update buildings
      for (const b of camp.buildings) {
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        if (b.buildAnim < 1) b.buildAnim = Math.min(1, b.buildAnim + dt * 3.5);
        b.angle += dt * (b.type === 'lumber_mill' ? 1.8 : 0.6);

        if (b.type === 'lumber_mill' || b.type === 'quarry' || b.type === 'farm') {
          b.prodTimer -= dt;
          if (b.prodTimer <= 0) {
            b.prodTimer = b.type === 'farm' ? 6.5 : 7.5;
            const amount = 2 + b.tier * 2;
            const key = b.type === 'lumber_mill' ? 'wood' : b.type === 'quarry' ? 'stone' : 'food';
            camp.stockpile[key] += amount;
            camp.bankedTotal += key === 'stone' ? amount * 1.5 : amount;
            this.recomputeCampScore(camp);
            const col = key === 'wood' ? '#d97706' : key === 'stone' ? '#cbd5e1' : '#fb7185';
            this.spawnArc(b.x, b.y, camp.x, camp.y, col);
            if (camp.owner === 'player') {
              this.addText(b.x, b.y - 20, `+${amount}`, col, 11);
            }
          }
          if (b.type === 'farm') {
            // Gentle healing aura for nearby allies
            for (const u of this.units) {
              if (u.alive && u.faction === camp.owner && u.hp < u.maxHp && dist(u.x, u.y, b.x, b.y) < 110) {
                u.hp = Math.min(u.maxHp, u.hp + dt * (2.5 + b.tier));
              }
            }
          }
        } else if (b.type === 'watchtower') {
          b.cooldown -= dt;
          if (b.cooldown <= 0) {
            const range = 290 + b.tier * 35;
            let best: Unit | null = null;
            let bestD = range;
            for (const u of this.units) {
              if (!u.alive || u.faction === camp.owner) continue;
              const d = dist(b.x, b.y, u.x, u.y);
              if (d < bestD) {
                bestD = d;
                best = u;
              }
            }
            if (best) {
              b.cooldown = 1.05 - b.tier * 0.14;
              this.fireArrow(b.x, b.y, best.x, best.y, camp.owner, 13 + b.tier * 5, FACTIONS[camp.owner].light);
            }
          }
        } else if (b.type === 'spike_trap') {
          b.cooldown -= dt;
          if (b.cooldown <= 0) {
            for (const u of this.units) {
              if (!u.alive || u.faction === camp.owner) continue;
              if (dist(b.x, b.y, u.x, u.y) < b.radius + u.radius + 4) {
                b.cooldown = 1.1;
                this.damageUnit(u, 14 + b.tier * 6, null);
                u.slowTimer = 1.8;
                this.spawnBurst(b.x, b.y, '#cbd5e1', 5, 70);
                break;
              }
            }
          }
        }
      }

      // Rival AI macro economy & building decisions
      if (camp.owner !== 'player') {
        this.runRivalCampAI(camp, dt);
      }
    }
  }

  private runRivalCampAI(camp: Campfire, dt: number): void {
    const fid = camp.owner!;
    // Slight passive scaling based on difficulty so the frontier stays competitive
    const trickle = this.difficulty === 'warlord' ? 0.9 : this.difficulty === 'veteran' ? 0.45 : 0.2;
    if (Math.random() < dt * trickle) {
      camp.stockpile.wood += 2;
      camp.stockpile.stone += 1;
      camp.stockpile.gold += 1;
      camp.stockpile.food += 1;
    }

    if (Math.random() > dt * 0.7) return;

    // 1. Recruit teammates
    const crew = this.getTeammates(fid);
    if (crew.length < this.getCrewCap(camp)) {
      const wantRole: TeammateRole =
        crew.filter((c) => c.role === 'gatherer').length < 1
          ? 'gatherer'
          : crew.filter((c) => c.role === 'archer').length < 1
            ? 'archer'
            : 'swordsman';
      this.recruitTeammate(fid, wantRole);
    }

    // 2. Upgrade walls when stocked
    if (camp.wallTier < 3 && Math.random() < 0.35) {
      this.upgradeWalls(fid);
    }

    // 3. Place strategic buildings inside territory
    if (camp.buildings.length < 5) {
      const types: BuildingType[] = ['lumber_mill', 'watchtower', 'farm', 'quarry', 'barracks', 'brazier'];
      const pick = types[camp.buildings.length % types.length];
      if (canAfford(camp.stockpile, BUILDING_SPECS[pick].cost)) {
        for (let attempt = 0; attempt < 8; attempt++) {
          const a = Math.random() * Math.PI * 2;
          const r = 82 + Math.random() * (camp.territoryRadius - 122);
          if (this.tryPlaceBuilding(fid, pick, camp.x + Math.cos(a) * r, camp.y + Math.sin(a) * r)) {
            break;
          }
        }
      }
    }

    // 4. Repair damaged walls if wealthy
    if (camp.walls.some((w) => w.hp < w.maxHp * 0.5) && camp.stockpile.wood >= 12) {
      this.repairAllWalls(fid);
    }
  }

  private fireArrow(
    x: number,
    y: number,
    tx: number,
    ty: number,
    faction: FactionId,
    damage: number,
    color: string
  ): void {
    const a = Math.atan2(ty - y, tx - x);
    const speed = 430;
    this.projectiles.push({
      id: this.nextProjId++,
      faction,
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      damage,
      life: 0.9,
      maxLife: 0.9,
      color,
    });
    if (faction === 'player' || dist(x, y, this.camX, this.camY) < 420) {
      sound.arrow();
    }
  }

  private updateUnits(dt: number): void {
    for (const u of this.units) {
      if (!u.alive) {
        if (u.isLeader) {
          const ownCamp = this.getCampByOwner(u.faction);
          if (ownCamp) {
            u.respawnTimer -= dt;
            if (u.respawnTimer <= 0) {
              u.alive = true;
              u.hp = u.maxHp;
              u.x = ownCamp.x;
              u.y = ownCamp.y + 52;
              u.vx = 0;
              u.vy = 0;
              this.spawnBurst(u.x, u.y, FACTIONS[u.faction].color, 16, 120, 'spark');
              if (u.faction === 'player') {
                this.showAlert('Back on your feet beside your hearth!', 'info', 2.5);
              }
            }
          }
        }
        continue;
      }

      if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - dt);
      if (u.swingAnim > 0) u.swingAnim = Math.max(0, u.swingAnim - dt);
      if (u.dashCooldown > 0) u.dashCooldown = Math.max(0, u.dashCooldown - dt);
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);

      // Gentle healing inside own campfire ring!
      const ownCamp = this.getCampByOwner(u.faction);
      if (ownCamp && dist(u.x, u.y, ownCamp.x, ownCamp.y) < ownCamp.territoryRadius) {
        if (u.hp < u.maxHp && dist(u.x, u.y, ownCamp.x, ownCamp.y) < 105) {
          u.hp = Math.min(u.maxHp, u.hp + dt * (u.isLeader ? 10 : 7));
        }
        // AUTOMATICALLY BANK CARRIED SUPPLIES WHEN RETURNING ALIVE!
        if (bagTotal(u.carried) > 0 && dist(u.x, u.y, ownCamp.x, ownCamp.y) < 92) {
          this.bankCarried(u, ownCamp);
        }
      }

      // Control logic
      if (u.faction === 'player' && u.isLeader) {
        this.updatePlayerUnit(u, dt);
      } else if (!u.isLeader) {
        this.updateTeammateAI(u, dt);
      } else {
        this.updateRivalLeaderAI(u, dt);
      }

      // Apply knockback decay
      u.vx *= Math.pow(0.08, dt);
      u.vy *= Math.pow(0.08, dt);

      if (u.dashTimer > 0) {
        u.dashTimer = Math.max(0, u.dashTimer - dt);
        u.x += u.dashVx * dt;
        u.y += u.dashVy * dt;
      } else {
        u.x += u.vx * dt;
        u.y += u.vy * dt;
      }

      // Collisions against world bounds, nodes, campfires, buildings, and walls
      this.resolveUnitCollisions(u);
    }

    // Soft unit-to-unit separation
    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + b.radius + 1;
        if (d > 0.001 && d < minD) {
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  private updatePlayerUnit(p: Unit, dt: number): void {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    const slowMult = p.slowTimer > 0 ? 0.55 : 1;
    if (dx !== 0 || dy !== 0) {
      const l = Math.hypot(dx, dy);
      dx /= l;
      dy /= l;
      p.x += dx * p.speed * slowMult * dt;
      p.y += dy * p.speed * slowMult * dt;
      p.walkPhase += dt * 11;
    }

    p.angle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);

    if (this.mouseDown && !this.placingType && this.selectedBuildingId === null) {
      this.triggerPlayerSwing();
    }
  }

  private moveToward(u: Unit, tx: number, ty: number, dt: number, speedMult = 1): number {
    const dx = tx - u.x;
    const dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const slow = u.slowTimer > 0 ? 0.55 : 1;
      u.x += (dx / d) * u.speed * speedMult * slow * dt;
      u.y += (dy / d) * u.speed * speedMult * slow * dt;
      u.angle = Math.atan2(dy, dx);
      u.walkPhase += dt * 9.5;
    }
    return d;
  }

  private findNearestEnemy(u: Unit, maxRange: number): Unit | null {
    let best: Unit | null = null;
    let bestD = maxRange;
    for (const o of this.units) {
      if (!o.alive || o.faction === u.faction) continue;
      const d = dist(u.x, u.y, o.x, o.y);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  private findNearestNode(x: number, y: number, maxRange: number): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestD = maxRange;
    for (const n of this.nodes) {
      if (n.respawnTimer > 0) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  private updateTeammateAI(u: Unit, dt: number): void {
    const camp = this.getCampByOwner(u.faction);
    const leader = this.units.find((it) => it.faction === u.faction && it.isLeader);
    const spec = TEAMMATE_SPECS[u.role as TeammateRole];

    // If carrying a full pack and camp exists, always sprint home to bank alive!
    if (camp && bagTotal(u.carried) >= u.carryCap * 0.85) {
      this.moveToward(u, camp.x, camp.y, dt, 1.05);
      return;
    }

    // Grab nearby loot satchels opportunistically
    for (const l of this.loots) {
      if (bagTotal(u.carried) < u.carryCap && dist(u.x, u.y, l.x, l.y) < 120) {
        this.moveToward(u, l.x, l.y, dt);
        return;
      }
    }

    if (u.order === 'guard' && camp) {
      // Defend home perimeter & chase enemies inside or near walls
      const threat = this.findNearestEnemy(u, camp.territoryRadius + 155);
      if (threat) {
        const d = dist(u.x, u.y, threat.x, threat.y);
        u.angle = Math.atan2(threat.y - u.y, threat.x - u.x);
        if (u.role === 'archer' && d <= spec.range) {
          if (u.attackCooldown <= 0) {
            u.attackCooldown = 1.15;
            this.fireArrow(u.x, u.y, threat.x, threat.y, u.faction, spec.damage, FACTIONS[u.faction].light);
          }
          return;
        }
        if (d <= spec.range + 10) {
          if (u.attackCooldown <= 0) this.performMeleeSwing(u, spec.damage, 48);
          return;
        }
        this.moveToward(u, threat.x, threat.y, dt);
        return;
      }
      // Patrol gently inside perimeter walls
      u.aiTimer -= dt;
      if (u.aiTimer <= 0 || dist(u.x, u.y, u.wanderX, u.wanderY) < 18) {
        u.aiTimer = 3 + Math.random() * 2.5;
        const gateIdx = Math.floor(Math.random() * 4) * 4;
        const a = (gateIdx / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const r = camp.territoryRadius * (0.45 + Math.random() * 0.3);
        u.wanderX = camp.x + Math.cos(a) * r;
        u.wanderY = camp.y + Math.sin(a) * r;
      }
      this.moveToward(u, u.wanderX, u.wanderY, dt, 0.7);
      return;
    }

    if (u.order === 'gather' && camp) {
      // Gently flee back if injured
      if (u.hp < u.maxHp * 0.35) {
        this.moveToward(u, camp.x, camp.y, dt, 1.08);
        return;
      }
      const enemy = this.findNearestEnemy(u, 110);
      if (enemy && u.role !== 'gatherer') {
        const d = dist(u.x, u.y, enemy.x, enemy.y);
        u.angle = Math.atan2(enemy.y - u.y, enemy.x - u.x);
        if (d <= spec.range + 10 && u.attackCooldown <= 0) {
          this.performMeleeSwing(u, spec.damage, 46);
        } else {
          this.moveToward(u, enemy.x, enemy.y, dt);
        }
        return;
      }
      const node = this.findNearestNode(u.x, u.y, 750);
      if (node) {
        const d = this.moveToward(u, node.x, node.y, dt);
        if (d <= node.radius + u.radius + 22 && u.attackCooldown <= 0) {
          this.performMeleeSwing(u, spec.damage, 50);
        }
      } else {
        this.moveToward(u, camp.x, camp.y, dt, 0.6);
      }
      return;
    }

    // Default: 'follow' (Adventure with leader)
    const anchorX = leader && leader.alive ? leader.x : camp ? camp.x : u.x;
    const anchorY = leader && leader.alive ? leader.y : camp ? camp.y : u.y;
    const threat = this.findNearestEnemy(u, 250);
    if (threat) {
      const d = dist(u.x, u.y, threat.x, threat.y);
      u.angle = Math.atan2(threat.y - u.y, threat.x - u.x);
      if (u.role === 'archer' && d <= spec.range) {
        if (u.attackCooldown <= 0) {
          u.attackCooldown = 1.1;
          this.fireArrow(u.x, u.y, threat.x, threat.y, u.faction, spec.damage, FACTIONS[u.faction].light);
        }
        return;
      }
      if (d <= spec.range + 12) {
        if (u.attackCooldown <= 0) this.performMeleeSwing(u, spec.damage, 48);
        return;
      }
      this.moveToward(u, threat.x, threat.y, dt);
      return;
    }

    // Help harvest if standing very close to a node while leader is nearby
    if (u.role === 'gatherer') {
      const nearNode = this.findNearestNode(anchorX, anchorY, 130);
      if (nearNode) {
        const d = this.moveToward(u, nearNode.x, nearNode.y, dt);
        if (d <= nearNode.radius + u.radius + 22 && u.attackCooldown <= 0) {
          this.performMeleeSwing(u, spec.damage, 48);
        }
        return;
      }
    }

    // Loose formation orbit around leader
    const idx = u.id % 5;
    const formA = (leader ? leader.angle : 0) + Math.PI + (idx - 2) * 0.58;
    const tx = anchorX + Math.cos(formA) * 58;
    const ty = anchorY + Math.sin(formA) * 58;
    if (dist(u.x, u.y, tx, ty) > 22) {
      this.moveToward(u, tx, ty, dt, 1.0);
    }
  }

  private updateRivalLeaderAI(u: Unit, dt: number): void {
    const ownCamp = this.getCampByOwner(u.faction);

    // 1. Claim a campfire if none owned
    if (!ownCamp) {
      const unclaimed = this.campfires.find((c) => !c.owner);
      if (unclaimed) {
        this.moveToward(u, unclaimed.x, unclaimed.y, dt);
      } else {
        // Last stand: attack closest camp
        const enemyCamp = this.campfires.find((c) => c.owner && c.owner !== u.faction);
        if (enemyCamp) this.moveToward(u, enemyCamp.x, enemyCamp.y, dt);
      }
      return;
    }

    // 2. Defend home if campfire/walls are attacked
    if (ownCamp.underAttackTimer > 0 && dist(u.x, u.y, ownCamp.x, ownCamp.y) < 560) {
      const intruder = this.findNearestEnemy(u, ownCamp.territoryRadius + 160);
      if (intruder) {
        const d = this.moveToward(u, intruder.x, intruder.y, dt);
        if (d < 56 && u.attackCooldown <= 0) {
          this.performMeleeSwing(u, this.difficulty === 'warlord' ? 20 : 14, 54);
        }
        return;
      }
    }

    // 3. Return alive to bank supplies when loaded or hurt!
    if (bagTotal(u.carried) >= 42 || u.hp < u.maxHp * 0.38) {
      this.moveToward(u, ownCamp.x, ownCamp.y, dt, 1.02);
      return;
    }

    // 4. Pick up nearby loot satchels
    for (const l of this.loots) {
      if (dist(u.x, u.y, l.x, l.y) < 190) {
        this.moveToward(u, l.x, l.y, dt);
        return;
      }
    }

    // 5. Periodic decision switching (gather / raid / roam center clearing)
    u.aiTimer -= dt;
    if (u.aiTimer <= 0) {
      const personality = FACTIONS[u.faction].personality;
      const raidRoll = personality === 'aggressive' ? 0.38 : personality === 'balanced' ? 0.25 : 0.14;
      const aggBoost = this.difficulty === 'warlord' ? 0.15 : this.difficulty === 'veteran' ? 0.05 : -0.08;
      if (this.elapsed > 45 && Math.random() < raidRoll + aggBoost) {
        u.aiState = 'raid';
        const candidates = this.campfires.filter((c) => c.owner && c.owner !== u.faction);
        if (candidates.length > 0) {
          u.targetCampId = candidates[Math.floor(Math.random() * candidates.length)].id;
        }
        u.aiTimer = 11;
      } else {
        u.aiState = 'gather';
        u.aiTimer = 9;
      }
    }

    // Fight opportunistic enemies right in front
    const nearbyEnemy = this.findNearestEnemy(u, 185);
    if (nearbyEnemy && (u.aiState === 'raid' || u.hp > u.maxHp * 0.55)) {
      const d = this.moveToward(u, nearbyEnemy.x, nearbyEnemy.y, dt);
      if (d <= 54 && u.attackCooldown <= 0) {
        this.performMeleeSwing(u, this.difficulty === 'warlord' ? 20 : 14, 54);
      }
      return;
    }

    if (u.aiState === 'raid' && u.targetCampId !== null) {
      const targetCamp = this.campfires.find((c) => c.id === u.targetCampId && c.owner && c.owner !== u.faction);
      if (targetCamp) {
        const d = this.moveToward(u, targetCamp.x, targetCamp.y, dt);
        // Hit blocking wall or campfire
        if (u.attackCooldown <= 0) {
          const hitWall = targetCamp.walls.find((w) => w.hp > 0 && pointToSegmentDist(u.x, u.y, w.x1, w.y1, w.x2, w.y2).d < 44);
          if (hitWall || d < 58) {
            this.performMeleeSwing(u, this.difficulty === 'warlord' ? 20 : 14, 56);
          }
        }
        return;
      }
    }

    // Gather nearest node (often pulling toward the rich center clearing!)
    const biasCenter = Math.random() < 0.02;
    const searchX = biasCenter ? this.centerClearing.x : u.x;
    const searchY = biasCenter ? this.centerClearing.y : u.y;
    const node = this.findNearestNode(searchX, searchY, 900);
    if (node) {
      const d = this.moveToward(u, node.x, node.y, dt);
      if (d <= node.radius + u.radius + 22 && u.attackCooldown <= 0) {
        this.performMeleeSwing(u, 14, 52);
      }
    }
  }

  private resolveUnitCollisions(u: Unit): void {
    // World boundary
    u.x = clamp(u.x, 42, WORLD_WIDTH - 42);
    u.y = clamp(u.y, 42, WORLD_HEIGHT - 42);

    // Campfire stone rings
    for (const c of this.campfires) {
      const dx = u.x - c.x;
      const dy = u.y - c.y;
      const d = Math.hypot(dx, dy);
      const minD = u.radius + c.radius;
      if (d > 0.001 && d < minD) {
        u.x = c.x + (dx / d) * minD;
        u.y = c.y + (dy / d) * minD;
      }

      // Solid buildings (except spike traps which units walk over)
      for (const b of c.buildings) {
        if (b.type === 'spike_trap') continue;
        const bdx = u.x - b.x;
        const bdy = u.y - b.y;
        const bd = Math.hypot(bdx, bdy);
        const bMin = u.radius + b.radius * 0.85;
        if (bd > 0.001 && bd < bMin) {
          u.x = b.x + (bdx / bd) * bMin;
          u.y = b.y + (bdy / bd) * bMin;
        }
      }

      // Perimeter walls (owners & teammates pass freely through gate segments!)
      if (!c.owner) continue;
      for (const w of c.walls) {
        if (w.hp <= 0) continue;
        if (w.isGate && u.faction === c.owner) continue;
        const ps = pointToSegmentDist(u.x, u.y, w.x1, w.y1, w.x2, w.y2);
        const wMin = u.radius + 7;
        if (ps.d < wMin) {
          const dxw = u.x - ps.cx;
          const dyw = u.y - ps.cy;
          const len = Math.hypot(dxw, dyw) || 1;
          u.x = ps.cx + (dxw / len) * wMin;
          u.y = ps.cy + (dyw / len) * wMin;
        }
      }
    }

    // Active resource nodes
    for (const n of this.nodes) {
      if (n.respawnTimer > 0) continue;
      const dx = u.x - n.x;
      const dy = u.y - n.y;
      const d = Math.hypot(dx, dy);
      const minD = u.radius + n.radius * 0.82;
      if (d > 0.001 && d < minD) {
        u.x = n.x + (dx / d) * minD;
        u.y = n.y + (dy / d) * minD;
      }
    }
  }

  private updateLoots(dt: number): void {
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i];
      l.age += dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.vx *= Math.pow(0.04, dt);
      l.vy *= Math.pow(0.04, dt);
      if (l.age >= l.ttl) {
        this.loots.splice(i, 1);
        continue;
      }

      // Check pickup by any unit with room
      for (const u of this.units) {
        if (!u.alive) continue;
        if (dist(u.x, u.y, l.x, l.y) <= u.radius + 22) {
          const space = u.carryCap - bagTotal(u.carried);
          if (space <= 0) continue;
          let picked = 0;
          (['wood', 'stone', 'gold', 'food'] as const).forEach((k) => {
            if (l.resources[k] > 0 && picked < space) {
              const take = Math.min(l.resources[k], space - picked);
              u.carried[k] += take;
              l.resources[k] -= take;
              picked += take;
            }
          });
          if (picked > 0) {
            if (u.faction === 'player' && u.isLeader) {
              sound.lootPickup();
              this.addText(l.x, l.y - 16, `+${picked} Loot`, '#fde047', 13);
            }
            if (bagTotal(l.resources) <= 0) {
              this.loots.splice(i, 1);
            }
            break;
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const u of this.units) {
        if (!u.alive || u.faction === pr.faction || u.dashTimer > 0) continue;
        if (dist(pr.x, pr.y, u.x, u.y) <= u.radius + 5) {
          this.damageUnit(u, pr.damage, null);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateParticlesAndText(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind !== 'ring' && p.kind !== 'arc') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt);
        p.vy *= Math.pow(0.25, dt);
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.35, dt);
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  public emitHud(): void {
    const p = this.getPlayer();
    const camp = this.getCampByOwner('player');
    const inOwn = Boolean(p && camp && dist(p.x, p.y, camp.x, camp.y) <= camp.territoryRadius);

    // Closest unclaimed campfire progress (at start)
    let claimProgress = 0;
    if (!camp) {
      for (const c of this.campfires) {
        if (c.claimingFaction === 'player') claimProgress = c.claimProgress;
      }
    }

    const mates = this.getTeammates('player').map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role as TeammateRole,
      order: m.order,
      hp: Math.ceil(m.hp),
      maxHp: m.maxHp,
      carriedTotal: bagTotal(m.carried),
    }));

    let selectedBuilding = null;
    if (camp && this.selectedBuildingId !== null) {
      const b = camp.buildings.find((it) => it.id === this.selectedBuildingId);
      if (b) {
        selectedBuilding = {
          id: b.id,
          type: b.type,
          label: BUILDING_SPECS[b.type].label,
          tier: b.tier,
          hp: Math.ceil(b.hp),
          maxHp: b.maxHp,
          upgradeCost: buildingUpgradeCost(b.type, b.tier),
          refund: buildingRefund(b.type, b.tier),
        };
      }
    }

    const rivals = RIVAL_IDS.map((fid) => {
      const rc = this.getCampByOwner(fid);
      return {
        id: fid,
        name: FACTIONS[fid].name,
        color: FACTIONS[fid].color,
        score: rc ? rc.score : 0,
        alive: Boolean(rc),
        wallTier: (rc ? rc.wallTier : 1) as 1 | 2 | 3,
        crewCount: this.getTeammates(fid).length,
      };
    });

    const damagedWalls = camp ? camp.walls.filter((w) => w.hp > 0 && w.hp < w.maxHp).length : 0;
    const breachedWalls = camp ? camp.walls.filter((w) => w.hp <= 0).length : 0;

    const snap: HudSnapshot = {
      gameState: this.gameState,
      elapsed: this.elapsed,
      difficulty: this.difficulty,
      hasClaimedCamp: Boolean(camp),
      inOwnTerritory: inOwn,
      claimProgress,
      alertText: this.alertText,
      alertTone: this.alertTone,
      player: {
        hp: p ? Math.ceil(p.hp) : 0,
        maxHp: p ? p.maxHp : PLAYER_MAX_HP,
        alive: p ? p.alive : false,
        respawnTimer: p ? Math.max(0, p.respawnTimer) : 0,
        dashReady: p ? clamp(1 - p.dashCooldown / DASH_COOLDOWN, 0, 1) : 1,
        carried: p ? { ...p.carried } : emptyBag(),
        carriedTotal: p ? bagTotal(p.carried) : 0,
        carryCap: p ? p.carryCap : 90,
        foodAvailable: (p ? p.carried.food : 0) + (camp ? camp.stockpile.food : 0),
      },
      camp: {
        hp: camp ? Math.ceil(camp.hp) : 0,
        maxHp: camp ? camp.maxHp : 360,
        stockpile: camp ? { ...camp.stockpile } : emptyBag(),
        territoryRadius: camp ? camp.territoryRadius : BASE_TERRITORY_RADIUS,
        wallTier: camp ? camp.wallTier : 1,
        wallCount: camp ? camp.walls.length : 0,
        damagedWalls,
        breachedWalls,
        upkeepTimer: camp ? camp.upkeepTimer : UPKEEP_INTERVAL,
        upkeepHealthy: camp ? camp.upkeepHealthy : true,
        upkeepShortage: camp ? camp.upkeepShortage : '',
        underAttack: camp ? camp.underAttackTimer > 0 : false,
        score: camp ? camp.score : 0,
        victoryScore: VICTORY_SCORE,
        crewCap: camp ? this.getCrewCap(camp) : BASE_CREW_CAP,
        crewCount: mates.length,
        barracksCount: camp ? camp.buildings.filter((b) => b.type === 'barracks').length : 0,
        brazierCount: camp ? camp.buildings.filter((b) => b.type === 'brazier').length : 0,
      },
      teammates: mates,
      selectedBuilding,
      placingType: this.placingType,
      rivals,
      rivalsAlive: rivals.filter((r) => r.alive).length,
      victory: this.victory,
      endReason: this.endReason,
      stats: {
        score: camp ? camp.score : 0,
        time: Math.round(this.elapsed),
        kills: camp ? camp.kills : 0,
        bankedTotal: camp ? Math.round(camp.bankedTotal) : 0,
        buildingsBuilt: this.buildingsBuilt,
        wallsUpgraded: this.wallsUpgraded,
      },
      bestRecord: { ...this.records },
      minimap: {
        playerX: p ? p.x : WORLD_WIDTH / 2,
        playerY: p ? p.y : WORLD_HEIGHT / 2,
        camps: this.campfires.map((c) => ({
          x: c.x,
          y: c.y,
          owner: c.owner,
          color: c.owner ? FACTIONS[c.owner].color : '#a8a29e',
          territoryRadius: c.territoryRadius,
          alive: c.hp > 0 || !c.owner,
        })),
        units: this.units
          .filter((u) => u.alive)
          .map((u) => ({
            x: u.x,
            y: u.y,
            faction: u.faction,
            isLeader: u.isLeader,
            color: FACTIONS[u.faction].color,
          })),
        loots: this.loots.map((l) => ({ x: l.x, y: l.y })),
      },
      muted: sound.isMuted(),
      dayPhase: this.dayPhase,
    };
    this.onHudUpdate(snap);
  }
}
