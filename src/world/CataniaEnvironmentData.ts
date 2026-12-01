/**
 * Real-time Catania (37.5079° N, 15.0830° E · Europe/Rome) astronomy,
 * lunar phase, live weather (Open-Meteo Forecast) and Ionian Sea swell
 * (Open-Meteo Marine) synchronization engine.
 *
 * Pure TypeScript (zero DOM/Three.js required) so calculations can be
 * verified directly with unit tests and shared across world, HUD & menus.
 */

export const CATANIA_COORDS = {
  lat: 37.5079,
  lon: 15.0830,
  /** Offshore Ionian Sea point just east of Piazza Europa / Porto di Catania */
  seaLat: 37.5050,
  seaLon: 15.1150,
  timeZone: 'Europe/Rome',
} as const;

export type WeatherKind =
  | 'clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm';

export type SeaStateKind =
  | 'calm'
  | 'slight'
  | 'moderate'
  | 'rough'
  | 'very_rough';

export type EnvTimePreset = 'live' | 'dawn' | 'morning' | 'afternoon' | 'day' | 'sunset' | 'night';
export type EnvWeatherPreset = 'live' | WeatherKind;
export type EnvSeaPreset = 'live' | SeaStateKind;

export interface EnvironmentOverride {
  liveSync: boolean;
  timePreset: EnvTimePreset;
  weatherPreset: EnvWeatherPreset;
  seaPreset: EnvSeaPreset;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface MoonPhaseInfo {
  /** 0 = New Moon, 0.25 = First Quarter, 0.5 = Full Moon, 0.75 = Last Quarter */
  phase: number;
  /** Fraction of lunar disc illuminated (0..1) */
  illumination: number;
  /** Days since New Moon (0..29.53) */
  ageDays: number;
  /** True while waxing (0..0.5), false while waning (0.5..1) */
  waxing: boolean;
  /** Italian astronomical phase label */
  nameIt: string;
}

export interface CataniaLocalTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  localHourDecimal: number;
  timeStr: string;
  dateStr: string;
}

export interface CataniaAstronomy {
  local: CataniaLocalTime;
  /** Solar elevation above horizon in radians (-PI/2 .. +PI/2) */
  sunAltitudeRad: number;
  /** Solar azimuth clockwise from North in radians (0 = N, PI/2 = E, PI = S, 3PI/2 = W) */
  sunAzimuthRad: number;
  /** Sun unit direction in Catania 3D world space (-Z = North/Etna, +X = East/Ionio, +Z = South/Porto) */
  sunDir: Vec3Like;
  /** Lunar elevation above horizon in radians */
  moonAltitudeRad: number;
  /** Lunar azimuth clockwise from North in radians */
  moonAzimuthRad: number;
  /** Moon unit direction in Catania 3D world space */
  moonDir: Vec3Like;
  moon: MoonPhaseInfo;
  /** Smooth 0..1 daylight factor (1 = full day, 0 = night) */
  dayFactor: number;
  /** Smooth 0..1 golden/twilight factor peaking around sunrise & sunset */
  twilightFactor: number;
  /** Smooth 0..1 night factor (1 = full night, 0 = day) */
  nightFactor: number;
  /** Italian time-of-day label (Alba, Mattina, Giorno, Tramonto, Crepuscolo, Notte) */
  phaseLabelIt: string;
}

export interface CataniaLiveWeather {
  fetchedAt: number;
  source: 'live' | 'fallback';
  weatherCode: number;
  weatherKind: WeatherKind;
  weatherLabelIt: string;
  temperatureC: number;
  humidityPct: number;
  /** 0..1 cloud coverage */
  cloudCover: number;
  precipitationMm: number;
  windSpeedKmh: number;
  /** Meteorological wind direction in degrees (0 = from North, 90 = from East/Ionio) */
  windDirectionDeg: number;
  /** Significant wave height off Catania coast in meters */
  waveHeightM: number;
  /** Dominant wave period in seconds */
  wavePeriodS: number;
  /** Wave propagation direction in degrees (meteorological origin) */
  waveDirectionDeg: number;
  seaState: SeaStateKind;
  seaLabelIt: string;
}

