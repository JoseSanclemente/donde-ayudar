import { supabase } from "@/scripts/supabase";

let userId: string | null = null;

export function getUserId(): string | null {
  return userId;
}

/**
 * Mirror of the RLS policy: only the author can delete their own.
 *
 * The author accepts `null` for curated points, which have none: they are
 * published from the table editor, not a session, so they belong to nobody and
 * the answer is no.
 */
export function isMine(row: { userId: string | null }): boolean {
  return userId !== null && row.userId === userId;
}

/**
 * The session that already exists in this browser, if any. A local read
 * (`getSession()` does not hit the network), so it runs on its own: a returning
 * visitor has their `uid` set before the first row arrives, which `isMine()` needs
 * to avoid drawing their own rows as someone else's.
 */
export async function restoreSession(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  userId = data.session?.user.id ?? null;
  return userId;
}

let signUp: Promise<string | null> | null = null;

/**
 * One anonymous session per browser: gives the `uid` the policies use to decide
 * who can delete what. Asks for no email or password. Throws if the session
 * cannot be opened — nothing can be written without it.
 *
 * Separate from `restoreSession()` because this half is a network call, and it
 * was the one paid ahead of the four boot queries. Memoized: a second caller
 * awaits the same promise.
 */
export function ensureSession(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (userId) return Promise.resolve(userId);
  signUp ??= supabase.auth.signInAnonymously().then(({ data, error }) => {
    if (error) throw error;
    userId = data.user?.id ?? null;
    return userId;
  });
  return signUp;
}
