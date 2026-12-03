export type KitPattern = 'stripes' | 'solid' | 'hoops' | 'sash';

export interface FootballTeamSpec {
  readonly id: string;
  readonly name: string;
  readonly shortCode: string;
  readonly city: string;
  readonly primaryHex: string;
  readonly secondaryHex: string;
  readonly shortsHex: string;
  readonly socksHex: string;
  readonly gkHex: string;
  readonly pattern: KitPattern;
  readonly rating: number; // 72..86 subtle AI skill flavor
  readonly roster: readonly { readonly num: number; readonly name: string; readonly role: PlayerRole }[];
}

export type PlayerRole = 'GK' | 'LB' | 'RB' | 'CM' | 'AM' | 'LW' | 'ST';

export const CATANIA_TEAM: FootballTeamSpec = {
  id: 'catania',
  name: 'Catania FC',
  shortCode: 'CAT',
  city: 'Catania',
  primaryHex: '#e11d38',
  secondaryHex: '#2cb5f5',
  shortsHex: '#1888d8',
  socksHex: '#141923',
  gkHex: '#f5c518',
  pattern: 'stripes',
  rating: 82,
  roster: [
    { num: 1, name: 'BIZZARRI', role: 'GK' },
    { num: 3, name: 'MARCHESE', role: 'LB' },
    { num: 6, name: 'SILVESTRE', role: 'RB' },
    { num: 4, name: 'ALMIRON', role: 'CM' },
    { num: 10, name: 'LODI', role: 'AM' },
    { num: 17, name: 'GOMEZ', role: 'LW' },
    { num: 9, name: 'MASCARA', role: 'ST' },
  ],
};

