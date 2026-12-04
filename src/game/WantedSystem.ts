import { CONFIG } from '../config';

/** Wanted stars 0..6 — criminal acts raise it, calm decays it. */
export class WantedSystem {
  level = 0;
  private sinceCriminal = Number.POSITIVE_INFINITY; // large so no decay at start
  private decayTimer = 0;
  private pedHitTimer = 0; // cooldown for pedestrian-hit crimes

  /** criminal event — adds `pts` stars and refreshes the decay clock */
  crime(pts = 1) {
    const before = this.level;
    this.level = Math.min(CONFIG.wanted.stars, this.level + pts);
    this.sinceCriminal = 0;
    this.decayTimer = 0;
    return this.level > before;
  }

  /** cooldown-guarded crime for pedestrian car hits */
  crimePedHit() {
    if (this.pedHitTimer > 0) return false;
    this.pedHitTimer = CONFIG.wanted.pedHitCooldown;
    return this.crime(1);
  }

  get targetPoliceCount(): number {
    if (this.level <= 0) return 0;
    if (this.level === 1) return 1;      // 1★: 1 Polizia
    if (this.level === 2) return 2;      // 2★: 1 Polizia + 1 Carabinieri
    if (this.level <= 4) return 3;       // 3–4★: 2 Polizia + 1 Carabinieri (o 1+2)
    return CONFIG.police.maxCars;        // 5–6★: 2 Polizia + 2 Carabinieri
  }

  update(dt: number) {
    // refresh per-tick timers
    this.pedHitTimer = Math.max(0, this.pedHitTimer - dt);
    this.sinceCriminal += dt;

    if (this.level <= 0) return;
    if (this.sinceCriminal < CONFIG.wanted.decayDelay) return;
    this.decayTimer += dt;
    if (this.decayTimer >= CONFIG.wanted.decayEvery) {
      this.decayTimer = 0;
      this.level = Math.max(0, this.level - 1);
      if (this.level === 0) this.sinceCriminal = CONFIG.wanted.decayDelay; // keep at 0
    }
  }

  reset() {
    this.level = 0;
    this.sinceCriminal = Number.POSITIVE_INFINITY;
    this.decayTimer = 0;
  }
}
