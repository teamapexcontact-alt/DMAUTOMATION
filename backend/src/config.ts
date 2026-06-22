export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  baseUrl: (process.env.BASE_URL || '').replace(/\/+$/, ''),
  webhook: {
    verifyToken: process.env.WEBHOOK_VERIFY_TOKEN || 'dev_verify_token',
  },
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
  },
}

export const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
  : ['http://localhost:3000', 'http://localhost:4000']
