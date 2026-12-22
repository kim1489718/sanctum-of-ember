import { useEffect, useRef, useState } from 'react';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { DiabloBottomHud } from './components/DiabloBottomHud';
import { InventoryPanel } from './components/InventoryPanel';
import { MobileTouchControls } from './components/MobileTouchControls';
import { SkillCutIn } from './components/SkillCutIn';
import { TitleScreen } from './components/TitleScreen';
import { TopBarHud } from './components/TopBarHud';
import { GameEngine } from './game/GameEngine';
import { sound } from './game/sound';
import { preloadSprites } from './game/sprites';
import type { CharacterId, HudState } from './types/game';

type ScreenPhase = 'title' | 'select' | 'playing';

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 920;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [screenPhase, setScreenPhase] = useState<ScreenPhase>('title');
  const [selectedCharId, setSelectedCharId] = useState<CharacterId>('aoi');
  const [muted, setMuted] = useState<boolean>(sound.muted);
  const [hud, setHud] = useState<HudState | null>(null);
  const [touchUiEnabled, setTouchUiEnabled] = useState<boolean>(detectTouchViewport);
  const manualTouchOverrideRef = useRef(false);

  useEffect(() => {
    preloadSprites();
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (!manualTouchOverrideRef.current) {
        setTouchUiEnabled(detectTouchViewport());
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    if (screenPhase !== 'playing' || !canvasRef.current) return;
    const engine = new GameEngine(
      canvasRef.current,
      (nextState) => {
        setHud(nextState);
        setMuted(nextState.muted);
      },
      selectedCharId
    );
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
      setHud(null);
    };
    // Start a fresh dungeon run only when entering 'playing' with the selected heroine
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenPhase]);

  const handleToggleMuteGlobal = () => {
    sound.unlock();
    const next = !sound.muted;
    sound.setMuted(next);
    setMuted(next);
    if (engineRef.current) {
      sound.setMuted(next);
    }
  };

  const handleTitleStart = () => {
    sound.unlock();
    sound.playUiClick();
    setScreenPhase('select');
  };

  const handleSelectChar = (id: CharacterId) => {
    sound.unlock();
    sound.playUiClick();
    setSelectedCharId(id);
  };

  const handleDeploy = () => {
    sound.unlock();
    sound.playUiClick();
    setScreenPhase('playing');
  };

  const handleToggleTouchUi = () => {
    manualTouchOverrideRef.current = true;
    setTouchUiEnabled((prev) => !prev);
  };

  const handleReturnToSelect = () => {
    sound.unlock();
    sound.playUiClick();
    if (hud?.characterId) {
      setSelectedCharId(hud.characterId);
    }
    setScreenPhase('select');
  };

  if (screenPhase === 'title') {
    return (
      <main className="game-root">
        <TitleScreen
          muted={muted}
          onStart={handleTitleStart}
          onToggleMute={handleToggleMuteGlobal}
        />
      </main>
    );
  }

  if (screenPhase === 'select') {
    return (
      <main className="game-root">
        <CharacterSelectScreen
          selectedId={selectedCharId}
          muted={muted}
          onSelect={handleSelectChar}
          onDeploy={handleDeploy}
          onBack={() => {
            sound.unlock();
            sound.playUiClick();
            setScreenPhase('title');
          }}
          onToggleMute={handleToggleMuteGlobal}
        />
      </main>
    );
  }

  return (
    <main className="game-root">
      <canvas
        id="game-canvas"
        ref={canvasRef}
        className="game-canvas"
        aria-label="창염의 성당 아이소메트릭 던전 캔버스"
      />

      {hud && (
        <>
          <TopBarHud
            hud={hud}
            touchUiEnabled={touchUiEnabled}
            onSummonWave={() => engineRef.current?.summonWave()}
            onToggleLoot={() => engineRef.current?.toggleLootLabels()}
            onToggleMap={() => engineRef.current?.toggleMinimap()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleTouchUi={handleToggleTouchUi}
            onReturnToSelect={handleReturnToSelect}
          />

          <SkillCutIn cutIn={hud.cutIn} />

          {/* Toast Feed */}
          <div className="toast-stack" aria-live="polite">
            {hud.toasts.map((t) => (
              <div key={t.id} className="toast-item" style={{ borderColor: t.color, color: t.color }}>
                {t.text}
              </div>
            ))}
          </div>

          {touchUiEnabled && !hud.inventoryOpen && !hud.playerDead && (
            <MobileTouchControls
              hud={hud}
              onMoveVector={(nx, ny) => engineRef.current?.setJoystickVector(nx, ny)}
              onAttack={() => engineRef.current?.triggerMobileAttack()}
              onSkill1={() => engineRef.current?.triggerSkill1()}
              onSkill2={() => engineRef.current?.triggerMobileSkill2()}
              onDash={() => engineRef.current?.triggerDash()}
              onPickup={() => engineRef.current?.pickupNearestLoot()}
            />
          )}

          <InventoryPanel
            hud={hud}
            onClose={() => engineRef.current?.toggleInventory(false)}
            onEquipItem={(id) => engineRef.current?.equipItem(id)}
            onUnequipSlot={(slot) => engineRef.current?.unequipSlot(slot)}
            onSalvageItem={(id) => engineRef.current?.salvageItem(id)}
            onAutoEquip={() => engineRef.current?.autoEquipBest()}
            onSalvageNormals={() => engineRef.current?.salvageNormals()}
          />

          <DiabloBottomHud
            hud={hud}
            onSkill1={() => engineRef.current?.triggerSkill1()}
            onSkill2={() => engineRef.current?.triggerSkill2()}
            onDrinkHp={() => engineRef.current?.drinkHpPotion()}
            onDrinkMp={() => engineRef.current?.drinkMpPotion()}
            onToggleInventory={() => engineRef.current?.toggleInventory()}
            onSwitchCharacter={(id) => engineRef.current?.switchCharacter(id)}
          />

          {hud.playerDead && (
            <div className="death-overlay" role="dialog" aria-modal="true" aria-label="전투 불능">
              <div className="death-card">
                <h2 className="death-title">쓰러졌습니다</h2>
                <p className="death-sub">
                  토벌 {hud.kills} · LV.{hud.level} · 보유 골드 {hud.gold.toLocaleString()} G
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    id="btn-respawn"
                    type="button"
                    className="gothic-btn accent lg"
                    onClick={() => engineRef.current?.restartGame()}
                  >
                    성소에서 다시 시작
                  </button>
                  <button
                    id="btn-death-select"
                    type="button"
                    className="gothic-btn lg"
                    onClick={handleReturnToSelect}
                  >
                    캐릭터 선택
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
