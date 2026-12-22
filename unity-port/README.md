# 창염의 성당 (Sanctum of Ember) — Unity 2D URP 이식 패키지

이 폴더(`unity-port/`)는 기존 웹 프로토타입(`src/`, `public/`)을 그대로 유지하면서, **Unity 2D URP (2022.3 LTS / Unity 6)** 프로젝트로 바로 옮겨 개발을 시작할 수 있도록 정리한 드롭인(Drop-in) 에셋·데이터·C# 모델·에디터 자동화 패키지입니다.

---

## 1. 빠른 시작 (5분 세팅)

1. **Unity Hub**에서 **2D (URP)** 템플릿으로 새 프로젝트를 생성합니다.
   - `2D Sprite` (`com.unity.2d.sprite`), `2D Tilemap Editor`, `Universal RP` 패키지가 기본 포함됩니다.
2. 이 저장소의 `unity-port/Assets/_SanctumOfEmber` 폴더 전체를 새 Unity 프로젝트의 `Assets/` 폴더 아래로 복사합니다.
   - 복사 완료 경로: `<YourUnityProject>/Assets/_SanctumOfEmber/`
3. Unity 에디터로 돌아가 컴파일이 끝나면 상단 메뉴에서 순서대로 실행합니다.
   1. **`Sanctum of Ember → 1. Reimport & Auto-Slice All Sprites`**
      - 모든 UI 이미지(`PPU=100`)와 캐릭터·몬스터·보스 스프라이트(`PPU=256`, 발바닥 피벗 `(0.5, 0.07)`)를 자동 설정합니다.
      - 12종의 4프레임 걷기 시트(`*_walk.png`)를 해상도(`340 / 370 / 420 / 440px`)에 맞춰 4칸으로 자동 슬라이싱합니다.
   2. **`Sanctum of Ember → 2. Import JSON Data to ScriptableObjects & Walk Clips`**
      - `Data/Json/*.json`을 읽어 `ScriptableObjects/` 아래에 캐릭터(4), 몬스터/보스(8), 던전 테마(5), 루트 테이블(1), 루트 데이터베이스(`SanctumGameDatabase.asset`)를 자동 생성합니다.
      - 각 캐릭터·몬스터·보스의 Sprite 참조를 자동 바인딩하고, 8 FPS 루프 걷기 애니메이션 클립(`Art/Animations/*_walk.anim`)까지 일괄 생성합니다.

---

## 2. 폴더 구조 및 에셋 규격

```text
Assets/_SanctumOfEmber/
├── Art/
│   ├── Sprites/
│   │   ├── Heroes/{Aoi,Edel,Scarlet,Sylvia}/        # 340x340 idle, 1360x340 (4f) walk [RGBA]
│   │   ├── Monsters/{SkeletonWarrior,SkeletonMage,HellDemon}/ # 340~370px idle & 4f walk [RGBA]
│   │   └── Bosses/{Wood_Thorn,Water_Abyss,Earth_Terra,Fire_Ignis,Abyss_Belial}/ # 420~440px [RGBA]
│   ├── UI/
│   │   ├── Portraits/                               # 300x300 (영웅 4 + 보스 5)
│   │   ├── FullIllustrations/                       # 540x720 (영웅 4)
│   │   ├── CutIns/                                  # 720x240 (영웅 4 + 보스 5)
│   │   └── Backgrounds/                             # 1280x720 (타이틀 성당 배경)
│   ├── Animations/                                  # Editor 툴 실행 시 *_walk.anim 자동 생성
│   └── Tilemaps/                                    # Isometric Tilemap 타일셋 배치용
├── Audio/                                           # SFX / BGM 배치용 (WebAudio 대체)
├── Data/
│   ├── Json/                                        # Unity JsonUtility 호환 원본 JSON 6종
│   └── ScriptableObjects/                           # Editor 툴 실행 시 .asset 자동 생성
├── Prefabs/
├── Scenes/
├── Settings/
└── Scripts/
    ├── Runtime/                                     # SanctumOfEmber.Runtime.asmdef
    │   ├── Core/IsoCoordinateUtility.cs             # 2:1 아이소메트릭 좌표 & Y-정렬 헬퍼
    │   ├── Data/*.cs                                # Enum, JSON DTO, EquipItemInstance(전투력 계산)
    │   └── ScriptableObjects/*.cs                   # Character/Monster/Theme/Loot/GameDatabase SO
    └── Editor/                                      # SanctumOfEmber.Editor.asmdef
        ├── SanctumSpriteAutoImporter.cs             # AssetPostprocessor + 자동 슬라이서
        └── SanctumDataSyncTool.cs                   # JSON -> ScriptableObject & Walk Clip 생성기
```

