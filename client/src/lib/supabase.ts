import { createClient } from '@supabase/supabase-js';

// Note: These should be replaced with your actual Supabase credentials
// For now using the values provided by the user
const supabaseUrl = 'https://rtpbrrjaehnnpvlxgoqu.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0cGJycmphZWhubnB2bHhnb3F1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1ODc2MTMsImV4cCI6MjA3MTE2MzYxM30.0nDt1FXk-sBPXjfg1NyQaiSHJ50PLF-gP0fExhx_tLo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

export interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
}
