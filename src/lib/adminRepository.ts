import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface AdminStatsSummary {
  total_accounts: number;
  active_accounts_last_24h: number;
  total_gifts: number;
  active_gifts: number;
  gifts_with_photos: number;
  gifts_addressed_to_accounts: number;
  total_gift_opens: number;
  total_logins: number;
  failed_logins_last_24h: number;
  currently_locked_usernames: number;
  last_account_created_at: string | null;
  last_gift_created_at: string | null;
}

export interface AdminAccountRow {
  username: string;
  status: string;
  created_at: string;
  last_login_at: string | null;
  login_count: number;
  wishes_received: number;
  wishes_with_photos_received: number;
  last_wish_received_at: string | null;
  recent_failed_attempts: number;
  locked_until: string | null;
}

export interface AdminGiftRow {
  link_code: string;
  sender_name: string;
  recipient_username: string | null;
  tree_style: string;
  box_style: string;
  opened_count: number;
  last_opened_at: string | null;
  created_at: string;
  expires_at: string;
  has_photo: boolean;
}

export interface AdminEventRow {
  event_type: string;
  username: string | null;
  link_code: string | null;
  created_at: string;
  details: Record<string, unknown> | null;
}

export interface AdminDashboardData {
  stats: AdminStatsSummary;
  accounts: AdminAccountRow[];
  recent_gifts: AdminGiftRow[];
  recent_events: AdminEventRow[];
}

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let cachedClient: SupabaseClient | null = null;

function getClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

export async function fetchAdminDashboard(passcode: string): Promise<AdminDashboardData> {
  const client = getClient();
  if (!client) {
    throw new Error('Supabase is not configured in this environment.');
  }

  const trimmed = passcode.trim();
  if (!trimmed) {
    throw new Error('Please enter your admin passcode.');
  }

  const { data, error } = await client.rpc('get_admin_dashboard', {
    p_passcode: trimmed,
  });

  if (error) {
    const msg = error.message || '';
    if (msg.toLowerCase().includes('invalid admin passcode')) {
      throw new Error('Invalid admin passcode.');
    }
    throw new Error(msg || 'Could not load admin dashboard.');
  }

  return data as AdminDashboardData;
}
