import { useSyncExternalStore } from 'react';
import { getFpsHudSnapshot, subscribeFpsHud } from './fpsHudStore';
import type { WeaponId } from './fpsWeapons';

function WeaponIcon({ id, compact = false }: { id: WeaponId; compact?: boolean }) {
  const w = compact ? 38 : 54;
  const h = compact ? 16 : 22;
  if (id === 'assault_rifle') {
    return (
      <svg viewBox="0 0 64 24" width={w} height={h} fill="currentColor" aria-hidden="true">
        <path d="M5 10h14l4-4h20l3 3h13v3h-9l-2 2H34l-3 7h-5l2-7H18l-2 6h-5l2-6H5v-4z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 24" width={compact ? 30 : 42} height={h} fill="currentColor" aria-hidden="true">
      <path d="M8 6h28l4 2v4H23l-3 9h-6l2-9H8V6z" />
    </svg>
  );
}

/**
 * Tactile Halo-classic FPS/TPS HUD overlay rendered in React above the R3F canvas.
 * Features:
 *  - 360° Directional Red Damage Glow ("bagliore rosso" arcs + 4 screen-edge crimson gradients)
 *  - Single 0–100 Health Bar with delayed trailing ghost bar & cover regeneration indicator (replaces hearts)
 *  - Dynamic Halo Reticle adapting to MA5 Assault Rifle vs M6 Magnum + crisp hitmarker X
 *  - 2-Slot Weapon Strip + Stance & Camera Mode indicators
 */
export function FpsHudOverlay() {
  const snap = useSyncExternalStore(subscribeFpsHud, getFpsHudSnapshot);

  const showCombatHud = !snap.paused && !snap.gameOver;
  const showShooterReticle = showCombatHud && snap.onFoot && snap.cameraMode !== 'top';
  const activeWeapon = snap.slots[snap.activeSlot];
  const secondarySlot: 0 | 1 = snap.activeSlot === 0 ? 1 : 0;
  const secondaryWeapon = snap.slots[secondarySlot];

  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (snap.ghostHp / Math.max(1, snap.maxHp)) * 100));
  const hpTone = snap.critical ? 'critical' : hpPct <= 58 ? 'warn' : 'healthy';

  const stanceLabel =
    snap.stance === 'crouch' ? 'ACCOVACCIATO' : snap.stance === 'air' ? 'IN VOLO' : 'IN PIEDI';
  const camLabel =
    snap.cameraMode === 'first' ? '1ª PERSONA' : snap.cameraMode === 'third' ? '3ª PERSONA' : "DALL'ALTO";

  const showDmg = snap.damageFlashEnabled && !snap.gameOver;
  const critAlpha = snap.critical && !snap.gameOver ? Math.min(0.65, (32 - snap.hp) / 32 * 0.65) : 0;

  return (
    <div id="fpsHudRoot" className="fps-hud-root" aria-hidden="true">
      {/* ==================== 1. DIRECTIONAL RED DAMAGE GLOW (4 SCREEN EDGES) ==================== */}
      {showDmg && (
        <div className="fps-dmg-edges">
          <div className="fps-dmg-edge fps-dmg-edge-top" style={{ opacity: snap.damageEdges.top }} />
          <div className="fps-dmg-edge fps-dmg-edge-right" style={{ opacity: snap.damageEdges.right }} />
          <div className="fps-dmg-edge fps-dmg-edge-bottom" style={{ opacity: snap.damageEdges.bottom }} />
          <div className="fps-dmg-edge fps-dmg-edge-left" style={{ opacity: snap.damageEdges.left }} />
          {critAlpha > 0.01 && (
            <div className="fps-dmg-critical" style={{ opacity: critAlpha }} />
          )}
        </div>
      )}

      {/* ==================== 2. 360° DIRECTIONAL HIT ARCS AROUND RETICLE ==================== */}
      {showDmg && snap.damageArcs.length > 0 && (
        <svg className="fps-dmg-ring" viewBox="-160 -160 320 320" width="320" height="320">
          <defs>
            <linearGradient id="fpsDmgArcGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ff2438" stopOpacity="1" />
              <stop offset="100%" stopColor="#ff6b52" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          {snap.damageArcs.map((arc) => (
            <g
              key={arc.id}
              transform={`rotate(${arc.angleDeg.toFixed(1)})`}
              opacity={arc.alpha.toFixed(3)}
            >
              {/* Soft outer red glow arc */}
              <path
                d="M -42 -118 A 125 125 0 0 1 42 -118"
                fill="none"
                stroke="#ff1e34"
                strokeWidth="14"
                strokeLinecap="round"
                opacity="0.34"
              />
              {/* Crisp crimson directional chevron arc */}
              <path
                d="M -36 -116 A 122 122 0 0 1 36 -116 L 26 -105 A 108 108 0 0 0 -26 -105 Z"
                fill="url(#fpsDmgArcGrad)"
              />
              <polygon points="0,-134 -8,-121 8,-121" fill="#ffccd2" />
            </g>
          ))}
        </svg>
      )}

      {/* ==================== 3. HALO CLASSIC DYNAMIC RETICLE & HITMARKER ==================== */}
      {showShooterReticle && (
        <div className={`fps-reticle ${snap.onTarget ? 'is-target' : ''} ${snap.aiming ? 'is-aim' : ''}`}>
          {activeWeapon.id === 'assault_rifle' ? (
            <svg viewBox="-64 -64 128 128" width="128" height="128">
              <circle
                cx="0"
                cy="0"
                r={Math.max(11, Math.min(34, snap.spreadPx))}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeOpacity="0.92"
              />
              <line x1="0" y1={-(snap.spreadPx + 6)} x2="0" y2={-(snap.spreadPx + 1)} stroke="currentColor" strokeWidth="1.8" />
              <line x1="0" y1={snap.spreadPx + 1} x2="0" y2={snap.spreadPx + 6} stroke="currentColor" strokeWidth="1.8" />
              <line x1={-(snap.spreadPx + 6)} y1="0" x2={-(snap.spreadPx + 1)} y2="0" stroke="currentColor" strokeWidth="1.8" />
              <line x1={snap.spreadPx + 1} y1="0" x2={snap.spreadPx + 6} y2="0" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="0" cy="0" r="2.1" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="-64 -64 128 128" width="128" height="128">
              {/* Precision M6 Magnum crosshair + ADS 2x brackets */}
              <circle
                cx="0"
                cy="0"
                r={Math.max(7, Math.min(24, snap.spreadPx * 0.78))}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeOpacity="0.85"
              />
              <line x1="0" y1={-(snap.spreadPx + 9)} x2="0" y2={-4} stroke="currentColor" strokeWidth="1.6" />
              <line x1="0" y1={4} x2="0" y2={snap.spreadPx + 9} stroke="currentColor" strokeWidth="1.6" />
              <line x1={-(snap.spreadPx + 9)} y1="0" x2={-4} y2="0" stroke="currentColor" strokeWidth="1.6" />
              <line x1={4} y1="0" x2={snap.spreadPx + 9} y2="0" stroke="currentColor" strokeWidth="1.6" />
              {snap.aiming && (
                <>
                  <path d="M -28 -16 L -34 -16 L -34 16 L -28 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.8" />
                  <path d="M 28 -16 L 34 -16 L 34 16 L 28 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.8" />
                </>
              )}
              <circle cx="0" cy="0" r="1.8" fill="currentColor" />
            </svg>
          )}

          {snap.hitmarkerAlpha > 0.02 && (
            <svg
              className={`fps-hitmarker ${snap.hitmarkerKill ? 'is-kill' : ''}`}
              viewBox="-24 -24 48 48"
              width="48"
              height="48"
              style={{ opacity: snap.hitmarkerAlpha }}
            >
              <line x1="-13" y1="-13" x2="-5" y2="-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="13" y1="-13" x2="5" y2="-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="-13" y1="13" x2="-5" y2="5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="13" y1="13" x2="5" y2="5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )}
        </div>
      )}

      {/* ==================== 4. SINGLE REGENERATING HEALTH BAR (TOP-LEFT) ==================== */}
      {showCombatHud && (
        <div
          data-testid="fps-health-bar"
          className={`fps-health-wrap ${hpTone} ${snap.isRegenerating ? 'is-regen' : ''}`}
        >
          <div className="fps-health-head">
            <span className="fps-health-label">SALUTE</span>
            <div className="fps-health-nums">
              {snap.armor > 0 && <span className="fps-armor-num">ARM {Math.round(snap.armor)}%</span>}
              <span className="fps-hp-num">{Math.ceil(snap.hp)}</span>
            </div>
          </div>
          <div className="fps-health-track">
            <div className="fps-health-ghost" style={{ width: `${ghostPct.toFixed(1)}%` }} />
            <div className="fps-health-fill" style={{ width: `${hpPct.toFixed(1)}%` }} />
            {snap.isRegenerating && <div className="fps-health-sheen" />}
          </div>
          {(snap.isRegenerating || snap.hp < snap.maxHp) && (
            <div className="fps-health-status">
              {snap.isRegenerating
                ? (snap.inCover ? 'RIPARO · RICARICA RAPIDA' : 'RICARICA SALUTE')
                : snap.critical
                  ? 'SALUTE CRITICA · METTITI AL RIPARO'
                  : `AL RIPARO TRA ${snap.regenCountdownSec.toFixed(1)}s`}
            </div>
          )}
        </div>
      )}

      {/* ==================== 5. 2-SLOT WEAPON STRIP & STANCE (BOTTOM-LEFT) ==================== */}
      {showCombatHud && snap.onFoot && (
        <div data-testid="fps-weapon-dock" className="fps-weapon-dock">
          <div className="fps-weapon-card">
            <div className="fps-weapon-active">
              <div className="fps-weapon-meta">
                <span className="fps-weapon-slot-idx">{snap.activeSlot + 1}</span>
                <span className="fps-weapon-name">{activeWeapon.name}</span>
              </div>
              <div className="fps-weapon-row">
                <span className="fps-weapon-icon">
                  <WeaponIcon id={activeWeapon.id} />
                </span>
                <div className="fps-weapon-ammo">
                  <span className={`fps-ammo-mag ${activeWeapon.mag <= Math.ceil(activeWeapon.magSize * 0.25) ? 'is-low' : ''}`}>
                    {activeWeapon.mag}
                  </span>
                  <span className="fps-ammo-sep">/</span>
                  <span className="fps-ammo-res">{activeWeapon.reserve}</span>
                </div>
              </div>
              {snap.reloading && (
                <div className="fps-reload-track">
                  <div className="fps-reload-fill" style={{ width: `${Math.round(snap.reloadPct * 100)}%` }} />
                </div>
              )}
            </div>

            <div className="fps-weapon-secondary">
              <span className="fps-keycap">Q</span>
              <span className="fps-weapon-sec-icon">
                <WeaponIcon id={secondaryWeapon.id} compact />
              </span>
              <span className="fps-weapon-sec-name">{secondaryWeapon.shortName}</span>
              <span className="fps-weapon-sec-ammo">
                {secondaryWeapon.mag}/{secondaryWeapon.reserve}
              </span>
            </div>
          </div>

          <div className="fps-stance-bar">
            <span className={`fps-stance-item ${snap.stance !== 'stand' ? 'is-active' : ''}`}>
              {stanceLabel}
            </span>
            <span className="fps-stance-sep">·</span>
            <span className="fps-stance-item">
              {camLabel} <kbd className="fps-mini-key">V</kbd>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
