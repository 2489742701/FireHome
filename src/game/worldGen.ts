import {
  BASE_TERRITORY_RADIUS,
  Campfire,
  GroundDecal,
  ResourceNode,
  ResourceNodeKind,
  RoadPath,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  emptyBag,
} from './types';

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface GeneratedWorld {
  campfires: Campfire[];
  nodes: ResourceNode[];
  roads: RoadPath[];
  decals: GroundDecal[];
  playerSpawn: { x: number; y: number };
  centerClearing: { x: number; y: number; radius: number };
}

export function generateWorld(seed = Date.now()): GeneratedWorld {
  const rand = makeRng(Math.floor(seed));
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;
  const centerClearing = { x: cx, y: cy, radius: 225 };

  // 5 outer campfires: bottom-center-ish for player, 4 around perimeter for rivals
  const campCoords = [
    { x: cx + (rand() - 0.5) * 90, y: WORLD_HEIGHT - 360 + (rand() - 0.5) * 50 }, // Player nearby camp
    { x: 420 + (rand() - 0.5) * 60, y: 400 + (rand() - 0.5) * 60 }, // NW
    { x: WORLD_WIDTH - 420 + (rand() - 0.5) * 60, y: 400 + (rand() - 0.5) * 60 }, // NE
    { x: 430 + (rand() - 0.5) * 60, y: WORLD_HEIGHT - 440 + (rand() - 0.5) * 60 }, // SW
    { x: WORLD_WIDTH - 430 + (rand() - 0.5) * 60, y: WORLD_HEIGHT - 440 + (rand() - 0.5) * 60 }, // SE
  ];

  const campfires: Campfire[] = campCoords.map((pt, i) => ({
    id: i + 1,
    x: pt.x,
    y: pt.y,
    owner: null,
    claimProgress: 0,
    claimingFaction: null,
    hp: 360,
    maxHp: 360,
    radius: 26,
    territoryRadius: BASE_TERRITORY_RADIUS,
    wallTier: 1,
    walls: [],
    buildings: [],
    stockpile: emptyBag(),
    upkeepTimer: 24,
    upkeepHealthy: true,
    upkeepShortage: '',
    underAttackTimer: 0,
    hitFlash: 0,
    smokeTimer: 0,
    bankedTotal: 0,
    score: 0,
    kills: 0,
  }));

  // Winding gravel roads connecting each campfire to central Relic Clearing and adjacent camps
  const roads: RoadPath[] = [];
  const addCurvedRoad = (ax: number, ay: number, bx: number, by: number, bend: number) => {
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const nx = -(by - ay) / (dist(ax, ay, bx, by) || 1);
    const ny = (bx - ax) / (dist(ax, ay, bx, by) || 1);
    const ctrlX = mx + nx * bend;
    const ctrlY = my + ny * bend;
    const points: { x: number; y: number }[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      points.push({
        x: u * u * ax + 2 * u * t * ctrlX + t * t * bx,
        y: u * u * ay + 2 * u * t * ctrlY + t * t * by,
      });
    }
    roads.push({ points });
  };

  for (const camp of campfires) {
    addCurvedRoad(camp.x, camp.y, cx, cy, (rand() - 0.5) * 210);
  }
  addCurvedRoad(campfires[1].x, campfires[1].y, campfires[2].x, campfires[2].y, -85);
  addCurvedRoad(campfires[1].x, campfires[1].y, campfires[3].x, campfires[3].y, 70);
  addCurvedRoad(campfires[2].x, campfires[2].y, campfires[4].x, campfires[4].y, -70);
  addCurvedRoad(campfires[3].x, campfires[3].y, campfires[0].x, campfires[0].y, 50);
  addCurvedRoad(campfires[0].x, campfires[0].y, campfires[4].x, campfires[4].y, 50);

  const nodes: ResourceNode[] = [];
  let nextId = 1;

  const isOnCampClearing = (x: number, y: number, pad: number): boolean => {
    return campfires.some((c) => dist(x, y, c.x, c.y) < BASE_TERRITORY_RADIUS + pad);
  };

  const isOnRoad = (x: number, y: number, clearance: number): boolean => {
    for (const r of roads) {
      for (const p of r.points) {
        if (dist(x, y, p.x, p.y) < clearance) return true;
      }
    }
    return false;
  };

  const overlapsNode = (x: number, y: number, rad: number): boolean => {
    return nodes.some((n) => dist(x, y, n.x, n.y) < n.radius + rad + 18);
  };

  const spawnNode = (kind: ResourceNodeKind, x: number, y: number): void => {
    const scale = 0.9 + rand() * 0.25;
    if (kind === 'tree') {
      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        radius: 22 * scale,
        hp: 45,
        maxHp: 45,
        yieldType: 'wood',
        yieldAmount: 10,
        respawnTimer: 0,
        hitFlash: 0,
        swayPhase: rand() * Math.PI * 2,
        scale,
        variant: Math.floor(rand() * 3),
      });
    } else if (kind === 'rock') {
      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        radius: 23 * scale,
        hp: 65,
        maxHp: 65,
        yieldType: 'stone',
        yieldAmount: 10,
        respawnTimer: 0,
        hitFlash: 0,
        swayPhase: 0,
        scale,
        variant: Math.floor(rand() * 3),
      });
    } else if (kind === 'gold') {
      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        radius: 21 * scale,
        hp: 80,
        maxHp: 80,
        yieldType: 'gold',
        yieldAmount: 9,
        respawnTimer: 0,
        hitFlash: 0,
        swayPhase: rand() * Math.PI * 2,
        scale,
        variant: Math.floor(rand() * 2),
      });
    } else if (kind === 'berry') {
      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        radius: 17 * scale,
        hp: 30,
        maxHp: 30,
        yieldType: 'food',
        yieldAmount: 9,
        respawnTimer: 0,
        hitFlash: 0,
        swayPhase: rand() * Math.PI * 2,
        scale,
        variant: Math.floor(rand() * 2),
      });
    } else {
      nodes.push({
        id: nextId++,
        kind: 'crate',
        x,
        y,
        radius: 18,
        hp: 24,
        maxHp: 24,
        yieldType: 'gold',
        yieldAmount: 12,
        respawnTimer: 0,
        hitFlash: 0,
        swayPhase: 0,
        scale: 1,
        variant: 0,
      });
    }
  };

  // Rich central Relic Clearing ring (high-risk, high-reward gold & crates!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.25;
    const r = 115 + rand() * 50;
    spawnNode('gold', cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const r = 56 + rand() * 24;
    spawnNode('crate', cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }

  // Starter resource ring right outside EVERY campfire so everyone can gather quickly
  for (const camp of campfires) {
    const starterKinds: ResourceNodeKind[] = ['tree', 'tree', 'rock', 'berry', 'tree', 'rock', 'gold', 'berry'];
    starterKinds.forEach((kind, i) => {
      const a = (i / starterKinds.length) * Math.PI * 2 + rand() * 0.25;
      const r = BASE_TERRITORY_RADIUS + 82 + rand() * 55;
      const x = camp.x + Math.cos(a) * r;
      const y = camp.y + Math.sin(a) * r;
      if (
        x > 90 &&
        x < WORLD_WIDTH - 90 &&
        y > 90 &&
        y < WORLD_HEIGHT - 90 &&
        !isOnRoad(x, y, 42) &&
        !overlapsNode(x, y, 22)
      ) {
        spawnNode(kind, x, y);
      }
    });
  }

  // Wild wilderness scattering across the frontier
  const scatter = (kind: ResourceNodeKind, count: number, minEdge: number) => {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 22) {
      attempts++;
      const x = minEdge + rand() * (WORLD_WIDTH - minEdge * 2);
      const y = minEdge + rand() * (WORLD_HEIGHT - minEdge * 2);
      if (isOnCampClearing(x, y, 45)) continue;
      if (dist(x, y, cx, cy) < 195) continue;
      if (isOnRoad(x, y, 46)) continue;
      if (overlapsNode(x, y, 26)) continue;
      spawnNode(kind, x, y);
      placed++;
    }
  };

  scatter('tree', 64, 95);
  scatter('rock', 34, 110);
  scatter('berry', 24, 120);
  scatter('gold', 18, 160);
  scatter('crate', 10, 220);

  // Decorative organic ground decals (clover tufts, fallen autumn leaves, pebbles, wildflowers)
  const decals: GroundDecal[] = [];
  const leafColors = ['#c27834', '#d49538', '#a35629', '#b86e2e'];
  const flowerColors = ['#f5e8c7', '#e8b95a', '#dce5d4'];
  for (let i = 0; i < 420; i++) {
    const x = 60 + rand() * (WORLD_WIDTH - 120);
    const y = 60 + rand() * (WORLD_HEIGHT - 120);
    const roll = rand();
    if (roll < 0.48) {
      decals.push({
        x,
        y,
        radius: 5 + rand() * 8,
        kind: 'tuft',
        angle: rand() * Math.PI * 2,
        color: rand() > 0.5 ? '#3e573a' : '#587551',
      });
    } else if (roll < 0.72) {
      decals.push({
        x,
        y,
        radius: 4 + rand() * 5,
        kind: 'leaf',
        angle: rand() * Math.PI * 2,
        color: leafColors[Math.floor(rand() * leafColors.length)],
      });
    } else if (roll < 0.88) {
      decals.push({
        x,
        y,
        radius: 2.5 + rand() * 3.5,
        kind: 'pebble',
        angle: rand() * Math.PI * 2,
        color: rand() > 0.5 ? '#7c8277' : '#656b60',
      });
    } else if (roll < 0.96) {
      decals.push({
        x,
        y,
        radius: 14 + rand() * 18,
        kind: 'moss',
        angle: rand() * Math.PI * 2,
        color: 'rgba(62, 86, 56, 0.38)',
      });
    } else {
      decals.push({
        x,
        y,
        radius: 2.5 + rand() * 2,
        kind: 'flower',
        angle: rand() * Math.PI * 2,
        color: flowerColors[Math.floor(rand() * flowerColors.length)],
      });
    }
  }

  // Player starts right next to campfire #0 with a clear visual line of sight!
  const playerSpawn = {
    x: campfires[0].x,
    y: campfires[0].y + 115,
  };

  return { campfires, nodes, roads, decals, playerSpawn, centerClearing };
}