### 스프라이트 규격 메모
- 모든 PNG 스프라이트는 Unity `TextureImporter` 호환성을 위해 **32-bit RGBA**로 정규화되어 있습니다.
- 모든 인게임 스프라이트는 발바닥 기준선이 상단 `93%` 위치에 정렬되어 있어 Unity UV 기준 피벗 **`(0.5, 0.07)`**로 설정됩니다.
- **`PPU = 256`**으로 통일하면 `1.0 × 0.5` 아이소메트릭 타일 그리드 위에서 영웅(`1.33u`), 심연의 악마(`1.45u`), 4대 속성 보스(`1.64u`), 벨리알(`1.72u`)의 체격 비율이 웹 버전과 동일하게 맞습니다.

---

## 3. Unity 2D URP 씬 권장 설정

### Isometric Tilemap & Y-Sorting
1. **Grid**: `Cell Layout = Isometric`, `Cell Size = (1, 0.5, 1)` (웹 `96×48` 타일의 `2:1` 비율과 동일).
2. **Project Settings → Graphics / URP 2D Renderer Data**:
   - `Transparency Sort Mode = Custom Axis`
   - `Transparency Sort Axis = (0, 1, 0)` (화면 아래쪽 캐릭터가 앞쪽에 그려지도록 Y-정렬).
3. `IsoCoordinateUtility.DungeonToUnityWorld(wx, wy)`를 사용하면 웹 던전 생성 로직(`60×60` 타일 좌표)을 그대로 Unity 월드 좌표로 변환할 수 있습니다.

### 2D Lights (URP) & VFX
- **어두운 고딕 분위기**: `Global Light 2D` Intensity `0.22 ~ 0.32` + 화로마다 `Point Light 2D` 배치 (`DungeonThemeSO.torchLightColor` 연동).
- **가산 혼합 이펙트**: 웹 Canvas의 `globalCompositeOperation = 'lighter'` 이펙트(검기, 마법진, 화염/얼음/수정 장판)는 Unity URP의 `Universal Render Pipeline/2D/Sprite-Unlit-Default` + **Additive** 블렌드 머티리얼과 `URP Bloom` 포스트 프로세싱으로 옮기면 훨씬 선명하게 구현됩니다.

---

## 4. 웹 코드(`src/`) ↔ Unity 이식 매핑표

| 웹 프로토타입 파일 | Unity 이식 대상 / 대응 구조 |
| --- | --- |
| `src/game/characters.ts` | `Data/Json/characters.json` → `CharacterDefinitionSO` |
| `src/game/dungeon.ts` (`BOSS_DEFS`, `THEME_META`, `generateStageDungeon`) | `Data/Json/monsters_and_bosses.json`, `dungeon_themes.json` → `MonsterDefinitionSO`, `DungeonThemeSO` + `Isometric Tilemap` 생성기 |
| `src/game/loot.ts` | `Data/Json/loot_tables.json` → `LootDatabaseSO` + `EquipItemInstance.RecalculatePowerScore()` |
| `src/game/iso.ts` | `Scripts/Runtime/Core/IsoCoordinateUtility.cs` |
| `src/game/renderCharacter.ts`, `renderMonsters.ts` | `SpriteRenderer` + `Animator` (`*_walk.anim`) + URP 히트 플래시 셰이더 |
| `src/game/renderVfx.ts` | `ParticleSystem` + URP `Shader Graph (Additive)` + Cinemachine Impulse (화면 흔들림) |
| `src/game/GameEngine.ts` | `PlayerController`, `MonsterAI`, `BossPatternRunner`, `StageManager`, `LootMagnetSystem` |
| `src/components/*Hud.tsx`, `InventoryPanel.tsx` | Unity `Canvas (uGUI)` 또는 `UI Toolkit` (구슬 HP/MP는 `Image.FillMethod = Vertical`) |
| `src/game/sound.ts` | `AudioSource` 풀 + 실제 SFX/BGM 오디오 클립 (`Assets/_SanctumOfEmber/Audio/`) |

---

## 5. 웹 에셋 수정 후 재동기화 방법

웹 프로젝트(`public/assets/`)의 스프라이트나 일러스트를 교체했다면 저장소 루트에서 아래 스크립트를 다시 실행하면 `unity-port/Assets/_SanctumOfEmber/Art/`와 `asset_manifest.json`이 자동 갱신됩니다.

```bash
python3 scripts/export_unity_assets.py
```
