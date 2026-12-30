import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

let client

export function getSupabaseClient() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add the public Supabase URL and anon key to the deployment.')
  }

  if (!client) client = createClient(supabaseUrl, supabaseAnonKey)
  return client
}

export async function loadProfile(userId) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, first_name, surname, email, phone, role, requested_role, status, matric, faculty, department, level, title, staff_id')
    .eq('id', userId)
    .single()

  if (error?.code === 'PGRST116') {
    const { error: ensureError } = await supabase.rpc('ensure_my_profile')
    if (ensureError) throw ensureError

    const retry = await supabase
      .from('profiles')
      .select('id, first_name, surname, email, phone, role, requested_role, status, matric, faculty, department, level, title, staff_id')
      .eq('id', userId)
      .single()

    if (retry.error) throw retry.error
    return retry.data
  }

  if (error) throw error
  return data
}

export function profileToAccount(profile) {
  const name = `${profile.first_name} ${profile.surname}`.trim()
  const firstName = profile.first_name || ''
  const surname = profile.surname || ''
  const initials = `${firstName[0] || ''}${surname[0] || ''}`.toUpperCase() || 'U'
  const title = profile.role === 'Lecturer'
    ? `${profile.title || 'Lecturer'} · ${profile.department || 'Academic staff'}`
    : [profile.department, profile.level].filter(Boolean).join(' · ')

  return {
    id: profile.matric || profile.staff_id || profile.email,
    profileId: profile.id,
    name: name || profile.email,
    initials,
    title: title || 'LAUTECH campus member',
    department: profile.department,
    faculty: profile.faculty,
    level: profile.level,
    role: profile.role,
    requestedRole: profile.requested_role,
    accountStatus: profile.status,
    demo: false,
  }
}
