/**
 * Paleta "noche arcana": fondos azul-violeta profundos, violeta como color principal,
 * oro viejo para lo importante (el turno, el código de la sala) y texto color pergamino.
 * Los textos sobre el fondo cumplen contraste AA (4.5:1) o más.
 */
export const colors = {
  bg: '#120F24',
  surface: '#1C1833',
  /** Superficie elevada (campos, segmentos inactivos). */
  surfaceRaised: '#0E0B1D',
  border: '#3A3163',
  text: '#F1EADB', // pergamino
  muted: '#A99FC8',
  /** Violeta claro: textos y bordes de acento sobre el fondo. */
  accent: '#B9A3FF',
  /** Violeta de los botones y controles activos, con texto `onPrimary` encima. */
  primary: '#7C3AED',
  primaryBorder: '#9F7AEA',
  onPrimary: '#FFFFFF',
  /** Oro viejo: el turno actual, el código de la sala, los adornos. */
  gold: '#E9C46A',
  goldDim: '#8C6B2A',
  /** Fondo de la tarjeta o el aviso de quien tiene el turno. */
  turnBg: '#2B2244',
  danger: '#F0717A',
  hp: '#4CC38A',
  tempHp: '#60A5FA', // azul
} as const;
