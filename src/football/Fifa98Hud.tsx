import React, { useSyncExternalStore } from 'react';
import {
  footballHudActions,
  getFootballHudSnapshot,
  subscribeFootballHud,
  type FootballCameraPreset,
} from './footballHudStore';

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

const CAM_LABELS: Record<FootballCameraPreset, string> = {
  broadcast: 'TELEVISIVA',
  wide: 'ALTA TELE',
  action: 'AZIONE',
};

/**
 * Retro-authentic FIFA '98 Broadcast HUD overlay.
 * Renders strictly while playing a match inside Stadio Angelo Massimino (returns null otherwise).
 * Zero backdrop-filter/backdrop-blur for maximum WebGL performance.
 */
export const Fifa98Hud: React.FC = () => {
  const snap = useSyncExternalStore(
    subscribeFootballHud,
    getFootballHudSnapshot,
    getFootballHudSnapshot,
  );

  if (!snap.active || snap.paused) return null;

  const isFulltime = snap.phase === 'fulltime';
  const showBanner = !isFulltime && snap.bannerVisible && snap.bannerTitle.length > 0;
  const staminaPct = Math.round(Math.max(0, Math.min(1, snap.controlledStamina)) * 100);
  const powerPct = Math.round(Math.max(0, Math.min(1, snap.shotPower)) * 100);
  const powerColor =
    powerPct > 78 ? '#ef4444' : powerPct > 45 ? '#facc15' : '#22c55e';
  const awayPoss = 100 - snap.homePossessionPct;

  const bannerAccent =
    snap.bannerTeam === 'home'
      ? '#e11d38'
      : snap.bannerTeam === 'away'
        ? snap.awayPrimary
        : '#facc15';

  return (
    <div
      className="fifa98-hud"
      data-testid="fifa98-hud"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 18,
        fontFamily: '"Barlow Condensed", "Arial Narrow", "Impact", "Segoe UI", sans-serif',
        userSelect: 'none',
      }}
    >
      {/* ==================== 1. CLASSIC FIFA '98 TOP-LEFT TV SCOREBUG ==================== */}
      <div
        className="fifa98-scorebug"
        data-testid="fifa98-scorebug"
        style={{
          position: 'absolute',
          top: 18,
          left: 20,
          display: 'flex',
          alignItems: 'stretch',
          background: 'linear-gradient(180deg, rgba(16, 26, 46, 0.96) 0%, rgba(9, 15, 28, 0.96) 100%)',
          border: '2px solid rgba(250, 204, 21, 0.82)',
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {/* FIFA '98 Broadcast Gold Brand Tag */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '4px 9px',
            background: 'linear-gradient(180deg, #facc15 0%, #ca8a04 100%)',
            color: '#0a0f1c',
            fontWeight: 900,
            letterSpacing: '0.06em',
            lineHeight: 1,
          }}
        >
          <span style={{ fontSize: 13 }}>98</span>
          <span style={{ fontSize: 9, letterSpacing: '0.1em' }}>LIVE</span>
        </div>

        {/* Home Team (Catania FC Rossazzurri) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 10px 6px 10px' }}>
          <span
            style={{
              width: 10,
              height: 24,
              borderRadius: 2,
              background: `linear-gradient(90deg, ${snap.homePrimary} 50%, ${snap.homeSecondary} 50%)`,
              border: '1px solid rgba(255,255,255,0.4)',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#f8fafc',
            }}
          >
            {snap.homeCode}
          </span>
        </div>

        {/* Score Block */}
        <div
          data-testid="fifa98-score"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 12px',
            background: '#050912',
            borderLeft: '1px solid rgba(255,255,255,0.14)',
            borderRight: '1px solid rgba(255,255,255,0.14)',
            fontVariantNumeric: 'tabular-nums',
            fontSize: 24,
            fontWeight: 900,
            color: '#facc15',
            textShadow: '0 1px 4px rgba(0,0,0,0.8)',
          }}
        >
          <span>{snap.homeScore}</span>
          <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 17 }}>-</span>
          <span>{snap.awayScore}</span>
        </div>

        {/* Away Team (Random Rival) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 10px' }}>
          <span
            style={{
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#f8fafc',
            }}
          >
            {snap.awayCode}
          </span>
          <span
            style={{
              width: 10,
              height: 24,
              borderRadius: 2,
              background: `linear-gradient(90deg, ${snap.awayPrimary} 50%, ${snap.awaySecondary} 50%)`,
              border: '1px solid rgba(255,255,255,0.4)',
              flexShrink: 0,
            }}
          />
        </div>

        {/* 3-Minute Countdown Clock + Period + Match Minute */}
        <div
          data-testid="fifa98-clock"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            minWidth: 74,
            padding: '4px 10px',
            background: '#111c33',
            borderLeft: '2px solid rgba(250, 204, 21, 0.55)',
            fontVariantNumeric: 'tabular-nums',
            lineHeight: 1.05,
          }}
        >
          <span style={{ fontSize: 19, fontWeight: 900, color: '#4ade80', letterSpacing: '0.05em' }}>
            {formatCountdown(snap.remainingSec)}
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#cbd5e1', letterSpacing: '0.08em' }}>
            {snap.half}°T · {String(snap.matchMinute).padStart(2, '0')}&apos;
          </span>
        </div>
      </div>

      {/* ==================== 2. TOP-RIGHT CAMERA & EXIT ACTIONS ==================== */}
      <div
        className="fifa98-top-actions"
        style={{
          position: 'absolute',
          top: 18,
          right: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          className="fifa98-top-btn"
          tabIndex={-1}
          data-hud-interactive="true"
          onClick={(e) => {
            e.currentTarget.blur();
            footballHudActions.onCycleCamera?.();
          }}
          style={{
            padding: '7px 12px',
            background: 'rgba(13, 22, 40, 0.92)',
            border: '1px solid rgba(148, 163, 184, 0.5)',
            borderRadius: 4,
            color: '#f1f5f9',
            fontSize: 13,
            fontWeight: 800,
            letterSpacing: '0.06em',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <span className="fifa98-kb-only">[V] </span>CAM: {CAM_LABELS[snap.cameraPreset]}
        </button>
        <button
          type="button"
          className="fifa98-top-btn"
          tabIndex={-1}
          data-hud-interactive="true"
          data-testid="fifa98-exit-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            footballHudActions.onExit?.();
          }}
          style={{
            padding: '7px 13px',
            background: 'rgba(185, 28, 44, 0.94)',
            border: '1px solid rgba(254, 202, 202, 0.55)',
            borderRadius: 4,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 800,
            letterSpacing: '0.06em',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <span className="fifa98-kb-only">[E] </span>ESCI<span className="fifa98-kb-only"> PARTITA</span>
        </button>
      </div>

      {/* ==================== 3. TRANSIENT FIFA '98 BROADCAST EVENT BANNER ==================== */}
      {showBanner && (
        <div
          data-testid="fifa98-banner"
          style={{
            position: 'absolute',
            top: '20%',
            left: '50%',
            transform: 'translateX(-50%) skewX(-8deg)',
            padding: '12px 34px',
            background: 'linear-gradient(90deg, rgba(10, 18, 36, 0.96) 0%, rgba(20, 34, 64, 0.96) 100%)',
            borderTop: `4px solid ${bannerAccent}`,
            borderBottom: '3px solid #facc15',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.68)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              transform: 'skewX(8deg)',
              fontSize: 38,
              fontWeight: 900,
              letterSpacing: '0.07em',
              color: '#ffffff',
              textShadow: '0 3px 0 rgba(0, 0, 0, 0.72)',
              lineHeight: 1,
            }}
          >
            {snap.bannerTitle}
          </div>
          {snap.bannerSubtitle && (
            <div
              style={{
                transform: 'skewX(8deg)',
                marginTop: 4,
                fontSize: 16,
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#facc15',
              }}
            >
              {snap.bannerSubtitle}
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. BOTTOM-LEFT ACTIVE PLAYER & SHOT POWER GAUGE ==================== */}
      {!isFulltime && (
        <div
          className="fifa98-player-bar"
          data-testid="fifa98-player-bar"
          style={{
            position: 'absolute',
            left: 20,
            bottom: 20,
            width: 236,
            background: 'rgba(10, 18, 34, 0.92)',
            border: '2px solid rgba(44, 181, 245, 0.75)',
            borderRadius: 4,
            padding: '8px 12px',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.58)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 24,
                  background: '#e11d38',
                  color: '#ffffff',
                  fontSize: 16,
                  fontWeight: 900,
                  borderRadius: 3,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {snap.controlledNumber}
              </span>
              <span
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  letterSpacing: '0.05em',
                  color: '#f8fafc',
                }}
              >
                {snap.controlledName}
              </span>
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: snap.humanHasBall ? '#facc15' : '#94a3b8',
              }}
            >
              {snap.humanHasBall ? 'PALLA' : 'DIFESA'}
            </span>
          </div>

          {/* Sprint Stamina Meter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', width: 44 }}>SCATTO</span>
            <div
              style={{
                flex: 1,
                height: 7,
                background: 'rgba(255,255,255,0.12)',
                borderRadius: 2,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${staminaPct}%`,
                  height: '100%',
                  background: staminaPct > 35 ? '#22c55e' : '#f59e0b',
                }}
              />
            </div>
          </div>

          {/* FIFA '98 Shot Power Meter (lights up when charging shot) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: snap.shotCharging ? '#facc15' : '#64748b',
                width: 44,
              }}
            >
              TIRO
            </span>
            <div
              style={{
                flex: 1,
                height: 9,
                background: 'rgba(255,255,255,0.10)',
                border: '1px solid rgba(255,255,255,0.18)',
                borderRadius: 2,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${powerPct}%`,
                  height: '100%',
                  background: powerColor,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. BOTTOM-CENTER CLASSIC FIFA '98 2D PITCH RADAR ==================== */}
      {!isFulltime && (
        <div
          className="fifa98-radar"
          data-testid="fifa98-radar"
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 18,
            transform: 'translateX(-50%)',
            padding: 5,
            background: 'rgba(8, 22, 16, 0.86)',
            border: '2px solid rgba(250, 204, 21, 0.62)',
            borderRadius: 4,
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.56)',
          }}
        >
          <svg viewBox="-104 -60 208 120" width="208" height="120" style={{ display: 'block' }}>
            {/* Striped emerald pitch background */}
            <rect x="-100" y="-56" width="200" height="112" fill="#166534" />
            <rect x="-100" y="-56" width="25" height="112" fill="#15803d" opacity="0.55" />
            <rect x="-50" y="-56" width="25" height="112" fill="#15803d" opacity="0.55" />
            <rect x="0" y="-56" width="25" height="112" fill="#15803d" opacity="0.55" />
            <rect x="50" y="-56" width="25" height="112" fill="#15803d" opacity="0.55" />

            {/* White FIFA pitch markings */}
            <g fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.4">
              <rect x="-98" y="-54" width="196" height="108" />
              <line x1="0" y1="-54" x2="0" y2="54" />
              <circle cx="0" cy="0" r="14" />
              <rect x="-98" y="-26" width="28" height="52" />
              <rect x="70" y="-26" width="28" height="52" />
              <rect x="-102" y="-10" width="4" height="20" stroke="#facc15" />
              <rect x="98" y="-10" width="4" height="20" stroke="#facc15" />
            </g>

            {/* 14 Live Footballers */}
            {snap.radarPlayers.map((p, idx) => {
              const px = p.xNorm * 96;
              const py = p.zNorm * 52;
              const fill = p.team === 'home' ? '#ef4444' : snap.awayPrimary;
              const stroke = p.controlled ? '#facc15' : p.team === 'home' ? '#38bdf8' : '#0f172a';
              return (
                <g key={idx}>
                  {p.controlled && (
                    <circle cx={px} cy={py} r="6.2" fill="none" stroke="#facc15" strokeWidth="1.6" />
                  )}
                  <circle
                    cx={px}
                    cy={py}
                    r={p.controlled ? 3.9 : 3.2}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth="1.3"
                  />
                </g>
              );
            })}

            {/* Live Football */}
            <circle
              cx={snap.radarBallX * 96}
              cy={snap.radarBallZ * 52}
              r="3.0"
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}

      {/* ==================== 6. BOTTOM-RIGHT COMPACT CONTROLS GUIDE ==================== */}
      {!isFulltime && (
        <div
          className="fifa98-controls-guide"
          style={{
            position: 'absolute',
            right: 20,
            bottom: 20,
            padding: '7px 12px',
            background: 'rgba(10, 18, 34, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            borderRadius: 4,
            color: '#cbd5e1',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.04em',
            lineHeight: 1.35,
            textAlign: 'right',
          }}
        >
          <div>
            <span style={{ color: '#facc15' }}>WASD / FRECCE</span> Muovi ·{' '}
            <span style={{ color: '#facc15' }}>SHIFT</span> Scatto
          </div>
          <div>
            <span style={{ color: '#38bdf8' }}>J / DX</span> Passa / Cambia ·{' '}
            <span style={{ color: '#ef4444' }}>K / SPAZIO / SX</span> Tira / Scivolata ·{' '}
            <span style={{ color: '#4ade80' }}>L / Q</span> Lancio
          </div>
        </div>
      )}

      {/* ==================== 7. FULL-TIME FIFA '98 BROADCAST SUMMARY CARD ==================== */}
      {isFulltime && (
        <div
          data-testid="fifa98-fulltime-modal"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(6, 11, 22, 0.72)',
            pointerEvents: 'auto',
          }}
        >
          <div
            style={{
              width: 'min(520px, 92vw)',
              background: 'linear-gradient(180deg, #101d38 0%, #091122 100%)',
              border: '2px solid #facc15',
              borderRadius: 6,
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.82)',
              overflow: 'hidden',
              color: '#f8fafc',
            }}
          >
            {/* Header Bar */}
            <div
              style={{
                padding: '12px 20px',
                background: 'linear-gradient(90deg, #e11d38 0%, #1d4ed8 100%)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ fontSize: 20, fontWeight: 900, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
                {snap.bannerTitle || 'FISCHIO FINALE'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.1em', color: '#fef08a', whiteSpace: 'nowrap' }}>
                STADIO MASSIMINO
              </span>
            </div>

            {/* Big Scoreboard */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
                gap: 14,
                padding: '20px 24px 14px',
                borderBottom: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: '0.05em' }}>
                  {snap.homeName.toUpperCase()}
                </div>
                <div style={{ fontSize: 13, color: '#38bdf8', fontWeight: 700 }}>ROSSAZZURRI</div>
              </div>
              <div
                style={{
                  padding: '6px 18px',
                  background: '#050912',
                  border: '2px solid rgba(250, 204, 21, 0.7)',
                  borderRadius: 4,
                  fontSize: 40,
                  fontWeight: 900,
                  color: '#facc15',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                }}
              >
                {snap.homeScore} - {snap.awayScore}
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: '0.05em' }}>
                  {snap.awayName.toUpperCase()}
                </div>
                <div style={{ fontSize: 13, color: '#cbd5e1', fontWeight: 700 }}>OSPITI</div>
              </div>
            </div>

            {/* Match Stats */}
            <div
              style={{
                padding: '14px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontVariantNumeric: 'tabular-nums',
                fontSize: 16,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 900, color: '#38bdf8' }}>{snap.homeShots}</span>
                <span style={{ color: '#94a3b8', letterSpacing: '0.08em' }}>TIRI TOTALI</span>
                <span style={{ fontWeight: 900 }}>{snap.awayShots}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 900, color: '#38bdf8' }}>{snap.homeShotsOnTarget}</span>
                <span style={{ color: '#94a3b8', letterSpacing: '0.08em' }}>TIRI IN PORTA</span>
                <span style={{ fontWeight: 900 }}>{snap.awayShotsOnTarget}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 900, color: '#38bdf8' }}>{snap.homePossessionPct}%</span>
                <span style={{ color: '#94a3b8', letterSpacing: '0.08em' }}>POSSESSO PALLA</span>
                <span style={{ fontWeight: 900 }}>{awayPoss}%</span>
              </div>

              {/* Scorers list if any */}
              {snap.goals.length > 0 && (
                <div
                  style={{
                    marginTop: 6,
                    paddingTop: 8,
                    borderTop: '1px solid rgba(255,255,255,0.1)',
                    fontSize: 14,
                    color: '#cbd5e1',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '4px 12px',
                    justifyContent: 'center',
                  }}
                >
                  {snap.goals.map((g, idx) => (
                    <span key={idx}>
                      <strong style={{ color: g.team === 'home' ? '#38bdf8' : '#facc15' }}>
                        {g.team === 'home' ? snap.homeCode : snap.awayCode}
                      </strong>{' '}
                      {g.scorerName} ({g.matchMinute}&apos;)
                    </span>
                  ))}
                </div>
              )}

              {/* Catania Cash Bonus */}
              <div
                style={{
                  marginTop: 6,
                  padding: '8px 12px',
                  background: 'rgba(34, 197, 94, 0.14)',
                  border: '1px solid rgba(74, 222, 128, 0.45)',
                  borderRadius: 4,
                  textAlign: 'center',
                  fontSize: 16,
                  fontWeight: 900,
                  color: '#4ade80',
                  letterSpacing: '0.06em',
                }}
              >
                PREMIO PARTITA: +€{snap.rewardCash.toLocaleString('it-IT')}
              </div>
            </div>

            {/* Action Buttons */}
            <div
              style={{
                display: 'flex',
                gap: 12,
                padding: '14px 24px 20px',
                justifyContent: 'center',
              }}
            >
              <button
                type="button"
                data-hud-interactive="true"
                data-testid="fifa98-rematch-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  footballHudActions.onRematch?.();
                }}
                style={{
                  flex: 1,
                  padding: '11px 18px',
                  background: '#e11d38',
                  border: '1px solid rgba(255,255,255,0.35)',
                  borderRadius: 4,
                  color: '#ffffff',
                  fontSize: 16,
                  fontWeight: 900,
                  letterSpacing: '0.06em',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                NUOVA PARTITA
              </button>
              <button
                type="button"
                data-hud-interactive="true"
                data-testid="fifa98-fulltime-exit-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  footballHudActions.onExit?.();
                }}
                style={{
                  padding: '11px 20px',
                  background: '#1e293b',
                  border: '1px solid rgba(148, 163, 184, 0.5)',
                  borderRadius: 4,
                  color: '#f8fafc',
                  fontSize: 17,
                  fontWeight: 800,
                  letterSpacing: '0.07em',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                ESCI [E]
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
