import { useEffect, useRef, useState } from 'react';
import { CrewPanel } from './components/CrewPanel';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleMenu } from './components/TitleMenu';
import { WorkbenchPanel } from './components/WorkbenchPanel';
import { GameEngine } from './game/engine';
import { GameRenderer } from './game/renderer';
import {
  BUILDING_LIST,
  Difficulty,
  HudSnapshot,
  TeammateOrder,
  TeammateRole,
} from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [workbenchTab, setWorkbenchTab] = useState<'build' | 'walls'>('build');
  const [crewOpen, setCrewOpen] = useState(false);

  // Keep refs of UI toggles synced for hotkeys
  const uiRef = useRef({ workbenchOpen, workbenchTab, crewOpen });
  uiRef.current = { workbenchOpen, workbenchTab, crewOpen };

  useEffect(() => {
    const engine = new GameEngine((snap) => {
      setHud(snap);
    });
    const renderer = new GameRenderer();
    engineRef.current = engine;
    rendererRef.current = renderer;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.setViewport(w, h);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      engine.keys.add(e.code);

      if (engine.gameState === 'TITLE_MENU') return;

      if (e.code === 'Escape') {
        if (engine.placingType) {
          engine.setPlacingType(null);
        } else if (uiRef.current.workbenchOpen || uiRef.current.crewOpen) {
          setWorkbenchOpen(false);
          setCrewOpen(false);
          engine.clearSelection();
        } else {
          engine.togglePause();
        }
        return;
      }

      if (e.code === 'KeyP') {
        engine.togglePause();
        return;
      }

      if (engine.gameState !== 'PLAYING') return;

      if (e.code === 'Space') {
        engine.triggerDash();
      } else if (e.code === 'KeyQ') {
        engine.triggerQuickHeal();
      } else if (e.code === 'KeyB') {
        if (uiRef.current.workbenchOpen && uiRef.current.workbenchTab === 'build') {
          setWorkbenchOpen(false);
          engine.setPlacingType(null);
        } else {
          setWorkbenchTab('build');
          setWorkbenchOpen(true);
        }
      } else if (e.code === 'KeyV') {
        if (uiRef.current.workbenchOpen && uiRef.current.workbenchTab === 'walls') {
          setWorkbenchOpen(false);
        } else {
          setWorkbenchTab('walls');
          setWorkbenchOpen(true);
          engine.setPlacingType(null);
        }
      } else if (e.code === 'KeyR') {
        setCrewOpen((prev) => !prev);
      } else if (e.code.startsWith('Digit') && uiRef.current.workbenchOpen) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        if (idx >= 0 && idx < BUILDING_LIST.length) {
          const type = BUILDING_LIST[idx].type;
          setWorkbenchTab('build');
          engine.setPlacingType(engine.placingType === type ? null : type);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.keys.delete(e.code);
    };

    const onBlur = () => {
      engine.keys.clear();
      engine.mouseDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      engine.step(dt);
      renderer.render(ctx, engine, engine.viewportW, engine.viewportH);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Automatically reveal Workbench inspector if player clicks one of their placed buildings
  useEffect(() => {
    if (hud?.selectedBuilding && hud.gameState === 'PLAYING') {
      setWorkbenchTab('build');
      setWorkbenchOpen(true);
    }
  }, [hud?.selectedBuilding?.id, hud?.gameState]);

  const handleStart = (diff: Difficulty) => {
    setWorkbenchOpen(false);
    setCrewOpen(false);
    engineRef.current?.startGame(diff);
  };

  const handleToggleWorkbench = (tab: 'build' | 'walls') => {
    if (workbenchOpen && workbenchTab === tab) {
      setWorkbenchOpen(false);
      engineRef.current?.setPlacingType(null);
    } else {
      setWorkbenchTab(tab);
      setWorkbenchOpen(true);
      if (tab === 'walls') {
        engineRef.current?.setPlacingType(null);
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    engineRef.current?.setMouseScreen(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const eng = engineRef.current;
    if (!eng) return;
    eng.setMouseScreen(e.clientX - rect.left, e.clientY - rect.top);
    if (e.button === 0 && !eng.placingType) {
      eng.mouseDown = true;
    }
    eng.handleCanvasClick(e.button);
  };

  const handleCanvasPointerUp = () => {
    if (engineRef.current) {
      engineRef.current.mouseDown = false;
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#161a16]">
      <canvas
        ref={canvasRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className={`block w-full h-full ${hud?.placingType ? 'cursor-crosshair' : 'cursor-pointer'}`}
      />

      {hud?.gameState === 'TITLE_MENU' && (
        <TitleMenu bestRecord={hud.bestRecord} onStart={handleStart} />
      )}

      {hud && (hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && (
        <>
          <HudOverlay
            hud={hud}
            workbenchOpen={workbenchOpen}
            workbenchTab={workbenchTab}
            crewOpen={crewOpen}
            onToggleWorkbench={handleToggleWorkbench}
            onToggleCrew={() => setCrewOpen((p) => !p)}
            onQuickHeal={() => engineRef.current?.triggerQuickHeal()}
            onPause={() => engineRef.current?.togglePause()}
            onToggleMute={() => engineRef.current?.toggleMute()}
          />

          {workbenchOpen && hud.gameState === 'PLAYING' && (
            <WorkbenchPanel
              tab={workbenchTab}
              onTabChange={(t) => {
                setWorkbenchTab(t);
                if (t === 'walls') engineRef.current?.setPlacingType(null);
              }}
              hud={hud}
              onClose={() => {
                setWorkbenchOpen(false);
                engineRef.current?.clearSelection();
              }}
              onSelectPlacing={(type) => engineRef.current?.setPlacingType(type)}
              onUpgradeWalls={() => engineRef.current?.upgradeWalls('player')}
              onRepairWalls={() => engineRef.current?.repairAllWalls('player')}
              onUpgradeBuilding={() => engineRef.current?.upgradeSelectedBuilding()}
              onDemolishBuilding={() => engineRef.current?.demolishSelectedBuilding()}
            />
          )}

          {crewOpen && hud.gameState === 'PLAYING' && (
            <CrewPanel
              hud={hud}
              onClose={() => setCrewOpen(false)}
              onRecruit={(role: TeammateRole) => engineRef.current?.recruitTeammate('player', role)}
              onSetOrder={(id: number, order: TeammateOrder) =>
                engineRef.current?.setTeammateOrder(id, order)
              }
              onSetAllOrder={(order: TeammateOrder) => engineRef.current?.setAllTeammatesOrder(order)}
              onDismiss={(id: number) => engineRef.current?.dismissTeammate(id)}
            />
          )}
        </>
      )}

      {hud?.gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f130f]/70 backdrop-blur-sm p-6">
          <div className="w-full max-w-xs rounded-2xl bg-[#181c18] border border-[#f3efe6]/20 p-6 shadow-2xl space-y-5 text-center">
            <h2 className="font-display text-2xl font-bold text-[#faf6ed]">Paused</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#141814] font-semibold text-sm transition-colors"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => handleStart(hud.difficulty)}
                className="w-full py-2.5 rounded-lg bg-[#252b25] hover:bg-[#313831] text-[#faf6ed] font-medium text-sm transition-colors"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkbenchOpen(false);
                  setCrewOpen(false);
                  engineRef.current?.returnToTitle();
                }}
                className="w-full py-2.5 rounded-lg bg-transparent hover:bg-[#f3efe6]/10 text-[#d6cec0] font-medium text-sm transition-colors"
              >
                Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {hud?.gameState === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          onRestart={() => handleStart(hud.difficulty)}
          onTitle={() => {
            setWorkbenchOpen(false);
            setCrewOpen(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}
    </div>
  );
}