export interface EffectiveCataniaEnvironment {
  astronomy: CataniaAstronomy;
  weather: CataniaLiveWeather;
  isLive: boolean;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const SYNODIC_MONTH_DAYS = 29.530588853;
/** Known astronomical New Moon epoch: 2000-01-06 18:14 UTC (JDE 2451550.25972) */
const NEW_MOON_EPOCH_JD = 2451550.25972;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Convert JS Date (UTC milliseconds) to Julian Day */
export function dateToJulianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * Convert horizontal celestial coordinates (altitude, azimuth clockwise from North)
 * into Catania 3D world unit vector:
 *   North (Etna)     = -Z  (az = 0)
 *   East  (Mar Ionio)= +X  (az = PI/2)
 *   South (Porto)    = +Z  (az = PI)
 *   West             = -X  (az = 3PI/2)
 */
export function altAzToWorldDir(altitudeRad: number, azimuthRad: number): Vec3Like {
  const cosAlt = Math.cos(altitudeRad);
  return {
    x: cosAlt * Math.sin(azimuthRad),
    y: Math.sin(altitudeRad),
    z: -cosAlt * Math.cos(azimuthRad),
  };
}

const CATANIA_TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: CATANIA_COORDS.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Extract exact Catania local date/time (Europe/Rome, automatic CET/CEST handling) */
export function getCataniaLocalTime(date: Date = new Date()): CataniaLocalTime {
  const parts = CATANIA_TIME_FMT.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') % 24;
  const minute = get('minute');
  const second = get('second');
  const localHourDecimal = hour + minute / 60 + second / 3600;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    localHourDecimal,
    timeStr: `${pad(hour)}:${pad(minute)}`,
    dateStr: `${pad(day)}/${pad(month)}/${year}`,
  };
}

/** Exact astronomical lunar phase & illumination for any UTC Date */
export function computeMoonPhase(date: Date = new Date()): MoonPhaseInfo {
  const jd = dateToJulianDay(date);
  const cycles = (jd - NEW_MOON_EPOCH_JD) / SYNODIC_MONTH_DAYS;
  const phase = ((cycles % 1) + 1) % 1;
  const ageDays = phase * SYNODIC_MONTH_DAYS;
  const illumination = 0.5 * (1 - Math.cos(phase * Math.PI * 2));
  const waxing = phase < 0.5;

  let nameIt: string;
  if (phase < 0.035 || phase >= 0.965) nameIt = 'Luna Nuova';
  else if (phase < 0.215) nameIt = 'Luna Crescente';
  else if (phase < 0.285) nameIt = 'Primo Quarto';
  else if (phase < 0.465) nameIt = 'Gibbosa Crescente';
  else if (phase < 0.535) nameIt = 'Luna Piena';
  else if (phase < 0.715) nameIt = 'Gibbosa Calante';
  else if (phase < 0.785) nameIt = 'Ultimo Quarto';
  else nameIt = 'Luna Calante';

  return { phase, illumination, ageDays, waxing, nameIt };
}

/**
 * Compute real astronomical Sun & Moon horizontal positions for Catania (37.5079° N, 15.0830° E).
 * Uses low-precision Meeus / USNO solar & lunar ephemerides (accurate to < 0.5° for Sun, < 2° for Moon).
 */
