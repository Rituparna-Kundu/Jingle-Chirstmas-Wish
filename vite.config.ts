import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const pick = (...keys: string[]): string => {
    for (const key of keys) {
      const value = (process.env[key] || fileEnv[key] || '').trim();
      if (value) return value;
    }
    return '';
  };

  // Only forward strictly PUBLIC Supabase client values (never service_role / secret keys).
  // Supports both Vite (VITE_*) and Vercel's Supabase integration env var names.
  const supabaseUrl =
    mode === 'test'
      ? ''
      : pick('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL');
  const supabasePublicKey =
    mode === 'test'
      ? ''
      : pick(
          'VITE_SUPABASE_ANON_KEY',
          'VITE_SUPABASE_PUBLISHABLE_KEY',
          'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
          'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
          'NEXT_PUBLIC_SUPABASE_ANON_KEY',
          'SUPABASE_PUBLISHABLE_KEY',
          'SUPABASE_ANON_KEY'
        );

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabasePublicKey),
    },
  };
});
