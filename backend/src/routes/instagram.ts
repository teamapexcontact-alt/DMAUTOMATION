import { Router, Request, Response } from 'express'
import axios from 'axios'
import {
  bestToken,
  fetchAccountInfo,
  fetchMedia,
  exchangeCodeForToken,
  exchangeForLongLived,
  getFacebookPages,
  getIgBusinessAccountId,
  setGraphToken,
  clearGraphToken,
  getGraphToken,
} from '../services/instagram'

const router = Router()
const GRAPH_API = 'https://graph.facebook.com/v21.0'

// GET /api/instagram/account
router.get('/account', async (_req: Request, res: Response) => {
  const token = bestToken()

  if (!token) {
    res.json({ connected: false, error: 'No token available' })
    return
  }

  const account = await fetchAccountInfo()
  if (!account) {
    res.json({ connected: false, error: 'Token rejected by Instagram API' })
    return
  }

  res.json({
    connected: true,
    id: account.id,
    username: account.username,
    account_type: account.accountType,
    media_count: account.mediaCount,
    token_type: account.tokenType,
  })
})

// POST /api/instagram/disconnect
router.post('/disconnect', (_req: Request, res: Response) => {
  clearGraphToken()
  res.json({ success: true, message: 'Graph API token cleared from memory' })
})

// GET /api/instagram/reels
router.get('/reels', async (_req: Request, res: Response) => {
  const reels = await fetchMedia()
  res.json({ reels })
})

// GET /api/instagram/comments/:mediaId
router.get('/comments/:mediaId', async (req: Request, res: Response) => {
  const token = bestToken()
  if (!token) { res.json({ comments: [] }); return }
  try {
    const r = await axios.get(`${'https://graph.facebook.com/v21.0'}/${req.params.mediaId}/comments`, {
      params: { access_token: token, fields: 'id,text,username,timestamp' },
    })
    res.json({ comments: r.data?.data || [] })
  } catch {
    res.json({ comments: [] })
  }
})

// GET /api/instagram/auth-url
router.get('/auth-url', (_req: Request, res: Response) => {
  const appId = process.env.FB_APP_ID
  const redirectUri = process.env.REDIRECT_URI || 'http://localhost:4000/api/instagram/callback'

  if (!appId) {
    res.json({ url: null, error: 'FB_APP_ID not configured in .env' })
    return
  }

  const url =
    `https://www.facebook.com/v21.0/dialog/oauth` +
    `?client_id=${appId}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=pages_show_list,pages_read_engagement,business_management,instagram_basic,instagram_manage_comments,instagram_manage_messages` +
    `&response_type=code`

  res.json({ url })
})

