# ======================================
# Instagram DM Automation — Setup Guide
# ======================================
#
# Prerequisites:
#   1. Node.js v18+
#   2. npm
#   3. A Meta Developer Account (https://developers.facebook.com)
#   4. An Instagram Business Account (not personal) linked to a Facebook Page
#   5. ngrok (https://ngrok.com) for local webhook testing
#   6. A Supabase project (https://supabase.com) — free tier works
#
# ──────────────────────────────────────
# STEP 1: Meta Developer App Setup
# ──────────────────────────────────────
#
# 1. Go to https://developers.facebook.com
# 2. Create a new App → "Other" → "Business"
# 3. Add Product: "Instagram Graph API"
# 4. Add Product: "Webhooks"
# 5. Under Instagram Graph API → Configuration:
#    - Connect your Instagram Business Account
#    - Note your Facebook App ID and App Secret from App Settings → Basic
# 6. Under Webhooks → Instagram:
#    - Select your Instagram Business Account
#    - Subscribe to "comments" field
# 7. App permissions needed (Standard Access):
#    - instagram_basic
#    - instagram_manage_comments
#    - instagram_manage_messages
#    - pages_show_list
#    - pages_read_engagement
# 8. Valid OAuth Redirect URIs (Facebook Login → Settings):
#    Add: http://localhost:4000/api/instagram/callback
#
# ──────────────────────────────────────
# STEP 2: Supabase Setup
# ──────────────────────────────────────
#
# 1. Create a Supabase project at https://supabase.com
# 2. Go to SQL Editor
# 3. Run the contents of migrations/002_all_tables.sql
# 4. Go to Project Settings → API
#    - Copy Project URL → SUPABASE_URL
#    - Copy anon public key → SUPABASE_ANON_KEY
#
# ──────────────────────────────────────
# STEP 3: Environment Variables
# ──────────────────────────────────────
#
# Backend (.env in backend/ directory):
cp .env.example backend/.env
# Then edit backend/.env with your values
#
# Frontend (.env.local already created):
# NEXT_PUBLIC_API_URL=http://localhost:4000
#
# ──────────────────────────────────────
# STEP 4: Run Database Migrations
# ──────────────────────────────────────
#
# Open Supabase SQL Editor and paste + run:
#   migrations/002_all_tables.sql
#
# ──────────────────────────────────────
# STEP 5: Start ngrok
# ──────────────────────────────────────
#
# ngrok http 4000
# Copy the ngrok HTTPS URL (e.g., https://abc123.ngrok.io)
#
# Update your Meta App Webhook configuration with:
#   Callback URL: https://abc123.ngrok.io/webhook
#   Verify Token: (the WEBHOOK_VERIFY_TOKEN from your .env)
#
# ──────────────────────────────────────
# STEP 6: Start Backend
# ──────────────────────────────────────
#
# cd backend
# npm run dev
#
# Verify: http://localhost:4000/health → {"status":"ok"}
# Verify webhook: Meta will send a GET /webhook with hub.challenge
#
# ──────────────────────────────────────
# STEP 7: Start Frontend
# ──────────────────────────────────────
#
# cd frontend
# npm run dev
#
# Open http://localhost:3000
#
# ──────────────────────────────────────
# STEP 8: Test the Flow
# ──────────────────────────────────────
#
# 1. Connect Instagram:
#    - Go to http://localhost:3000/dashboard/connect
#    - Click "Connect Instagram" → Facebook Login
#
# 2. Create Automation:
#    - Go to http://localhost:3000/dashboard/reels
#    - Select a reel
#    - Enter keyword (e.g., MASTERCLASS)
#    - Enter comment reply and DM message
#    - Save
#
# 3. Test:
#    - Comment the keyword on your Instagram reel
#    - Watch backend console for webhook event
#    - Check /dashboard/logs for action status
#
# ──────────────────────────────────────
# DEPLOYMENT
# ──────────────────────────────────────
#
# Backend (Railway or Render):
#   1. Set rootDir to backend/
#   2. Build command: cd backend && npm install && npm run build
#   3. Start command: cd backend && npm start
#   4. Set all env vars in the dashboard
#
# Frontend (Vercel):
#   1. Set rootDir to frontend/
#   2. Framework: Next.js
#   3. Set NEXT_PUBLIC_API_URL to deployed backend URL
#
# IMPORTANT:
#   Update Meta App → Valid OAuth Redirect URIs
#   and Webhook Callback URL to production URLs.
