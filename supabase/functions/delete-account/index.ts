import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

const respond = (status: number, body: object) => Response.json(body, {status, headers});
const url = Deno.env.get('SUPABASE_URL')!;
const authOptions = {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false};

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (request.method !== 'POST') return respond(405, {error: 'Use POST.'});

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond(401, {error: 'Sign in again to delete your account.'});
  const body = await request.json().catch(() => null);
  if (body?.confirmation !== 'DELETE' || typeof body.password !== 'string' || !body.password) {
    return respond(400, {error: 'Enter your password and type DELETE to confirm.'});
  }

  const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {auth: authOptions});
  try {
    const {data: {user}, error: sessionError} = await auth.auth.getUser(token);
    if (sessionError || !user?.email || user.is_anonymous) {
      return respond(401, {error: 'Sign in again to delete your account.'});
    }

    const {data: verified, error: passwordError} = await auth.auth.signInWithPassword({
      email: user.email,
      password: body.password,
    });
    if (passwordError || verified.user?.id !== user.id) {
      return respond(403, {error: 'Could not verify your password. Try again.'});
    }
    const {error: signOutError} = await auth.auth.signOut({scope: 'local'});
    if (signOutError) return respond(503, {error: 'Could not finish verifying your account. Try again.'});

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: authOptions});
    const media = admin.storage.from('saddle-media');
    const folders = [user.id];
    while (folders.length) {
      const prefix = folders.pop()!;
      const paths: string[] = [];
      const pageSize = 100;
      for (let offset = 0; ; offset += pageSize) {
        const {data, error} = await media.list(prefix, {
          limit: pageSize, offset, sortBy: {column: 'name', order: 'asc'},
        });
        if (error) throw new Error('List rider media failed');
        for (const item of data) {
          const path = `${prefix}/${item.name}`;
          if (item.id) paths.push(path);
          else folders.push(path);
        }
        if (data.length < pageSize) break;
      }
      for (let index = 0; index < paths.length; index += pageSize) {
        const {error} = await media.remove(paths.slice(index, index + pageSize));
        if (error) throw new Error('Remove rider media failed');
      }
    }

    const {error} = await admin.auth.admin.deleteUser(user.id);
    if (error && error.code !== 'user_not_found') throw new Error('Delete Auth user failed');
    return respond(200, {deleted: true});
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Account deletion failed');
    return respond(503, {error: 'Account deletion could not finish. Some files may already be gone. Try again.'});
  }
});
