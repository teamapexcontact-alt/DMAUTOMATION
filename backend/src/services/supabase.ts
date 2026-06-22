import { createClient } from '@supabase/supabase-js'
import { config } from '../config'

const isConfigured = !!(config.supabase.url && config.supabase.anonKey)
const supabase = isConfigured ? createClient(config.supabase.url, config.supabase.anonKey) : null

if (!isConfigured) {
  console.warn('[Supabase] Not configured — webhook events will only be logged to console')
}

export async function insertWebhookEvent(payload: unknown): Promise<void> {
  if (!supabase) {
    console.log('[Supabase] Skipping insert (not configured)')
    return
  }

  const { error } = await supabase.from('webhook_events').insert({
    payload,
    received_at: new Date().toISOString(),
    processed: false,
  })

  if (error) {
    console.error('[Supabase] Failed to insert webhook event:', error.message)
  } else {
    console.log('[Supabase] Webhook event stored in database')
  }
}

export { supabase }
