import 'react-native-url-polyfill/auto';
// En nativo instala un localStorage respaldado por SQLite; en web no hace nada
// (se usa el localStorage del navegador).
import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Clave pública (publishable/anon). Nunca la service_role ni la secret key.
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example)');
}
if (key.startsWith('sb_secret_') || key.includes('service_role')) {
  throw new Error('La clave del cliente debe ser la pública, no la secreta');
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
