/**
 * Permanently deletes the calling user's account: their receipt files first,
 * then the auth user, whose `on delete cascade` foreign keys take profiles,
 * purchases, receipts, reminders and push tokens with it.
 *
 * Deployed with JWT verification on (the project default). The caller's own
 * token is what identifies the account, so no one can delete anyone else's.
 * Deleting an auth user needs the service role, which is why this can't run
 * from the client.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const RECEIPTS_BUCKET = 'receipts';
/** Storage's max page size for `list`, and a safe batch size for `remove`. */
const PAGE_SIZE = 1000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** Every object under `prefix`. Receipts sit at `<user_id>/<purchase_id>/<file>`, so this recurses into folders. */
async function listFiles(prefix: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin.storage
      .from(RECEIPTS_BUCKET)
      .list(prefix, { limit: PAGE_SIZE, offset });
    if (error) throw error;

    for (const entry of data) {
      const path = `${prefix}/${entry.name}`;
      // Folders are listed with a null id.
      if (entry.id === null) paths.push(...(await listFiles(path)));
      else paths.push(path);
    }
    if (data.length < PAGE_SIZE) return paths;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });

  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!token) return json({ error: 'You need to be signed in.' }, 401);

  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'You need to be signed in.' }, 401);
  const userId = auth.user.id;

  // Files go first: if this fails the account is left intact to retry,
  // rather than deleted with its receipts orphaned in storage.
  try {
    const files = await listFiles(userId);
    for (let i = 0; i < files.length; i += PAGE_SIZE) {
      const { error } = await admin.storage
        .from(RECEIPTS_BUCKET)
        .remove(files.slice(i, i + PAGE_SIZE));
      if (error) throw error;
    }
  } catch (cause) {
    console.error('Failed to delete receipt files', cause);
    return json({ error: 'Could not delete your receipts. Please try again.' }, 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('Failed to delete user', deleteError.message);
    return json({ error: 'Could not delete your account. Please try again.' }, 500);
  }

  return json({ deleted: true });
});