export function computeCataniaAstronomy(
  date: Date = new Date(),
  overrideHourDecimal: number | null = null,
): CataniaAstronomy {
  let effectiveDate = date;
  if (overrideHourDecimal !== null && Number.isFinite(overrideHourDecimal)) {
    const baseLocal = getCataniaLocalTime(date);
    const deltaHours = overrideHourDecimal - baseLocal.localHourDecimal;
    effectiveDate = new Date(date.getTime() + deltaHours * 3600000);
  }

  const local = getCataniaLocalTime(effectiveDate);
  const jd = dateToJulianDay(effectiveDate);
  const d = jd - 2451545.0; // days since J2000.0
  const lat = CATANIA_COORDS.lat * DEG2RAD;
  const lon = CATANIA_COORDS.lon * DEG2RAD;

  // Greenwich Mean Sidereal Time (radians) -> Local Sidereal Time
  const gmstDeg = (280.46061837 + 360.98564736629 * d) % 360;
  const lst = ((gmstDeg + CATANIA_COORDS.lon + 360) % 360) * DEG2RAD;

  // Obliquity of the ecliptic
  const eps = (23.4393 - 0.0000004 * d) * DEG2RAD;

  // ---- 1. Solar Ephemeris ----
  const gSun = ((357.529 + 0.98560028 * d) % 360) * DEG2RAD;
  const qSun = ((280.459 + 0.98564736 * d) % 360) * DEG2RAD;
  const lambdaSun = qSun + (1.915 * Math.sin(gSun) + 0.02 * Math.sin(2 * gSun)) * DEG2RAD;

  const sinLambdaS = Math.sin(lambdaSun);
  const cosLambdaS = Math.cos(lambdaSun);
  const raSun = Math.atan2(Math.cos(eps) * sinLambdaS, cosLambdaS);
  const decSun = Math.asin(clamp(Math.sin(eps) * sinLambdaS, -1, 1));

  const haSun = lst - raSun;
  const sinAltS = Math.sin(lat) * Math.sin(decSun) + Math.cos(lat) * Math.cos(decSun) * Math.cos(haSun);
  const sunAltitudeRad = Math.asin(clamp(sinAltS, -1, 1));
  const sunAzimuthRad = (
    Math.atan2(
      -Math.sin(haSun),
      Math.tan(decSun) * Math.cos(lat) - Math.sin(lat) * Math.cos(haSun),
    ) +
    Math.PI * 2
  ) % (Math.PI * 2);

  // ---- 2. Lunar Ephemeris (Meeus low-precision geocentric) ----
  const lMoon = (218.316 + 13.176396 * d) * DEG2RAD;
  const mMoon = (134.963 + 13.064993 * d) * DEG2RAD;
  const fMoon = (93.272 + 13.229350 * d) * DEG2RAD;

  const lambdaMoon = lMoon + 6.289 * DEG2RAD * Math.sin(mMoon);
  const betaMoon = 5.128 * DEG2RAD * Math.sin(fMoon);

  const sinLM = Math.sin(lambdaMoon);
  const cosLM = Math.cos(lambdaMoon);
  const sinBM = Math.sin(betaMoon);
  const cosBM = Math.cos(betaMoon);

  const raMoon = Math.atan2(sinLM * Math.cos(eps) - Math.tan(betaMoon) * Math.sin(eps), cosLM);
  const decMoon = Math.asin(clamp(sinBM * Math.cos(eps) + cosBM * Math.sin(eps) * sinLM, -1, 1));

  const haMoon = lst - raMoon;
  const sinAltM = Math.sin(lat) * Math.sin(decMoon) + Math.cos(lat) * Math.cos(decMoon) * Math.cos(haMoon);
  const moonAltitudeRad = Math.asin(clamp(sinAltM, -1, 1));
  const moonAzimuthRad = (
    Math.atan2(
      -Math.sin(haMoon),
      Math.tan(decMoon) * Math.cos(lat) - Math.sin(lat) * Math.cos(haMoon),
    ) +
    Math.PI * 2
  ) % (Math.PI * 2);

  // Keep today's real lunar phase even when previewing another hour of the day
  const moon = computeMoonPhase(date);

  // Smooth lighting regime blend factors
  const altDeg = sunAltitudeRad * RAD2DEG;
  const dayFactor = smoothstep(-4, 14, altDeg);
  const nightFactor = 1 - smoothstep(-10, 4, altDeg);
  const twilightFactor = Math.exp(-Math.pow((altDeg - 1.0) / 8.5, 2));

  let phaseLabelIt: string;
  if (altDeg < -12) phaseLabelIt = 'Notte';
  else if (altDeg < -2) phaseLabelIt = local.localHourDecimal < 12 ? 'Alba' : 'Crepuscolo';
  else if (altDeg < 11) phaseLabelIt = local.localHourDecimal < 12 ? 'Alba' : 'Tramonto';
  else if (local.localHourDecimal < 12) phaseLabelIt = 'Mattina';
  else if (local.localHourDecimal < 17.5) phaseLabelIt = 'Pomeriggio';
  else phaseLabelIt = 'Sera';

  return {
    local,
    sunAltitudeRad,
    sunAzimuthRad,
    sunDir: altAzToWorldDir(sunAltitudeRad, sunAzimuthRad),
    moonAltitudeRad,
    moonAzimuthRad,
    moonDir: altAzToWorldDir(moonAltitudeRad, moonAzimuthRad),
    moon,
    dayFactor,
    twilightFactor,
    nightFactor,
    phaseLabelIt,
  };
}

