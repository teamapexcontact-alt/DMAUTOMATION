export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  webhook: {
    verifyToken: process.env.WEBHOOK_VERIFY_TOKEN || 'dev_verify_token',
  },
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
  },
}
