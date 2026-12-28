import { supabase } from './supabase';

/**
 * Returns the owner's Supabase access token for admin API calls.
 * This is only a transport: the server decides whether the token grants owner access
 * (allow-listed email + AAL2 TOTP session). No shared code is stored or sent.
 */
export async function getOwnerAccessToken(): Promise<string> {
  if (!supabase) throw new Error('Owner sign-in is not configured.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const token = data.session?.access_token;
  if (!token) throw new Error('Owner sign-in required. Sign in with your owner email and authenticator code.');
  return token;
}
