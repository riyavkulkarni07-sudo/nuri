import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

// v1 has no auth and only reads — disable session persistence so the
// client never reaches for storage it doesn't need.
export const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});