/** Map Open-Meteo WMO weather interpretation code into game weather kind + Italian label */
export function classifyWmoWeather(code: number, cloudCoverPct = 0): { kind: WeatherKind; labelIt: string } {
  if (code === 0) return { kind: 'clear', labelIt: 'Sereno' };
  if (code === 1) return { kind: 'clear', labelIt: 'Poco nuvoloso' };
  if (code === 2) return { kind: 'partly_cloudy', labelIt: 'Parzialmente nuvoloso' };
  if (code === 3) return { kind: 'overcast', labelIt: 'Nuvoloso' };
  if (code === 45 || code === 48) return { kind: 'fog', labelIt: 'Foschia' };
  if (code >= 51 && code <= 57) return { kind: 'drizzle', labelIt: 'Pioggerella' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { kind: 'rain', labelIt: code >= 63 || code >= 81 ? 'Pioggia intensa' : 'Pioggia' };
  }
  if (code >= 71 && code <= 77) return { kind: 'rain', labelIt: 'Pioggia fredda' };
  if (code >= 95 && code <= 99) return { kind: 'storm', labelIt: 'Temporale' };
  if (cloudCoverPct >= 75) return { kind: 'overcast', labelIt: 'Coperto' };
  if (cloudCoverPct >= 35) return { kind: 'partly_cloudy', labelIt: 'Variabile' };
  return { kind: 'clear', labelIt: 'Sereno' };
}

/** Map Ionian Sea significant wave height (meters) to Douglas sea scale in Italian */
export function classifySeaState(waveHeightM: number): { kind: SeaStateKind; labelIt: string } {
  if (waveHeightM < 0.25) return { kind: 'calm', labelIt: 'Calmo' };
  if (waveHeightM < 0.85) return { kind: 'slight', labelIt: 'Poco mosso' };
  if (waveHeightM < 1.75) return { kind: 'moderate', labelIt: 'Mosso' };
  if (waveHeightM < 2.85) return { kind: 'rough', labelIt: 'Molto mosso' };
  return { kind: 'very_rough', labelIt: 'Agitato' };
}

/** Sensible Catania seasonal Mediterranean fallback while network loads or if offline */
export function buildFallbackCataniaWeather(date: Date = new Date()): CataniaLiveWeather {
  const local = getCataniaLocalTime(date);
  const month = local.month;
  // Catania average temperature by month
  const avgTemps = [12, 12, 14, 17, 21, 26, 29, 30, 26, 22, 17, 13];
  const baseTemp = avgTemps[(month - 1 + 12) % 12];
  const diurnal = Math.sin(((local.localHourDecimal - 9) / 24) * Math.PI * 2) * 3.5;
  const temperatureC = Math.round((baseTemp + diurnal) * 10) / 10;
  const waveHeightM = 1.15;
  const sea = classifySeaState(waveHeightM);
  return {
    fetchedAt: date.getTime(),
    source: 'fallback',
    weatherCode: 1,
    weatherKind: 'partly_cloudy',
    weatherLabelIt: 'Poco nuvoloso',
    temperatureC,
    humidityPct: 64,
    cloudCover: 0.28,
    precipitationMm: 0,
    windSpeedKmh: 16,
    windDirectionDeg: 110, // Grecale / Scirocco off Mar Ionio
    waveHeightM,
    wavePeriodS: 6.2,
    waveDirectionDeg: 115,
    seaState: sea.kind,
    seaLabelIt: sea.labelIt,
  };
}