export const OPPONENT_TEAMS: readonly FootballTeamSpec[] = [
  {
    id: 'palermo',
    name: 'Palermo',
    shortCode: 'PAL',
    city: 'Palermo',
    primaryHex: '#f472b6',
    secondaryHex: '#111827',
    shortsHex: '#111827',
    socksHex: '#f472b6',
    gkHex: '#22c55e',
    pattern: 'solid',
    rating: 79,
    roster: [
      { num: 1, name: 'SIRIGU', role: 'GK' },
      { num: 42, name: 'BALZARETTI', role: 'LB' },
      { num: 5, name: 'BOVO', role: 'RB' },
      { num: 8, name: 'MIGLIACCIO', role: 'CM' },
      { num: 27, name: 'PASTORE', role: 'AM' },
      { num: 72, name: 'ILICIC', role: 'LW' },
      { num: 10, name: 'MICCOLI', role: 'ST' },
    ],
  },
  {
    id: 'messina',
    name: 'Messina',
    shortCode: 'MES',
    city: 'Messina',
    primaryHex: '#facc15',
    secondaryHex: '#dc2626',
    shortsHex: '#dc2626',
    socksHex: '#facc15',
    gkHex: '#0ea5e9',
    pattern: 'stripes',
    rating: 75,
    roster: [
      { num: 1, name: 'STORARI', role: 'GK' },
      { num: 3, name: 'PARISI', role: 'LB' },
      { num: 6, name: 'ZORO', role: 'RB' },
      { num: 4, name: 'DONATI', role: 'CM' },
      { num: 11, name: 'DI NAPOLI', role: 'AM' },
      { num: 7, name: 'ILIEV', role: 'LW' },
      { num: 9, name: 'ZAMPAGNA', role: 'ST' },
    ],
  },
  {
    id: 'napoli',
    name: 'Napoli',
    shortCode: 'NAP',
    city: 'Napoli',
    primaryHex: '#0ea5e9',
    secondaryHex: '#ffffff',
    shortsHex: '#ffffff',
    socksHex: '#0ea5e9',
    gkHex: '#f97316',
    pattern: 'solid',
    rating: 83,
    roster: [
      { num: 1, name: 'DE SANCTIS', role: 'GK' },
      { num: 11, name: 'MAGGIO', role: 'LB' },
      { num: 28, name: 'CANNAVARO', role: 'RB' },
      { num: 23, name: 'GARGANO', role: 'CM' },
      { num: 17, name: 'HAMSIK', role: 'AM' },
      { num: 22, name: 'LAVEZZI', role: 'LW' },
      { num: 7, name: 'CAVANI', role: 'ST' },
    ],
  },
  {
    id: 'juventus',
    name: 'Juventus',
    shortCode: 'JUV',
    city: 'Torino',
    primaryHex: '#f8fafc',
    secondaryHex: '#111827',
    shortsHex: '#111827',
    socksHex: '#f8fafc',
    gkHex: '#eab308',
    pattern: 'stripes',
    rating: 85,
    roster: [
      { num: 1, name: 'BUFFON', role: 'GK' },
      { num: 3, name: 'CHIELLINI', role: 'LB' },
      { num: 2, name: 'FERRARA', role: 'RB' },
      { num: 8, name: 'CONTE', role: 'CM' },
      { num: 21, name: 'ZIDANE', role: 'AM' },
      { num: 11, name: 'NEDVED', role: 'LW' },
      { num: 10, name: 'DEL PIERO', role: 'ST' },
    ],
  },
  {
    id: 'milan',
    name: 'AC Milan',
    shortCode: 'MIL',
    city: 'Milano',
    primaryHex: '#dc2626',
    secondaryHex: '#111827',
    shortsHex: '#ffffff',
    socksHex: '#111827',
    gkHex: '#38bdf8',
    pattern: 'stripes',
    rating: 84,
    roster: [
      { num: 1, name: 'DIDA', role: 'GK' },
      { num: 3, name: 'MALDINI', role: 'LB' },
      { num: 13, name: 'NESTA', role: 'RB' },
      { num: 8, name: 'GATTUSO', role: 'CM' },
      { num: 22, name: 'KAKA', role: 'AM' },
      { num: 10, name: 'SEEDORF', role: 'LW' },
      { num: 7, name: 'SHEVCHENKO', role: 'ST' },
    ],
  },
  {
    id: 'inter',
    name: 'Inter',
    shortCode: 'INT',
    city: 'Milano',
    primaryHex: '#1d4ed8',
    secondaryHex: '#111827',
    shortsHex: '#111827',
    socksHex: '#1d4ed8',
    gkHex: '#facc15',
    pattern: 'stripes',
    rating: 84,
    roster: [
      { num: 1, name: 'PAGLIUCA', role: 'GK' },
      { num: 4, name: 'ZANETTI', role: 'LB' },
      { num: 2, name: 'BERGOMI', role: 'RB' },
      { num: 19, name: 'CAMBIASSO', role: 'CM' },
      { num: 10, name: 'SNEIJDER', role: 'AM' },
      { num: 9, name: 'RONALDO', role: 'LW' },
      { num: 22, name: 'MILITO', role: 'ST' },
    ],
  },
  {
    id: 'roma',
    name: 'AS Roma',
    shortCode: 'ROM',
    city: 'Roma',
    primaryHex: '#991b1b',
    secondaryHex: '#f59e0b',
    shortsHex: '#ffffff',
    socksHex: '#991b1b',
    gkHex: '#10b981',
    pattern: 'solid',
    rating: 82,
    roster: [
      { num: 1, name: 'ANTONIOLI', role: 'GK' },
      { num: 2, name: 'CAFU', role: 'LB' },
      { num: 6, name: 'ALDAIR', role: 'RB' },
      { num: 16, name: 'DE ROSSI', role: 'CM' },
      { num: 10, name: 'TOTTI', role: 'AM' },
      { num: 9, name: 'MONTELLA', role: 'LW' },
      { num: 18, name: 'BATISTUTA', role: 'ST' },
    ],
  },
  {
    id: 'lazio',
    name: 'Lazio',
    shortCode: 'LAZ',
    city: 'Roma',
    primaryHex: '#7dd3fc',
    secondaryHex: '#ffffff',
    shortsHex: '#ffffff',
    socksHex: '#7dd3fc',
    gkHex: '#f43f5e',
    pattern: 'solid',
    rating: 80,
    roster: [
      { num: 1, name: 'PERUZZI', role: 'GK' },
      { num: 15, name: 'PANCARO', role: 'LB' },
      { num: 11, name: 'MIHAJLOVIC', role: 'RB' },
      { num: 14, name: 'SIMEONE', role: 'CM' },
      { num: 23, name: 'VERON', role: 'AM' },
      { num: 18, name: 'NEDVED', role: 'LW' },
      { num: 9, name: 'SALAS', role: 'ST' },
    ],
  },
] as const;

export function pickRandomOpponent(
  rng: () => number = Math.random,
  excludeId?: string,
): FootballTeamSpec {
  const pool = excludeId
    ? OPPONENT_TEAMS.filter((t) => t.id !== excludeId)
    : OPPONENT_TEAMS;
  const list = pool.length > 0 ? pool : OPPONENT_TEAMS;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * list.length);
  return list[idx];
}
