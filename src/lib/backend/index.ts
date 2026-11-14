// Picks the backend: Supabase when VITE_SUPABASE_URL is set, otherwise the
// in-browser demo backend.

import { createDemoBackend } from './demo';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

export * from './types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();

export const isDemo: boolean = supabaseUrl === '';

export const backend: Backend = isDemo
  ? createDemoBackend()
  : createSupabaseBackend(
      supabaseUrl,
      (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
      (import.meta.env.VITE_EDITOR_EMAIL ?? '').trim(),
    );