/**
 * Fetch real-time Catania meteorological + Ionian Sea marine conditions from Open-Meteo
 * (free, zero API key, CORS-enabled). Never throws — returns graceful fallback on failure.
 */
export async function fetchCataniaLiveWeather(timeoutMs = 7500): Promise<CataniaLiveWeather> {
  const fallback = buildFallbackCataniaWeather(new Date());
  if (typeof fetch !== 'function') return fallback;

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${CATANIA_COORDS.lat}&longitude=${CATANIA_COORDS.lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m` +
    `&timezone=Europe%2FRome`;

  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine` +
    `?latitude=${CATANIA_COORDS.seaLat}&longitude=${CATANIA_COORDS.seaLon}` +
    `&current=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height` +
    `&timezone=Europe%2FRome`;

  const fetchJson = async (url: string): Promise<any | null> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, { signal: controller?.signal, cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const [wJson, mJson] = await Promise.all([fetchJson(weatherUrl), fetchJson(marineUrl)]);
  if (!wJson?.current && !mJson?.current) {
    return fallback;
  }

  const wc = wJson?.current ?? {};
  const mc = mJson?.current ?? {};

  const weatherCode = Number.isFinite(Number(wc.weather_code)) ? Number(wc.weather_code) : fallback.weatherCode;
  const cloudCoverPct = Number.isFinite(Number(wc.cloud_cover)) ? clamp(Number(wc.cloud_cover), 0, 100) : fallback.cloudCover * 100;
  const classified = classifyWmoWeather(weatherCode, cloudCoverPct);

  const windSpeedKmh = Number.isFinite(Number(wc.wind_speed_10m)) ? Math.max(0, Number(wc.wind_speed_10m)) : fallback.windSpeedKmh;
  const windDirectionDeg = Number.isFinite(Number(wc.wind_direction_10m)) ? Number(wc.wind_direction_10m) : fallback.windDirectionDeg;

  // Prefer marine API significant wave height; derive wind-driven Douglas estimate if marine call failed
  const rawWaveH = Number(mc.wave_height);
  const waveHeightM = Number.isFinite(rawWaveH) && rawWaveH >= 0
    ? clamp(rawWaveH, 0.05, 6.5)
    : clamp(0.2 + Math.pow(windSpeedKmh / 24, 1.55) * 1.15, 0.12, 4.8);

  const rawWaveP = Number(mc.wave_period);
  const wavePeriodS = Number.isFinite(rawWaveP) && rawWaveP > 1
    ? clamp(rawWaveP, 2.5, 16)
    : clamp(3.8 + waveHeightM * 1.9, 3.5, 12);

  const rawWaveDir = Number(mc.wave_direction);
  const waveDirectionDeg = Number.isFinite(rawWaveDir) ? rawWaveDir : windDirectionDeg;

  const sea = classifySeaState(waveHeightM);

  return {
    fetchedAt: Date.now(),
    source: 'live',
    weatherCode,
    weatherKind: classified.kind,
    weatherLabelIt: classified.labelIt,
    temperatureC: Number.isFinite(Number(wc.temperature_2m)) ? Number(wc.temperature_2m) : fallback.temperatureC,
    humidityPct: Number.isFinite(Number(wc.relative_humidity_2m)) ? Number(wc.relative_humidity_2m) : fallback.humidityPct,
    cloudCover: cloudCoverPct / 100,
    precipitationMm: Number.isFinite(Number(wc.precipitation)) ? Math.max(0, Number(wc.precipitation)) : 0,
    windSpeedKmh,
    windDirectionDeg,
    waveHeightM,
    wavePeriodS,
    waveDirectionDeg,
    seaState: sea.kind,
    seaLabelIt: sea.labelIt,
  };
}

const TIME_PRESET_HOURS: Record<Exclude<EnvTimePreset, 'live'>, number> = {
  dawn: 6.35,
  morning: 9.5,
  day: 13.0,
  afternoon: 15.5,
  sunset: 18.25,
  night: 23.0,
};

const WEATHER_PRESET_PARAMS: Record<
  WeatherKind,
  { code: number; labelIt: string; cloudCover: number; precip: number; windKmh: number }
> = {
  clear:         { code: 0,  labelIt: 'Sereno',                cloudCover: 0.08, precip: 0,    windKmh: 10 },
  partly_cloudy: { code: 2,  labelIt: 'Parzialmente nuvoloso', cloudCover: 0.42, precip: 0,    windKmh: 16 },
  overcast:      { code: 3,  labelIt: 'Coperto',               cloudCover: 0.88, precip: 0,    windKmh: 22 },
  fog:           { code: 45, labelIt: 'Foschia',               cloudCover: 0.72, precip: 0,    windKmh: 8 },
  drizzle:       { code: 53, labelIt: 'Pioggerella',           cloudCover: 0.84, precip: 1.2,  windKmh: 20 },
  rain:          { code: 63, labelIt: 'Pioggia',               cloudCover: 0.94, precip: 6.5,  windKmh: 30 },
  storm:         { code: 95, labelIt: 'Temporale',             cloudCover: 0.99, precip: 16.0, windKmh: 48 },
};

const SEA_PRESET_PARAMS: Record<SeaStateKind, { waveHeightM: number; wavePeriodS: number; labelIt: string }> = {
  calm:       { waveHeightM: 0.14, wavePeriodS: 4.5, labelIt: 'Calmo' },
  slight:     { waveHeightM: 0.60, wavePeriodS: 5.5, labelIt: 'Poco mosso' },
  moderate:   { waveHeightM: 1.45, wavePeriodS: 6.8, labelIt: 'Mosso' },
  rough:      { waveHeightM: 2.45, wavePeriodS: 8.2, labelIt: 'Molto mosso' },
  very_rough: { waveHeightM: 3.65, wavePeriodS: 9.8, labelIt: 'Agitato' },
};

/** Combine real Catania live telemetry with any optional manual preview overrides from Pause Menu */
export function resolveEffectiveEnvironment(
  date: Date,
  live: CataniaLiveWeather,
  override: EnvironmentOverride,
): EffectiveCataniaEnvironment {
  const useLiveAll = override.liveSync;
  const timePreset: EnvTimePreset = useLiveAll ? 'live' : override.timePreset;
  const weatherPreset: EnvWeatherPreset = useLiveAll ? 'live' : override.weatherPreset;
  const seaPreset: EnvSeaPreset = useLiveAll ? 'live' : override.seaPreset;

  const overrideHour = timePreset === 'live' ? null : TIME_PRESET_HOURS[timePreset];
  const astronomy = computeCataniaAstronomy(date, overrideHour);

  let weather: CataniaLiveWeather = live;
  if (weatherPreset !== 'live' || seaPreset !== 'live') {
    const wp = weatherPreset === 'live' ? null : WEATHER_PRESET_PARAMS[weatherPreset];
    const sp = seaPreset === 'live' ? null : SEA_PRESET_PARAMS[seaPreset];
    weather = {
      ...live,
      ...(wp
        ? {
            weatherCode: wp.code,
            weatherKind: weatherPreset as WeatherKind,
            weatherLabelIt: wp.labelIt,
            cloudCover: wp.cloudCover,
            precipitationMm: wp.precip,
            windSpeedKmh: wp.windKmh,
          }
        : {}),
      ...(sp
        ? {
            waveHeightM: sp.waveHeightM,
            wavePeriodS: sp.wavePeriodS,
            seaState: seaPreset as SeaStateKind,
            seaLabelIt: sp.labelIt,
          }
        : {}),
    };
  }

  const isLive =
    useLiveAll || (timePreset === 'live' && weatherPreset === 'live' && seaPreset === 'live');
  return { astronomy, weather, isLive };
}
