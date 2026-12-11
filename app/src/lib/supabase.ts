import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// These come from the .env file (see .env.example). They are safe to ship in the app:
// Row Level Security in the database decides what each user can read and write.
// Accept common copy-paste mistakes: spaces, quotes, a trailing slash or "/rest/v1/" at the end.
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '')
  .trim().replace(/^["']|["']$/g, '').replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const key = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim().replace(/^["']|["']$/g, '');

export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'https://example.supabase.co', key || 'missing-key', {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
