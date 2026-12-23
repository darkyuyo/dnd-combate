import { Cinzel_600SemiBold } from '@expo-google-fonts/cinzel/600SemiBold';
import { Cinzel_700Bold } from '@expo-google-fonts/cinzel/700Bold';

/**
 * Cinzel, de inscripción romana, para títulos, nombres y botones (el toque medieval).
 * El texto corrido y los números se quedan en la fuente del sistema, que se lee mejor en tamaño chico.
 * Con una fuente propia no se usa fontWeight: el peso ya va en el nombre de la familia.
 */
export const fonts = {
  display: 'Cinzel_700Bold',
  displayMedium: 'Cinzel_600SemiBold',
} as const;

/** Para useFonts en el layout raíz. */
export const fontAssets = { Cinzel_600SemiBold, Cinzel_700Bold };
