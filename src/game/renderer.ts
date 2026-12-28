import { GameEngine } from './engine';
import {
  BUILDING_SPECS,
  Building,
  Campfire,
  FACTIONS,
  LootDrop,
  ResourceNode,
  Unit,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WallSegment,
  bagTotal,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export class GameRenderer {
  private grassPattern: CanvasPattern | null = null;

  private ensureGrassPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.grassPattern) return this.grassPattern;
    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const t = tile.getContext('2d');
    if (!t) return null;

    t.fillStyle = '#476143';
    t.fillRect(0, 0, 160, 160);

    // Subtle organic meadow mottling
    const patches = [
      { x: 24, y: 30, r: 34, c: '#4d6948' },
      { x: 118, y: 42, r: 40, c: '#3f573b' },
      { x: 76, y: 120, r: 42, c: '#4d6a49' },
      { x: 142, y: 132, r: 28, c: '#40593c' },
      { x: 18, y: 126, r: 26, c: '#3d5439' },
    ];
    for (const p of patches) {
      t.fillStyle = p.c;
      t.beginPath();
      t.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      t.fill();
    }

    // Tiny painterly grass strokes
    t.strokeStyle = 'rgba(28, 42, 26, 0.22)';
    t.lineWidth = 1.2;
    for (let i = 0; i < 36; i++) {
      const x = (i * 47) % 156;
      const y = (i * 83) % 156;
      t.beginPath();
      t.moveTo(x, y);
      t.lineTo(x + ((i % 3) - 1) * 3, y - 5);
      t.stroke();
    }

    this.grassPattern = ctx.createPattern(tile, 'repeat');
    return this.grassPattern;
  }

  public render(ctx: CanvasRenderingContext2D, engine: GameEngine, width: number, height: number): void {
    const t = engine.elapsed;
    ctx.save();

    // Dark pine border backdrop outside world bounds
    ctx.fillStyle = '#1f2b1e';
    ctx.fillRect(0, 0, width, height);

    // Camera transform with hit shake
    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * engine.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * engine.shakeIntensity * 2;
    }
    const offsetX = Math.round(width / 2 - engine.camX + shakeX);
    const offsetY = Math.round(height / 2 - engine.camY + shakeY);

    ctx.translate(offsetX, offsetY);

    const viewLeft = engine.camX - width / 2 - 120;
    const viewRight = engine.camX + width / 2 + 120;
    const viewTop = engine.camY - height / 2 - 120;
    const viewBottom = engine.camY + height / 2 + 120;

    // 1. Textured terrain ground
    const pat = this.ensureGrassPattern(ctx);
    ctx.fillStyle = pat ?? '#476143';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle forest edge vignette framing world boundary
    ctx.strokeStyle = '#253523';
    ctx.lineWidth = 44;
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 2. Winding gravel roads
    this.drawRoads(ctx, engine);

    // 3. Central Relic Clearing ancient stone compass
    this.drawCenterClearing(ctx, engine);

    // 4. Organic ground decals (visible only)
    for (const d of engine.decals) {
      if (d.x < viewLeft || d.x > viewRight || d.y < viewTop || d.y > viewBottom) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.fillStyle = d.color;
      if (d.kind === 'moss') {
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius, d.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'tuft') {
        ctx.beginPath();
        ctx.arc(0, 0, d.radius * 0.65, 0, Math.PI * 2);
        ctx.arc(d.radius * 0.55, 2, d.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Territory floor rings & hearth light washes
    for (const camp of engine.campfires) {
      this.drawCampGround(ctx, camp, t);
    }

    // 6. Placement preview (if active)
    if (engine.placingType && engine.gameState === 'PLAYING') {
      this.drawPlacementPreview(ctx, engine);
    }

    // 7. Flat ground buildings (spike traps, farm plots)
    for (const camp of engine.campfires) {
      for (const b of camp.buildings) {
        if (b.type === 'spike_trap' || b.type === 'farm') {
          this.drawBuilding(ctx, b, t, engine.selectedBuildingId === b.id);
        }
      }
    }

    // 8. Loot satchels
    for (const l of engine.loots) {
      if (l.x < viewLeft || l.x > viewRight || l.y < viewTop || l.y > viewBottom) continue;
      this.drawLoot(ctx, l, t);
    }

    // 9. Perimeter walls (auto-built!)
    for (const camp of engine.campfires) {
      if (!camp.owner) continue;
      for (const w of camp.walls) {
        this.drawWall(ctx, camp, w, t);
      }
    }

    // 10. Y-sorted entities: campfires, taller buildings, resource nodes, units
    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [];

    for (const camp of engine.campfires) {
      items.push({ y: camp.y, draw: () => this.drawCampfire(ctx, camp, t) });
      for (const b of camp.buildings) {
        if (b.type !== 'spike_trap' && b.type !== 'farm') {
          items.push({ y: b.y, draw: () => this.drawBuilding(ctx, b, t, engine.selectedBuildingId === b.id) });
        }
      }
    }

    for (const n of engine.nodes) {
      if (n.respawnTimer > 0) continue;
      if (n.x < viewLeft || n.x > viewRight || n.y < viewTop || n.y > viewBottom) continue;
      items.push({ y: n.y, draw: () => this.drawNode(ctx, n, t) });
    }

    for (const u of engine.units) {
      if (!u.alive) continue;
      if (u.x < viewLeft || u.x > viewRight || u.y < viewTop || u.y > viewBottom) continue;
      items.push({ y: u.y, draw: () => this.drawUnit(ctx, u, t) });
    }

    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();

    // 11. Projectiles (arrows)
    for (const pr of engine.projectiles) {
      const a = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(a);
      ctx.strokeStyle = '#3b2414';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(4, -3.5);
      ctx.lineTo(4, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-13, -3);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-13, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 12. Particles
    for (const p of engine.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        const progress = 1 - alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.2 + progress * 0.85), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'arc' && p.tx !== undefined && p.ty !== undefined) {
        const prog = 1 - alpha;
        const ix = p.x + (p.tx - p.x) * prog;
        const iy = p.y + (p.ty - p.y) * prog - Math.sin(prog * Math.PI) * 52;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(ix, iy, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff8eb';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1.8 - alpha * 0.7 : 0.6 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. Floating text feedback
    for (const ft of engine.texts) {
      const alpha = clamp(ft.life / (ft.maxLife * 0.6), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ft.size ?? 13}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(18, 22, 18, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 14. Subtle golden-dusk ambient grading (never murky dark!)
    const duskStrength = (Math.sin(engine.dayPhase * Math.PI * 2) * 0.5 + 0.5) * 0.14;
    if (duskStrength > 0.01) {
      ctx.fillStyle = `rgba(38, 28, 48, ${duskStrength.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Soft screen vignette for depth
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.36,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.74
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(12,16,12,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // 15. Screen-space directional guide arrows (Campfire home / Unclaimed camp)
    if (engine.gameState === 'PLAYING') {
      this.drawGuideArrows(ctx, engine, width, height);
    }
  }

  private drawRoads(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of engine.roads) {
      if (r.points.length < 2) continue;
      // Outer muddy border
      ctx.strokeStyle = 'rgba(72, 60, 42, 0.45)';
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.moveTo(r.points[0].x, r.points[0].y);
      for (let i = 1; i < r.points.length; i++) ctx.lineTo(r.points[i].x, r.points[i].y);
      ctx.stroke();

      // Inner warm dirt path
      ctx.strokeStyle = '#8b7756';
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(r.points[0].x, r.points[0].y);
      for (let i = 1; i < r.points.length; i++) ctx.lineTo(r.points[i].x, r.points[i].y);
      ctx.stroke();

      // Center worn ochre track
      ctx.strokeStyle = 'rgba(168, 146, 108, 0.45)';
      ctx.lineWidth = 14;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCenterClearing(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const { x, y, radius } = engine.centerClearing;
    ctx.save();
    // Sandy stone plaza
    const grad = ctx.createRadialGradient(x, y, 16, x, y, radius);
    grad.addColorStop(0, '#9c8c6c');
    grad.addColorStop(0.7, '#7e7356');
    grad.addColorStop(1, 'rgba(71, 97, 67, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Engraved relic compass ring
    ctx.strokeStyle = 'rgba(235, 208, 142, 0.36)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 36, y + Math.sin(a) * 36);
      ctx.lineTo(x + Math.cos(a) * 92, y + Math.sin(a) * 92);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCampGround(ctx: CanvasRenderingContext2D, camp: Campfire, t: number): void {
    ctx.save();
    if (!camp.owner) {
      // Unclaimed clearing ring
      const pulse = 0.25 + Math.sin(t * 2.8) * 0.1;
      ctx.fillStyle = 'rgba(136, 120, 92, 0.42)';
      ctx.beginPath();
      ctx.arc(camp.x, camp.y, 118, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(252, 211, 77, ${pulse + 0.2})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(camp.x, camp.y, 102, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Claim progress arc
      if (camp.claimProgress > 0.01 && camp.claimingFaction) {
        ctx.strokeStyle = FACTIONS[camp.claimingFaction].color;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(
          camp.x,
          camp.y,
          102,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * clamp(camp.claimProgress, 0, 1)
        );
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const meta = FACTIONS[camp.owner];
    // Warm packed earth inside territory
    const dirt = ctx.createRadialGradient(camp.x, camp.y, 24, camp.x, camp.y, camp.territoryRadius);
    dirt.addColorStop(0, 'rgba(154, 124, 82, 0.62)');
    dirt.addColorStop(0.55, 'rgba(116, 104, 72, 0.35)');
    dirt.addColorStop(1, 'rgba(71, 97, 67, 0.08)');
    ctx.fillStyle = dirt;
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, camp.territoryRadius, 0, Math.PI * 2);
    ctx.fill();

    // Hearth warm amber firelight glow
    const flicker = 1 + Math.sin(t * 7.5 + camp.id) * 0.045;
    const glow = ctx.createRadialGradient(camp.x, camp.y, 8, camp.x, camp.y, 165 * flicker);
    glow.addColorStop(0, 'rgba(255, 198, 92, 0.34)');
    glow.addColorStop(0.45, 'rgba(245, 138, 42, 0.14)');
    glow.addColorStop(1, 'rgba(245, 138, 42, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, 165 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Subtle faction territory edge line
    ctx.strokeStyle = camp.underAttackTimer > 0 ? 'rgba(239, 68, 68, 0.72)' : meta.glow;
    ctx.lineWidth = camp.underAttackTimer > 0 ? 4 : 3;
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, camp.territoryRadius + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Banking drop-zone inner ring
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawWall(ctx: CanvasRenderingContext2D, camp: Campfire, w: WallSegment, t: number): void {
    const meta = FACTIONS[camp.owner!];
    ctx.save();
    if (w.hp <= 0) {
      // Breached rubble outline so player sees the gap!
      ctx.strokeStyle = 'rgba(54, 46, 38, 0.55)';
      ctx.lineWidth = 6;
      ctx.setLineDash([6, 9]);
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    const anim = w.buildAnim;
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / (len || 1);
    const ny = dx / (len || 1);

    if (w.isGate) {
      // Friendly gate arch threshold (translucent amber bar + glowing torch posts)
      ctx.strokeStyle = meta.color;
      ctx.globalAlpha = 0.28 + Math.sin(t * 2.2) * 0.06;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Gate posts
      [
        { x: w.x1, y: w.y1 },
        { x: w.x2, y: w.y2 },
      ].forEach((pt) => {
        ctx.fillStyle = camp.wallTier === 1 ? '#5c3c24' : camp.wallTier === 2 ? '#64748b' : '#334155';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Warm mini brazier flame on gate post
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + Math.sin(t * 10 + pt.x) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      return;
    }

    // Solid ground shadow
    ctx.strokeStyle = 'rgba(18, 22, 16, 0.42)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w.x1 + nx * 4, w.y1 + ny * 4 + 4);
    ctx.lineTo(w.x2 + nx * 4, w.y2 + ny * 4 + 4);
    ctx.stroke();

    // Main wall body color by tier
    const bodyColor =
      w.hitFlash > 0
        ? '#fef3c7'
        : camp.wallTier === 1
          ? '#7c5331'
          : camp.wallTier === 2
            ? '#7f8b96'
            : '#3e4c59';
    const topColor =
      camp.wallTier === 1 ? '#9d6b43' : camp.wallTier === 2 ? '#a2aeb8' : '#64748b';

    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1d1b18';
    ctx.lineWidth = (camp.wallTier === 3 ? 17 : camp.wallTier === 2 ? 15 : 13) * anim + 3;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = (camp.wallTier === 3 ? 16 : camp.wallTier === 2 ? 14 : 12) * anim;
    ctx.stroke();

    // Detail marks: palisade logs or stone battlements
    const posts = camp.wallTier === 1 ? 6 : 5;
    for (let i = 0; i <= posts; i++) {
      const f = i / posts;
      const px = w.x1 + dx * f;
      const py = w.y1 + dy * f;
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.arc(px, py - 2, camp.wallTier === 1 ? 4.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (camp.wallTier === 3 && i % 2 === 1) {
        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.arc(px, py - 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Health bar only when damaged
    const ratio = w.hp / w.maxHp;
    if (ratio < 0.96) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(w.mx - 14, w.my - 14, 28, 4);
      ctx.fillStyle = ratio > 0.5 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(w.mx - 14, w.my - 14, 28 * ratio, 4);
    }

    ctx.restore();
  }

  private drawCampfire(ctx: CanvasRenderingContext2D, camp: Campfire, t: number): void {
    ctx.save();
    ctx.translate(camp.x, camp.y);

    // Shadow
    ctx.fillStyle = 'rgba(18, 22, 16, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone hearth ring
    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const a = (i / stoneCount) * Math.PI * 2;
      const sx = Math.cos(a) * 21;
      const sy = Math.sin(a) * 18;
      ctx.fillStyle = i % 2 === 0 ? '#78716c' : '#57534e';
      ctx.beginPath();
      ctx.arc(sx, sy, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Crossed charred logs
    ctx.strokeStyle = camp.owner ? '#452412' : '#3a342f';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(13, 7);
    ctx.moveTo(13, -7);
    ctx.lineTo(-13, 7);
    ctx.stroke();

    if (camp.owner) {
      const meta = FACTIONS[camp.owner];
      const f = Math.sin(t * 9 + camp.id) * 2.4;
      const f2 = Math.cos(t * 13 + camp.id) * 1.8;

      // Outer roaring flame
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-13, 3);
      ctx.quadraticCurveTo(-8, -22 + f, 0, -28 + f2);
      ctx.quadraticCurveTo(9, -20 - f, 13, 3);
      ctx.quadraticCurveTo(0, 12, -13, 3);
      ctx.fill();

      // Inner bright amber flame
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.quadraticCurveTo(-3, -14 + f2, 0, -19 + f);
      ctx.quadraticCurveTo(4, -13, 7, 2);
      ctx.quadraticCurveTo(0, 7, -7, 2);
      ctx.fill();

      // Faction banner pole beside hearth
      ctx.strokeStyle = '#3b2414';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, 6);
      ctx.lineTo(26, -34);
      ctx.stroke();
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(26, -34);
      ctx.lineTo(44, -27 + Math.sin(t * 4.5 + camp.id) * 2.5);
      ctx.lineTo(26, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Wooden workbench prop beside hearth
      ctx.fillStyle = 'rgba(18, 22, 16, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-34, 16, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b5e34';
      ctx.strokeStyle = '#2c1b0e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-47, 5, 26, 15, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c8a97e';
      ctx.fillRect(-43, 8, 9, 7);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-31, 9, 7, 3);

      // Campfire HP bar if damaged
      if (camp.hp < camp.maxHp) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-26, -44, 52, 6);
        ctx.fillStyle = meta.color;
        ctx.fillRect(-26, -44, 52 * clamp(camp.hp / camp.maxHp, 0, 1), 6);
      }

      // Label above rival/player camp
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 18, 15, 0.72)';
      ctx.fillText(meta.name, 0, 38);
      ctx.fillStyle = meta.light;
      ctx.fillText(meta.name, 0, 37);
    } else {
      // Unlit ash pile
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(18, 22, 18, 0.85)';
      ctx.strokeText('Unclaimed Campfire', 0, -28);
      ctx.fillStyle = '#fde68a';
      ctx.fillText('Unclaimed Campfire', 0, -28);
    }

    ctx.restore();
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, b: Building, t: number, selected: boolean): void {
    const meta = FACTIONS[b.faction];
    ctx.save();
    ctx.translate(b.x, b.y);
    const scale = 0.55 + b.buildAnim * 0.45;
    ctx.scale(scale, scale);

    if (selected) {
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Contact shadow
    if (b.type !== 'spike_trap') {
      ctx.fillStyle = 'rgba(16, 20, 14, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 6, b.radius, b.radius * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (b.type === 'watchtower') {
      ctx.fillStyle = b.hitFlash > 0 ? '#fef3c7' : '#6c492c';
      ctx.strokeStyle = '#1f1b16';
      ctx.lineWidth = 2;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.strokeRect(-16, -16, 32, 32);
      ctx.fillStyle = '#8b623e';
      ctx.fillRect(-12, -20, 24, 24);
      ctx.strokeRect(-12, -20, 24, 24);
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(-14, -20);
      ctx.lineTo(0, -34);
      ctx.lineTo(14, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (b.type === 'lumber_mill') {
      ctx.fillStyle = '#6c4a2e';
      ctx.strokeStyle = '#1f1b16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spinning saw blades
      ctx.save();
      ctx.rotate(b.angle);
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'quarry') {
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.lineTo(12, -16);
      ctx.stroke();
    } else if (b.type === 'farm') {
      ctx.fillStyle = '#5c4028';
      ctx.strokeStyle = '#3a2819';
      ctx.lineWidth = 2;
      ctx.fillRect(-22, -18, 44, 36);
      ctx.strokeRect(-22, -18, 44, 36);
      ctx.fillStyle = '#eab308';
      for (let r = -12; r <= 12; r += 8) {
        for (let c = -16; c <= 16; c += 8) {
          const sway = Math.sin(t * 2.5 + c * 0.2) * 1.4;
          ctx.beginPath();
          ctx.arc(c + sway, r, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (b.type === 'barracks') {
      ctx.fillStyle = '#d6cab2';
      ctx.strokeStyle = '#1f1b16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.lineTo(0, -24);
      ctx.lineTo(22, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(-8, 12);
      ctx.lineTo(0, -14);
      ctx.lineTo(8, 12);
      ctx.closePath();
      ctx.fill();
    } else if (b.type === 'brazier') {
      const f = Math.sin(t * 8 + b.id) * 1.5;
      ctx.fillStyle = '#374151';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, -2, 10 + f, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'spike_trap') {
      ctx.fillStyle = '#4b382a';
      ctx.strokeStyle = '#291e16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tier indicator dots (up to 3 clean ticks)
    if (b.tier > 1) {
      for (let i = 0; i < b.tier; i++) {
        ctx.fillStyle = '#fcd34d';
        ctx.beginPath();
        ctx.arc((i - (b.tier - 1) / 2) * 8, b.radius + 7, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawNode(ctx: CanvasRenderingContext2D, n: ResourceNode, t: number): void {
    ctx.save();
    ctx.translate(n.x, n.y);
    const hitScale = n.hitFlash > 0 ? 1.12 : 1;
    ctx.scale(hitScale, hitScale);

    // Shadow
    ctx.fillStyle = 'rgba(18, 26, 16, 0.34)';
    ctx.beginPath();
    ctx.ellipse(3, 8, n.radius * 0.95, n.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    if (n.kind === 'tree') {
      const sway = Math.sin(t * 1.4 + n.swayPhase) * 2.2;
      // Trunk
      ctx.fillStyle = '#5c3d24';
      ctx.beginPath();
      ctx.arc(0, 2, 7 * n.scale, 0, Math.PI * 2);
      ctx.fill();
      // Multi-tiered autumn/pine canopy
      const outer = n.variant === 0 ? '#2f5233' : n.variant === 1 ? '#365e38' : '#7c4c24';
      const inner = n.variant === 0 ? '#427044' : n.variant === 1 ? '#4d7d4c' : '#a6652c';
      ctx.fillStyle = n.hitFlash > 0 ? '#d9f99d' : outer;
      ctx.strokeStyle = '#1d2d1e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sway * 0.4, -4, n.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(sway - 2, -8, n.radius * 0.68, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = n.hitFlash > 0 ? '#f1f5f9' : '#7b8480';
      ctx.strokeStyle = '#2d3330';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-n.radius * 0.85, 6);
      ctx.lineTo(-n.radius * 0.55, -n.radius * 0.72);
      ctx.lineTo(n.radius * 0.45, -n.radius * 0.8);
      ctx.lineTo(n.radius * 0.9, 2);
      ctx.lineTo(n.radius * 0.35, n.radius * 0.65);
      ctx.lineTo(-n.radius * 0.6, n.radius * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#9aa39f';
      ctx.beginPath();
      ctx.arc(-4, -5, n.radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'gold') {
      ctx.fillStyle = n.hitFlash > 0 ? '#fef9c3' : '#57534e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, n.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gleaming gold crystals
      const glint = 0.75 + Math.sin(t * 3.5 + n.swayPhase) * 0.25;
      ctx.fillStyle = `rgba(250, 204, 21, ${glint})`;
      [
        { x: -7, y: -5, r: 6.5 },
        { x: 6, y: -3, r: 5.5 },
        { x: 0, y: 6, r: 6 },
      ].forEach((c) => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (n.kind === 'berry') {
      ctx.fillStyle = n.hitFlash > 0 ? '#d9f99d' : '#3a6636';
      ctx.strokeStyle = '#1f361d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-5, 0, 12 * n.scale, 0, Math.PI * 2);
      ctx.arc(6, 2, 11 * n.scale, 0, Math.PI * 2);
      ctx.arc(0, -6, 11 * n.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      [
        [-7, -3],
        [4, -7],
        [8, 3],
        [-2, 5],
        [-8, 6],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (n.kind === 'crate') {
      ctx.fillStyle = n.hitFlash > 0 ? '#fef3c7' : '#a16207';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-15, -15, 30, 30);
      ctx.strokeRect(-15, -15, 30, 30);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(14, 14);
      ctx.moveTo(14, -14);
      ctx.lineTo(-14, 14);
      ctx.stroke();
    }

    // Node HP bar when chipped
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(-16, -n.radius - 12, 32, 4);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-16, -n.radius - 12, 32 * clamp(n.hp / n.maxHp, 0, 1), 4);
    }

    ctx.restore();
  }

  private drawLoot(ctx: CanvasRenderingContext2D, l: LootDrop, t: number): void {
    const bob = Math.sin(t * 4.2 + l.bobPhase) * 2.5;
    ctx.save();
    ctx.translate(l.x, l.y + bob);

    // Subtle warm pulse ring so dropped loot pops unmistakably!
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 16 + Math.sin(t * 5 + l.bobPhase) * 3, 0, Math.PI * 2);
    ctx.fill();

    // Leather satchel
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, t: number): void {
    const meta = FACTIONS[u.faction];
    const bob = Math.sin(u.walkPhase) * 1.8;
    const carryCount = bagTotal(u.carried);

    ctx.save();
    ctx.translate(u.x, u.y);

    // Shadow
    ctx.fillStyle = 'rgba(15, 20, 14, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 8, u.radius * 0.95, u.radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player subtle locator halo so you never lose yourself in big brawls
    if (u.faction === 'player' && u.isLeader) {
      ctx.strokeStyle = 'rgba(252, 211, 77, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, u.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sword swing arc trail
    if (u.swingAnim > 0) {
      const p = 1 - u.swingAnim / 0.2;
      ctx.save();
      ctx.rotate(u.swingAngle);
      ctx.strokeStyle = u.faction === 'player' ? 'rgba(254, 240, 138, 0.85)' : meta.light;
      ctx.lineWidth = 7 * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, u.isLeader ? 36 : 28, -0.95 + p * 0.4, 0.95 - (1 - p) * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, bob);
    ctx.rotate(u.angle);

    // Bulging Carried Supply Pack on back (grows visibly as you gather!)
    if (carryCount > 0) {
      const packSize = 5 + clamp(carryCount / u.carryCap, 0, 1) * 7.5;
      ctx.fillStyle = '#a16207';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-u.radius - packSize * 0.85, -packSize * 0.78, packSize * 1.15, packSize * 1.56, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Faction Cloak / Body
    ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : meta.color;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner head / helm
    ctx.fillStyle = u.isLeader ? '#f6d5a9' : '#e7cfb0';
    ctx.beginPath();
    ctx.arc(3, 0, u.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Crown/bandana for leaders
    if (u.isLeader) {
      ctx.strokeStyle = u.faction === 'player' ? '#fef08a' : meta.light;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(2, 0, u.radius * 0.62, -0.9, 0.9);
      ctx.stroke();
    }

    // Equipped weapon silhouette
    if (u.role === 'archer') {
      ctx.strokeStyle = '#7c4a2e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(10, 8, 9, -1.1, 1.1);
      ctx.stroke();
    } else {
      ctx.strokeStyle = u.role === 'gatherer' ? '#92400e' : '#e2e8f0';
      ctx.lineWidth = u.isLeader ? 3.8 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, 9);
      ctx.lineTo(u.isLeader ? 26 : 20, 9);
      ctx.stroke();
    }

    ctx.restore();

    // Teammate compact order glyph above head
    if (!u.isLeader && u.faction === 'player') {
      const glyph = u.order === 'follow' ? 'F' : u.order === 'guard' ? 'G' : 'H';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(18, 22, 18, 0.8)';
      ctx.beginPath();
      ctx.arc(0, -u.radius - 13, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = u.order === 'follow' ? '#fcd34d' : u.order === 'guard' ? '#60a5fa' : '#6ee7b7';
      ctx.fillText(glyph, 0, -u.radius - 9.5);
    }

    // Slow indicator shimmer
    if (u.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius + 3 + Math.sin(t * 14) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Unit HP bar (only when injured or enemy leader)
    if (u.hp < u.maxHp || (u.isLeader && u.faction !== 'player')) {
      const bw = u.isLeader ? 34 : 24;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(-bw / 2, -u.radius - (u.faction === 'player' && !u.isLeader ? 28 : 14), bw, 4.5);
      ctx.fillStyle = u.faction === 'player' ? '#4ade80' : meta.color;
      ctx.fillRect(
        -bw / 2,
        -u.radius - (u.faction === 'player' && !u.isLeader ? 28 : 14),
        bw * clamp(u.hp / u.maxHp, 0, 1),
        4.5
      );
    }

    ctx.restore();
  }

  private drawPlacementPreview(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const type = engine.placingType!;
    const spec = BUILDING_SPECS[type];
    const x = engine.mouseWorldX;
    const y = engine.mouseWorldY;
    const check = engine.canPlaceBuildingAt('player', type, x, y);

    ctx.save();
    // Show watchtower range or brazier expansion ring
    if (type === 'watchtower') {
      ctx.strokeStyle = check.ok ? 'rgba(250, 204, 21, 0.45)' : 'rgba(248, 113, 113, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, 325, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = check.ok ? 'rgba(74, 222, 128, 0.28)' : 'rgba(239, 68, 68, 0.3)';
    ctx.strokeStyle = check.ok ? '#4ade80' : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, spec.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fefce8';
    ctx.fillText(check.ok ? spec.label : check.reason, x, y - spec.radius - 10);
    ctx.restore();
  }

  private drawGuideArrows(ctx: CanvasRenderingContext2D, engine: GameEngine, w: number, h: number): void {
    const p = engine.getPlayer();
    if (!p || !p.alive) return;
    const ownCamp = engine.getCampByOwner('player');

    let target: { x: number; y: number; color: string; label: string } | null = null;
    if (!ownCamp) {
      const unclaimed = engine.campfires.find((c) => !c.owner);
      if (unclaimed) target = { x: unclaimed.x, y: unclaimed.y, color: '#fcd34d', label: 'Campfire' };
    } else if (ownCamp.underAttackTimer > 0) {
      target = { x: ownCamp.x, y: ownCamp.y, color: '#f87171', label: 'Camp under attack' };
    } else if (bagTotal(p.carried) >= 24) {
      target = { x: ownCamp.x, y: ownCamp.y, color: '#fbbf24', label: 'Return loot home' };
    }

    if (!target) return;
    const sx = w / 2 + (target.x - engine.camX);
    const sy = h / 2 + (target.y - engine.camY);
    if (sx > 60 && sx < w - 60 && sy > 60 && sy < h - 60) return;

    const a = Math.atan2(target.y - p.y, target.x - p.x);
    const r = Math.min(w, h) * 0.38;
    const ax = w / 2 + Math.cos(a) * r;
    const ay = h / 2 + Math.sin(a) * r;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = target.color;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#18181b';
    ctx.fillText(target.label, 0, 23);
    ctx.fillStyle = target.color;
    ctx.fillText(target.label, 0, 22);
    ctx.restore();
  }
}
