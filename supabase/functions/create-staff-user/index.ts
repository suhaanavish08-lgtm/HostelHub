// Edge Function: create-staff-user
// Lets an ADMIN create a warden/admin login from the dashboard.
// It runs on Supabase's servers, so the service-role key never reaches the browser.
import { createClient } from 'npm:@supabase/supabase-js@2' // Supabase client for Deno

const cors = {                                             // headers that allow the browser to call us
  'Access-Control-Allow-Origin': '*',                      // any origin (the JWT check below is the real guard)
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>              // small helper to send JSON responses
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors }) // browser pre-flight request

  try {
    const url = Deno.env.get('SUPABASE_URL')!                      // provided automatically by Supabase
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!              // provided automatically
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!   // provided automatically (server only!)

    // 1. Who is calling? Use THEIR token so RLS/auth.uid() apply to them.
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: role, error: roleError } = await caller.rpc('get_my_role') // 'admin' | 'warden' | 'student'
    if (roleError || role !== 'admin') return json({ error: 'Only administrators can create staff accounts' }, 403)

    // 2. Read and check the form data.
    const { email, password, full_name, phone, role: newRole } = await req.json()
    if (!email || !password || !full_name) return json({ error: 'Name, e-mail and password are required' }, 400)
    if (String(password).length < 8) return json({ error: 'Password must be at least 8 characters' }, 400)
    if (!['warden', 'admin'].includes(newRole)) return json({ error: 'Role must be warden or admin' }, 400)

    // 3. Create the login with the service-role (admin) client.
    const admin = createClient(url, serviceKey)
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,                                 // login e-mail
      password,                              // temporary password chosen by the admin
      email_confirm: true,                   // staff accounts are trusted, skip the e-mail check
      user_metadata: { full_name, phone },   // copied into public.profiles by our trigger
    })
    if (createError) return json({ error: createError.message }, 400)

    // 4. The trigger made them a student – promote them to the requested role.
    const { error: roleUpdateError } = await admin
      .from('profiles')
      .update({ role: newRole })
      .eq('id', created.user.id)
    if (roleUpdateError) return json({ error: roleUpdateError.message }, 400)

    return json({ id: created.user.id, email })   // success
  } catch (e) {
    return json({ error: (e as Error).message }, 500) // unexpected problem
  }
})
