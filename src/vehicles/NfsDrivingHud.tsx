import React, { useSyncExternalStore } from 'react';
import { getDrivingHudSnapshot, subscribeDrivingHud } from './drivingHudStore';

/**
 * Isolated NFS-style Arcade Driving HUD.
 * Renders strictly when the player is driving a vehicle (returns null on foot).
 * Zero backdrop-filter/backdrop-blur for maximum WebGL frame pacing.
 */
export const NfsDrivingHud: React.FC = () => {
  const snap = useSyncExternalStore(subscribeDrivingHud, getDrivingHudSnapshot, getDrivingHudSnapshot);

  if (!snap.active || snap.paused || snap.gameOver) return null;

  const kmh = Math.max(0, Math.round(snap.speedKmh));
  const rpm = Math.max(0, Math.min(1, snap.rpmNorm));
  const nos = Math.max(0, Math.min(100, snap.nos));
  const healthPct = Math.max(0, Math.min(1, snap.healthPct));
  const gearLabel = snap.gear < 0 ? 'R' : snap.gear === 0 ? 'N' : String(snap.gear);
  const redline = rpm >= 0.84;

  const rpmFillColor = snap.nosActive
    ? '#38f4ff'
    : redline
      ? '#ff3b3b'
      : rpm > 0.62
        ? '#ffb020'
        : '#eef6ff';

  const healthColor =
    healthPct > 0.55 ? '#3be38c' : healthPct > 0.28 ? '#ffbe3b' : '#ff4545';

  const showDriftBanner = snap.drifting || snap.driftScore >= 40 || snap.bankedFlash > 0.05;
  const showNearMiss = snap.nearMissFlash > 0.05;

  // Speed/NOS sense-of-velocity edge glow (pure CSS radial gradient, zero backdrop-blur)
  const speedGlow = Math.max(0, Math.min(1, (kmh - 95) / 130));
  const edgeOpacity = snap.nosActive ? 0.32 : speedGlow * 0.16;

  return (
    <div
      className="nfs-hud-root"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 14,
        fontFamily: '"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Subtle NOS / high-speed radial edge accent */}
      {edgeOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: snap.nosActive
              ? 'radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(16, 214, 255, 0.36) 100%)'
              : 'radial-gradient(ellipse at center, rgba(0,0,0,0) 62%, rgba(255, 168, 56, 0.24) 100%)',
            opacity: edgeOpacity,
            transition: 'opacity 120ms linear',
          }}
        />
      )}

      {/* Top-center transient Drift Chain / Slingshot / Near-Miss Banner */}
      {(showDriftBanner || showNearMiss || snap.exitBoostActive) && (
        <div
          className="nfs-drift-banner"
          style={{
            position: 'absolute',
            top: 74,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {showDriftBanner && (
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 10,
                padding: '6px 14px',
                borderRadius: 9,
                background: 'rgba(12, 16, 24, 0.88)',
                border: `1px solid ${snap.bankedFlash > 0.05 ? 'rgba(94, 242, 160, 0.72)' : 'rgba(255, 148, 48, 0.72)'}`,
                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.48)',
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 900,
                  letterSpacing: '0.14em',
                  color: snap.bankedFlash > 0.05 ? '#6df5aa' : '#ff9f43',
                }}
              >
                {snap.bankedFlash > 0.05 && !snap.drifting ? 'DRIFT INCASSATO' : 'DRIFT'}
              </span>
              <span
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#fff6e6',
                }}
              >
                +{Math.round(snap.bankedFlash > 0.05 && !snap.drifting ? snap.lastBankedScore : snap.driftScore).toLocaleString('it-IT')}
              </span>
              {snap.driftCombo > 1 && snap.drifting && (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '1px 6px',
                    borderRadius: 5,
                    background: 'rgba(255, 140, 36, 0.25)',
                    border: '1px solid rgba(255, 164, 72, 0.65)',
                    color: '#ffd166',
                  }}
                >
                  x{snap.driftCombo}
                </span>
              )}
              {snap.drifting && snap.driftAngleDeg >= 10 && (
                <span style={{ fontSize: 11, fontWeight: 700, color: 'rgba(235, 242, 250, 0.74)' }}>
                  {Math.round(snap.driftAngleDeg)}°
                </span>
              )}
            </div>
          )}

          {(showNearMiss || snap.exitBoostActive) && (
            <div style={{ display: 'flex', gap: 8 }}>
              {snap.exitBoostActive && (
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 6,
                    background: 'rgba(10, 26, 38, 0.9)',
                    border: '1px solid rgba(64, 224, 255, 0.72)',
                    color: '#7af4ff',
                    fontSize: 11,
                    fontWeight: 900,
                    letterSpacing: '0.12em',
                  }}
                >
                  DRIFT BOOST
                </span>
              )}
              {showNearMiss && (
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 6,
                    background: 'rgba(10, 28, 36, 0.9)',
                    border: '1px solid rgba(72, 240, 180, 0.72)',
                    color: '#7ef7c8',
                    fontSize: 11,
                    fontWeight: 900,
                    letterSpacing: '0.12em',
                  }}
                >
                  SORPASSO RADENTE · +NOS
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Essential Driving Telemetry (omitted in 1st-person cockpit view since integrated on dashboard) */}
      {snap.cameraMode !== 'first' && (
        <div
          className={`nfs-cluster ${snap.nosActive ? 'is-nos' : ''}`}
          data-testid="nfs-driving-cluster"
        >
          <div className="nfs-speed-row">
            <div className="nfs-speed-val-wrap">
              <span className="nfs-speed-val">{kmh}</span>
              <span className="nfs-speed-unit">km/h</span>
            </div>
            <span
              className={`nfs-gear-badge ${redline ? 'is-redline' : snap.nosActive ? 'is-nos' : ''}`}
            >
              {gearLabel}
            </span>
          </div>

          {/* Slim RPM Accent Strip */}
          <div className="nfs-rpm-track" aria-hidden="true">
            <div
              className="nfs-rpm-fill"
              style={{
                width: `${Math.round(Math.max(4, rpm * 100))}%`,
                background: rpmFillColor,
              }}
            />
          </div>

          {/* Compact NOS Bar */}
          <div className="nfs-bar-row">
            <span className={`nfs-bar-lbl ${snap.nosActive ? 'is-nos' : snap.nosLockout ? 'is-locked' : 'is-ready'}`}>
              NOS
            </span>
            <div className="nfs-bar-track nfs-nos-track">
              <div
                className="nfs-bar-fill"
                style={{
                  width: `${nos}%`,
                  background: snap.nosActive
                    ? 'linear-gradient(90deg, #00c6ff 0%, #7efbff 100%)'
                    : snap.nosLockout
                      ? '#4b5b70'
                      : 'linear-gradient(90deg, #0284c7 0%, #22d3ee 100%)',
                }}
              />
            </div>
            <span className="nfs-bar-pct">{Math.round(nos)}%</span>
          </div>

          {/* Compact Vehicle Integrity Bar */}
          <div className="nfs-bar-row">
            <span className="nfs-bar-lbl">SCAFO</span>
            <div className="nfs-bar-track">
              <div
                className="nfs-bar-fill"
                style={{
                  width: `${Math.round(healthPct * 100)}%`,
                  background: healthColor,
                }}
              />
            </div>
            <span className="nfs-bar-pct">{Math.round(healthPct * 100)}%</span>
          </div>
        </div>
      )}
    </div>
  );
};