// GET /api/instagram/callback
router.get('/callback', async (req: Request, res: Response) => {
  const { code, error, error_description } = req.query

  if (error) {
    console.error('[OAuth] Facebook returned error:', error, error_description)
    res.status(400).json({ error, error_description })
    return
  }

  if (!code || typeof code !== 'string') {
    res.status(400).json({ error: 'Missing authorization code' })
    return
  }

  const appId = process.env.FB_APP_ID
  const appSecret = process.env.FB_APP_SECRET
  const redirectUri = process.env.REDIRECT_URI

  if (!appId || !appSecret) {
    res.status(500).json({ error: 'FB_APP_ID or FB_APP_SECRET not configured' })
    return
  }

  console.log('\n═══════════════════════════════════════════')
  console.log('[OAuth] Callback received with code')
  console.log('═══════════════════════════════════════════')

  // Step 1: Exchange code for short-lived token
  console.log('\n--- Step 1: Exchange code for token ---')
  const shortLived = await exchangeCodeForToken(code, appId, appSecret, redirectUri!)
  if (!shortLived) {
    res.status(400).json({ error: 'Failed to exchange code for token' })
    return
  }
  console.log('Short-lived token:', shortLived.substring(0, 20) + '...')

  // Step 2: Exchange for long-lived token
  console.log('\n--- Step 2: Exchange for long-lived token ---')
  const longLived = await exchangeForLongLived(shortLived)
  if (!longLived) {
    res.status(400).json({ error: 'Failed to get long-lived token' })
    return
  }
  console.log('Long-lived token:', longLived.accessToken.substring(0, 20) + '...')
  console.log('Expires in:', longLived.expiresIn, 'seconds (~', Math.round(longLived.expiresIn / 86400), 'days)')

  // Step 3: STORE token immediately — valid regardless of what follows
  console.log('\n--- Step 3: Store Graph API token ---')
  setGraphToken(longLived.accessToken)

  // Persist token to .env so it survives server restarts
  try {
    const fs = require('fs')
    const path = require('path')
    const envPath = path.join(__dirname, '..', '..', '.env')
    let envContent = fs.readFileSync(envPath, 'utf8')
    const graphTokenLine = `IG_ACCESS_TOKEN=${longLived.accessToken}`
    if (envContent.includes('IG_ACCESS_TOKEN=')) {
      envContent = envContent.replace(/^IG_ACCESS_TOKEN=.*$/m, graphTokenLine)
    } else {
      envContent += `\n# Persisted from OAuth — ${new Date().toISOString()}\n${graphTokenLine}\n`
    }
    // Also save as separate var for the Graph token
    const graphVarLine = `IG_GRAPH_TOKEN=${longLived.accessToken}`
    if (envContent.includes('IG_GRAPH_TOKEN=')) {
      envContent = envContent.replace(/^IG_GRAPH_TOKEN=.*$/m, graphVarLine)
    } else {
      envContent += `${graphVarLine}\n`
    }
    fs.writeFileSync(envPath, envContent, 'utf8')
    console.log('[OAuth] Token persisted to .env file')
  } catch (e: any) {
    console.error('[OAuth] Failed to persist token to .env:', e.message)
  }

  // Step 3.5: Debug token permissions
  console.log('\n--- Step 3.5: Debug token permissions ---')
  try {
    const debugRes = await axios.get(`${GRAPH_API}/debug_token`, {
      params: { input_token: longLived.accessToken, access_token: longLived.accessToken },
    })
    const d = debugRes.data?.data
    console.log('App ID:', d?.app_id)
    console.log('User ID:', d?.user_id)
    console.log('Type:', d?.type)
    console.log('Scopes:', d?.scopes)
    console.log('Granular Scopes:', JSON.stringify(d?.granular_scopes, null, 2))
    console.log('Is Valid:', d?.is_valid)
    if (d?.expires_at) console.log('Expires:', new Date(d.expires_at * 1000).toISOString())
  } catch (e: any) {
    console.log('Debug token FAILED:', e.response?.data?.error || e.message)
  }

  console.log('[OAuth] Token stored. Proceeding with discovery...')

  // Step 4: Fetch Facebook Pages
  console.log('\n--- Step 4: Fetch Facebook Pages ---')
  const pages = await getFacebookPages(longLived.accessToken)
  if (pages.length === 0) {
    console.error('No Facebook Pages found!')
    res.status(400).json({
      error: 'No Facebook Pages found for this user',
      token_stored: true,
      message: 'Graph API token is stored. Use GET /api/debug/pages to investigate.',
    })
    return
  }
  console.log(`Found ${pages.length} page(s):`)
  for (const p of pages) {
    console.log(`  - ${p.name} (${p.id})`)
    console.log(`    IG Business: ${p.instagram_business_account?.id || 'NONE'}`)
  }

  // Step 4.5: Temp debug — raw response for specific page
  console.log('\n--- Step 4.5: Temp debug — GET /1180378048488693 ---')
  try {
    const debugRes = await axios.get(`${GRAPH_API}/1180378048488693`, {
      params: { access_token: longLived.accessToken, fields: 'instagram_business_account{id,username}' },
    })
    console.log('RAW RESPONSE:', JSON.stringify(debugRes.data, null, 2))
  } catch (e: any) {
    console.log('RAW ERROR:', JSON.stringify(e.response?.data || e.message, null, 2))
  }

  // Step 5: Find Instagram Business Account
  console.log('\n--- Step 5: Find Instagram Business Account ---')
  const igId = await getIgBusinessAccountId(longLived.accessToken)
  if (!igId) {
    console.log('[OAuth] No IG Business Account linked to any page')
    res.json({
      success: true,
      token_stored: true,
      ig_account_found: false,
      pages: pages.map((p: any) => ({ name: p.name, id: p.id, hasIg: !!p.instagram_business_account })),
      message: 'Graph API token stored. No IG Business Account linked. Use GET /api/debug/pages to investigate.',
    })
    return
  }

  console.log('\n═══════════════════════════════════════════')
  console.log('[OAuth] ✅ OAuth flow completed successfully!')
  console.log(`  Instagram User ID: ${igId}`)
  console.log('═══════════════════════════════════════════')

  res.json({
    success: true,
    token_stored: true,
    ig_account_found: true,
    instagram_user_id: igId,
    pages: pages.map((p: any) => ({ name: p.name, id: p.id, hasIg: !!p.instagram_business_account })),
    message: 'Graph API token obtained and stored in memory',
  })
})

