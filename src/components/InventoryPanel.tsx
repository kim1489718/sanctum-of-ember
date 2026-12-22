import { useState } from 'react';
import { CHARACTERS } from '../game/characters';
import { RARITY_COLOR, RARITY_LABEL, SLOT_LABEL } from '../game/loot';
import type { EquipItem, EquipSlot, HudState } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface InventoryPanelProps {
  hud: HudState;
  onClose: () => void;
  onEquipItem: (itemId: string) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onSalvageItem: (itemId: string) => void;
  onAutoEquip: () => void;
  onBatchSalvage: () => void;
  onToggleAutoEquip: () => void;
  onToggleAutoSalvage: () => void;
  onToggleSalvageRarity: (rarity: 'normal' | 'magic' | 'rare') => void;
}

const EQUIP_SLOTS: { slot: EquipSlot; posClass: string }[] = [
  { slot: 'helm', posClass: 'pos-helm' },
  { slot: 'amulet', posClass: 'pos-amulet' },
  { slot: 'weapon', posClass: 'pos-weapon' },
  { slot: 'armor', posClass: 'pos-armor' },
  { slot: 'ring', posClass: 'pos-ring' },
  { slot: 'boots', posClass: 'pos-boots' },
];

export function InventoryPanel({
  hud,
  onClose,
  onEquipItem,
  onUnequipSlot,
  onSalvageItem,
  onAutoEquip,
  onBatchSalvage,
  onToggleAutoEquip,
  onToggleAutoSalvage,
  onToggleSalvageRarity,
}: InventoryPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<'bag' | 'equipped'>('bag');

  if (!hud.inventoryOpen) return null;

  const cfg = CHARACTERS[hud.characterId];
  const salvageMatchCount = hud.inventory.filter(
    (i) => i.rarity !== 'unique' && hud.salvageRarities[i.rarity]
  ).length;
  const selectedItem: EquipItem | null =
    selectedSource === 'bag'
      ? hud.inventory.find((i) => i.id === selectedId) ?? hud.inventory[0] ?? null
      : Object.values(hud.equipped).find((i) => i && i.id === selectedId) ?? null;

  const equippedCompare: EquipItem | undefined =
    selectedItem && selectedSource === 'bag' ? hud.equipped[selectedItem.slot] : undefined;

  const powerDelta =
    selectedItem && selectedSource === 'bag'
      ? selectedItem.powerScore - (equippedCompare?.powerScore ?? 0)
      : 0;

  return (
    <aside id="inventory-panel" className="inventory-panel" aria-label="장비 및 인벤토리">
      <div className="inv-header">
        <div>
          <h2 className="inv-title">장비 및 소지품</h2>
          <p className="inv-subtitle">탭/클릭 선택 · 재탭 또는 [장착하기]로 장착</p>
        </div>
        <button id="btn-close-inventory" type="button" className="gothic-btn icon-only" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="inv-body-layout">
        <div className="inv-col-left">
          {/* Paper-Doll Chamber */}
          <div className="paperdoll-chamber">
            <img src={cfg.fullUrl} alt={cfg.name} className="paperdoll-art" draggable={false} />
            <div className="paperdoll-vignette" />
            <div className="paperdoll-slots">
              {EQUIP_SLOTS.map(({ slot, posClass }) => {
                const eq = hud.equipped[slot];
                const col = eq ? RARITY_COLOR[eq.rarity] : '#4e4236';
                return (
                  <button
                    key={slot}
                    id={`equip-slot-${slot}`}
                    type="button"
                    className={`equip-slot-btn ${posClass} ${eq ? `rarity-${eq.rarity}` : 'empty'} ${
                      selectedSource === 'equipped' && eq && selectedItem?.id === eq.id ? 'selected' : ''
                    }`}
                    onClick={() => {
                      if (eq) {
                        setSelectedSource('equipped');
                        setSelectedId(eq.id);
                      }
                    }}
                    onDoubleClick={() => eq && onUnequipSlot(slot)}
                    title={eq ? `${eq.name} (더블클릭 해제)` : `${SLOT_LABEL[slot]} (비어 있음)`}
                  >
                    {eq ? (
                      <ItemIcon slot={slot} color={col} size={26} />
                    ) : (
                      <span className="slot-empty-label">{SLOT_LABEL[slot]}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Computed Stats */}
          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-lbl">공격력</span>
              <strong id="stat-atk" className="stat-val">{hud.stats.atk}</strong>
            </div>
            <div className="stat-box">
              <span className="stat-lbl">방어력</span>
              <strong id="stat-def" className="stat-val">{hud.stats.def}</strong>
            </div>
            <div className="stat-box">
              <span className="stat-lbl">치명타</span>
              <strong id="stat-crit" className="stat-val">{Math.round(hud.stats.critRate * 100)}%</strong>
            </div>
            <div className="stat-box">
              <span className="stat-lbl">최대 HP</span>
              <strong id="stat-hp" className="stat-val">{hud.stats.maxHp}</strong>
            </div>
            <div className="stat-box">
              <span className="stat-lbl">최대 MP</span>
              <strong id="stat-mp" className="stat-val">{hud.stats.maxMp}</strong>
            </div>
          </div>
        </div>

        <div className="inv-col-right">
          {/* Backpack Grid (24 slots) */}
          <div className="bag-header-row">
            <span className="bag-title">가방 ({hud.inventory.length}/24)</span>
            <div className="bag-actions">
              <button id="btn-auto-equip" type="button" className="mini-btn gold" onClick={onAutoEquip}>
                최적 자동 장착
              </button>
              <button id="btn-batch-salvage" type="button" className="mini-btn" onClick={onBatchSalvage}>
                일괄 분해 ({salvageMatchCount})
              </button>
            </div>
          </div>

          <div className="loot-filter-bar" role="group" aria-label="자동 장착 및 분해 필터">
            <label className={`filter-chip ${hud.autoEquipEnabled ? 'on' : ''}`}>
              <input
                id="toggle-auto-equip"
                type="checkbox"
                checked={hud.autoEquipEnabled}
                onChange={onToggleAutoEquip}
              />
              <span>자동 장착</span>
            </label>
            <label className={`filter-chip ${hud.autoSalvageEnabled ? 'on' : ''}`}>
              <input
                id="toggle-auto-salvage"
                type="checkbox"
                checked={hud.autoSalvageEnabled}
                onChange={onToggleAutoSalvage}
              />
              <span>자동 분해</span>
            </label>
            <span className="filter-sep" aria-hidden="true">|</span>
            <label className={`filter-chip rarity-chip-normal ${hud.salvageRarities.normal ? 'on' : ''}`}>
              <input
                id="filter-normal"
                type="checkbox"
                checked={hud.salvageRarities.normal}
                onChange={() => onToggleSalvageRarity('normal')}
              />
              <span>일반</span>
            </label>
            <label className={`filter-chip rarity-chip-magic ${hud.salvageRarities.magic ? 'on' : ''}`}>
              <input
                id="filter-magic"
                type="checkbox"
                checked={hud.salvageRarities.magic}
                onChange={() => onToggleSalvageRarity('magic')}
              />
              <span>매직</span>
            </label>
            <label className={`filter-chip rarity-chip-rare ${hud.salvageRarities.rare ? 'on' : ''}`}>
              <input
                id="filter-rare"
                type="checkbox"
                checked={hud.salvageRarities.rare}
                onChange={() => onToggleSalvageRarity('rare')}
              />
              <span>레어</span>
            </label>
          </div>

          <div className="bag-grid">
            {Array.from({ length: 24 }, (_, idx) => {
              const item = hud.inventory[idx];
              const isSelected = Boolean(item && selectedSource === 'bag' && selectedItem?.id === item.id);
              return (
                <button
                  key={idx}
                  id={`inv-slot-${idx}`}
                  type="button"
                  className={`bag-slot ${item ? `rarity-${item.rarity}` : 'empty'} ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    if (!item) return;
                    if (isSelected) {
                      onEquipItem(item.id);
                    } else {
                      setSelectedSource('bag');
                      setSelectedId(item.id);
                    }
                  }}
                  onDoubleClick={() => item && onEquipItem(item.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (item) onEquipItem(item.id);
                  }}
                  title={item ? `${item.name} (${RARITY_LABEL[item.rarity]})` : '빈 칸'}
                >
                  {item && <ItemIcon slot={item.slot} color={RARITY_COLOR[item.rarity]} size={22} />}
                  {item?.isNew && <span className="new-dot" />}
                </button>
              );
            })}
          </div>

          {/* Item Inspector Card */}
      <div id="item-inspector" className="item-inspector">
        {selectedItem ? (
          <>
            <div className="inspector-top">
              <div className="inspector-icon">
                <ItemIcon slot={selectedItem.slot} color={RARITY_COLOR[selectedItem.rarity]} size={36} />
              </div>
              <div className="inspector-titles">
                <div className="inspector-name" style={{ color: RARITY_COLOR[selectedItem.rarity] }}>
                  {selectedItem.rarity === 'unique' ? '★ ' : ''}
                  {selectedItem.name}
                </div>
                <div className="inspector-meta">
                  <span style={{ color: RARITY_COLOR[selectedItem.rarity] }}>
                    {RARITY_LABEL[selectedItem.rarity]}
                  </span>
                  <span> · {SLOT_LABEL[selectedItem.slot]} · LV.{selectedItem.level}</span>
                </div>
              </div>
              {selectedSource === 'bag' && (
                <div className={`power-delta ${powerDelta > 0 ? 'up' : powerDelta < 0 ? 'down' : ''}`}>
                  {powerDelta > 0 ? `▲ +${powerDelta}` : powerDelta < 0 ? `▼ ${powerDelta}` : '±0'}
                </div>
              )}
            </div>

            <div className="inspector-stats">
              {selectedItem.atk > 0 && <div className="insp-stat primary">공격력 +{selectedItem.atk}</div>}
              {selectedItem.def > 0 && <div className="insp-stat primary">방어력 +{selectedItem.def}</div>}
              {selectedItem.affixes.map((af, i) => (
                <div key={i} className="insp-stat affix">
                  {af.label} +{af.value}
                  {af.suffix ?? ''}
                </div>
              ))}
            </div>

            {selectedItem.flavorText && (
              <p className="inspector-flavor">{selectedItem.flavorText}</p>
            )}

            <div className="inspector-btns">
              {selectedSource === 'bag' ? (
                <>
                  <button
                    id="btn-equip-selected"
                    type="button"
                    className="gothic-btn accent flex-1"
                    onClick={() => onEquipItem(selectedItem.id)}
                  >
                    장착하기
                  </button>
                  <button
                    id="btn-salvage-selected"
                    type="button"
                    className="gothic-btn"
                    onClick={() => onSalvageItem(selectedItem.id)}
                  >
                    분해 (+{selectedItem.sellValue}G)
                  </button>
                </>
              ) : (
                <button
                  id="btn-unequip-selected"
                  type="button"
                  className="gothic-btn flex-1"
                  onClick={() => onUnequipSlot(selectedItem.slot)}
                >
                  장착 해제
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="inspector-empty">
            전리품 근처로 이동하면 자석처럼 자동 습득되며,
            <br />
            더 강한 장비 자동 장착 및 등급별 자동 분해를 지원합니다.
          </div>
        )}
      </div>
        </div>
      </div>
    </aside>
  );
}
