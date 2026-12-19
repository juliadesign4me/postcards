import { createClient } from '@supabase/supabase-js';

// Prototype branch for the Figma Code Layer: the editor must open even without database keys
// (saving a postcard is not available there).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://example.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'prototype-no-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