// GET /api/debug/pages — diagnostic endpoint
router.get('/debug/pages', async (_req: Request, res: Response) => {
  const token = getGraphToken()

  if (!token) {
    res.json({ error: 'No Graph API token stored. Complete OAuth flow first.' })
    return
  }

  const results: any = {}

  // 0. Token info via debug_token
  try {
    const info = await axios.get(`${GRAPH_API}/debug_token`, {
      params: { input_token: token, access_token: token },
    })
    results.token_info = {
      app_id: info.data?.data?.app_id,
      user_id: info.data?.data?.user_id,
      type: info.data?.data?.type,
      scopes: info.data?.data?.scopes,
      granular_scopes: info.data?.data?.granular_scopes,
      is_valid: info.data?.data?.is_valid,
      expires_at: info.data?.data?.expires_at ? new Date(info.data.data.expires_at * 1000).toISOString() : null,
    }
  } catch (e: any) {
    results.token_info = { error: e.response?.data?.error || e.message }
  }

  // 1. GET /me
  try {
    const me = await axios.get(`${GRAPH_API}/me`, {
      params: { access_token: token, fields: 'id,name' },
    })
    results.me = me.data
  } catch (e: any) {
    results.me = { error: e.response?.data?.error || e.message }
  }

  // 2. GET /me/accounts
  try {
    const accounts = await axios.get(`${GRAPH_API}/me/accounts`, {
      params: { access_token: token, fields: 'id,name,instagram_business_account{id,username}' },
    })
    results.accounts = accounts.data.data
  } catch (e: any) {
    results.accounts = { error: e.response?.data?.error || e.message }
  }

  // 3. GET /1180378048488693?fields=name,connected_instagram_account
  try {
    const q1 = await axios.get(`${GRAPH_API}/1180378048488693`, {
      params: { access_token: token, fields: 'name,connected_instagram_account' },
    })
    results.query_connected_instagram_account = q1.data
  } catch (e: any) {
    results.query_connected_instagram_account = { error: e.response?.data?.error || e.message }
  }

  // 4. GET /1180378048488693?fields=name,instagram_business_account
  try {
    const q2 = await axios.get(`${GRAPH_API}/1180378048488693`, {
      params: { access_token: token, fields: 'name,instagram_business_account' },
    })
    results.query_instagram_business_account = q2.data
  } catch (e: any) {
    results.query_instagram_business_account = { error: e.response?.data?.error || e.message }
  }

  // 5. GET /1180378048488693?fields=category,page_type,is_eligible_for_branded_content
  try {
    const q3 = await axios.get(`${GRAPH_API}/1180378048488693`, {
      params: { access_token: token, fields: 'category,page_type,is_eligible_for_branded_content,tasks' },
    })
    results.query_page_info = q3.data
  } catch (e: any) {
    results.query_page_info = { error: e.response?.data?.error || e.message }
  }

  res.json(results)
})

export default router
