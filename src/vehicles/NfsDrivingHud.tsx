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

  // SVG Tachometer Arc geometry (210 deg sweep from 165° to 375°)
  const cx = 92;
  const cy = 78;
  const r = 62;
  const startDeg = 158;
  const sweepDeg = 224;
  const polar = (deg: number, rad = r) => {
    const radA = (deg * Math.PI) / 180;
    return { x: cx + Math.cos(radA) * rad, y: cy + Math.sin(radA) * rad };
  };
  const arcPath = (fromDeg: number, toDeg: number, rad = r) => {
    const p0 = polar(fromDeg, rad);
    const p1 = polar(toDeg, rad);
    const large = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${rad} ${rad} 0 ${large} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  };

  const rpmEndDeg = startDeg + sweepDeg * Math.max(0.02, rpm);
  const redlineStartDeg = startDeg + sweepDeg * 0.8;

  const rpmStroke = snap.nosActive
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
  const camBadge = snap.cameraMode === 'first' ? 'ABITACOLO' : snap.cameraMode === 'third' ? 'INSEGUIMENTO' : 'ALTO';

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
                padding: '7px 16px',
                borderRadius: 10,
                background: 'rgba(12, 16, 24, 0.88)',
                border: `1px solid ${snap.bankedFlash > 0.05 ? 'rgba(94, 242, 160, 0.72)' : 'rgba(255, 148, 48, 0.72)'}`,
                boxShadow: '0 8px 22px rgba(0, 0, 0, 0.48)',
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: '0.14em',
                  color: snap.bankedFlash > 0.05 ? '#6df5aa' : '#ff9f43',
                }}
              >
                {snap.bankedFlash > 0.05 && !snap.drifting ? 'DRIFT INCASSATO' : 'DRIFT'}
              </span>
              <span
                style={{
                  fontSize: 22,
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
                    fontSize: 13,
                    fontWeight: 900,
                    padding: '1px 7px',
                    borderRadius: 6,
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

      {/* Bottom-right NFS Racing Cluster (aligned cleanly to the left of the circular minimap; auto-centered on touch) */}
      <div
        className="nfs-cluster"
        style={{
          position: 'absolute',
          right: 256,
          bottom: 20,
          width: 214,
          padding: '10px 14px 11px',
          borderRadius: 14,
          background: 'rgba(10, 14, 22, 0.88)',
          border: `1px solid ${snap.nosActive ? 'rgba(56, 244, 255, 0.65)' : 'rgba(255, 255, 255, 0.16)'}`,
          borderTopColor: snap.nosActive ? 'rgba(130, 248, 255, 0.82)' : 'rgba(255, 255, 255, 0.28)',
          boxShadow: snap.nosActive
            ? '0 10px 28px rgba(0, 0, 0, 0.54), 0 0 18px rgba(30, 220, 255, 0.26)'
            : '0 10px 28px rgba(0, 0, 0, 0.52)',
          color: '#f4f7fb',
        }}
      >
        {/* Header strip: vehicle class + camera mode */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 2,
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: '0.12em',
              color: 'rgba(218, 230, 245, 0.72)',
              textTransform: 'uppercase',
            }}
          >
            {snap.vehicleLabel}
          </span>
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 800,
              letterSpacing: '0.09em',
              color: snap.cameraMode === 'first' ? '#7de8ff' : '#ffd166',
            }}
          >
            <span className="nfs-kb-only">[V] </span>{camBadge}
          </span>
        </div>

        {/* SVG Tachometer Dial + Digital Speed + Live Gear Badge */}
        <div style={{ position: 'relative', width: 184, height: 112, margin: '0 auto' }}>
          <svg width="184" height="112" viewBox="0 0 184 112" style={{ display: 'block', overflow: 'visible' }}>
            {/* Background RPM track */}
            <path
              d={arcPath(startDeg, startDeg + sweepDeg)}
              fill="none"
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Redline zone marker */}
            <path
              d={arcPath(redlineStartDeg, startDeg + sweepDeg)}
              fill="none"
              stroke="rgba(255, 58, 66, 0.34)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Live RPM fill arc */}
            <path
              d={arcPath(startDeg, rpmEndDeg)}
              fill="none"
              stroke={rpmStroke}
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* 9 crisp tick marks around arc */}
            {Array.from({ length: 9 }).map((_, idx) => {
              const deg = startDeg + (sweepDeg * idx) / 8;
              const p0 = polar(deg, r - 9);
              const p1 = polar(deg, r - 3);
              const isRed = idx >= 7;
              return (
                <line
                  key={idx}
                  x1={p0.x}
                  y1={p0.y}
                  x2={p1.x}
                  y2={p1.y}
                  stroke={isRed ? '#ff5555' : 'rgba(220, 232, 248, 0.65)'}
                  strokeWidth={idx % 2 === 0 ? 2 : 1.2}
                />
              );
            })}
          </svg>

          {/* Center Digital KM/H + Gear */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 34,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              lineHeight: 1,
            }}
          >
            <div
              style={{
                fontSize: 33,
                fontWeight: 900,
                letterSpacing: '-0.02em',
                fontVariantNumeric: 'tabular-nums',
                color: snap.nosActive ? '#7ef7ff' : '#ffffff',
                textShadow: snap.nosActive ? '0 0 12px rgba(56, 240, 255, 0.55)' : '0 2px 6px rgba(0,0,0,0.65)',
              }}
            >
              {kmh}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                marginTop: 4,
              }}
            >
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  letterSpacing: '0.16em',
                  color: 'rgba(205, 220, 238, 0.72)',
                }}
              >
                KM/H
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 22,
                  height: 20,
                  padding: '0 5px',
                  borderRadius: 5,
                  background: redline
                    ? 'rgba(255, 56, 56, 0.28)'
                    : snap.nosActive
                      ? 'rgba(34, 211, 238, 0.26)'
                      : 'rgba(255, 209, 102, 0.2)',
                  border: `1px solid ${redline ? '#ff5252' : snap.nosActive ? '#38f4ff' : '#ffd166'}`,
                  color: redline ? '#ff8080' : snap.nosActive ? '#80f9ff' : '#ffd87a',
                  fontSize: 12,
                  fontWeight: 900,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {gearLabel}
              </span>
            </div>
          </div>
        </div>

        {/* NOS / Nitrous Charge Bar */}
        <div style={{ marginTop: 4 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 4,
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 900,
                letterSpacing: '0.14em',
                color: snap.nosActive ? '#6af6ff' : snap.nosLockout ? '#7a8a9e' : '#38d4ff',
              }}
            >
              {snap.nosActive ? 'NITRO ATTIVO' : <>NITRO<span className="nfs-kb-only"> [SHIFT]</span></>}
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                color: 'rgba(218, 234, 248, 0.85)',
              }}
            >
              {Math.round(nos)}%
            </span>
          </div>
          <div
            style={{
              height: 7,
              borderRadius: 4,
              background: 'rgba(255, 255, 255, 0.1)',
              overflow: 'hidden',
              border: '1px solid rgba(110, 210, 255, 0.26)',
            }}
          >
            <div
              style={{
                width: `${nos}%`,
                height: '100%',
                borderRadius: 3,
                background: snap.nosActive
                  ? 'linear-gradient(90deg, #00c6ff 0%, #7efbff 100%)'
                  : snap.nosLockout
                    ? '#4b5b70'
                    : 'linear-gradient(90deg, #0284c7 0%, #22d3ee 100%)',
                transition: 'width 55ms linear',
              }}
            />
          </div>
        </div>

        {/* Vehicle Integrity Strip + Quick Controls */}
        <div
          style={{
            marginTop: 7,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: '0.1em',
              color: 'rgba(210, 222, 236, 0.65)',
            }}
          >
            SCAFO
          </span>
          <div
            style={{
              flex: 1,
              height: 4,
              borderRadius: 3,
              background: 'rgba(255, 255, 255, 0.12)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.round(healthPct * 100)}%`,
                height: '100%',
                background: healthColor,
                transition: 'width 90ms linear',
              }}
            />
          </div>
          <span
            className="nfs-kb-only"
            style={{
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: snap.lookingBehind ? '#7ef7ff' : 'rgba(205, 218, 232, 0.62)',
            }}
          >
            [B] RETRO
          </span>
        </div>
      </div>
    </div>
  );
};
