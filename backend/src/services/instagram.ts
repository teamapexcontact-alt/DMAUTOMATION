import axios from 'axios'

const GRAPH_API = 'https://graph.facebook.com/v21.0'
const BASIC_DISPLAY_API = 'https://graph.instagram.com/v21.0'

// In-memory token store — holds the Graph API token after OAuth
let graphToken: string | null = null

// Auto-restore from .env on module load (survives server restarts)
if (process.env.IG_GRAPH_TOKEN) {
  graphToken = process.env.IG_GRAPH_TOKEN
}

export function setGraphToken(token: string) {
  graphToken = token
  console.log('[Instagram] Graph API token stored in memory')
}

export function getGraphToken(): string | null {
  return graphToken
}

export function clearGraphToken() {
  graphToken = null
  console.log('[Instagram] Graph API token cleared from memory')
}

// Best token available: in-memory > .env IG_GRAPH_TOKEN (persisted OAuth) > .env IG_ACCESS_TOKEN (Basic Display) > null
export function bestToken(): string | null {
  return graphToken || process.env.IG_GRAPH_TOKEN || process.env.IG_ACCESS_TOKEN || null
}

function graphApi(token: string) {
  return axios.create({
    baseURL: GRAPH_API,
    params: { access_token: token },
  })
}

// ─── OAuth Flow ──────────────────────────────────────────

export async function exchangeCodeForToken(
  code: string,
  appId: string,
  appSecret: string,
  redirectUri: string
): Promise<string | null> {
  try {
    const r = await axios.get(`${GRAPH_API}/oauth/access_token`, {
      params: {
        client_id: appId,
        redirect_uri: redirectUri,
        client_secret: appSecret,
        code,
      },
    })
    console.log('[OAuth] Code exchanged for short-lived token')
    return r.data.access_token || null
  } catch (e: any) {
    console.error('[OAuth] Exchange code failed:', e.response?.data?.error || e.message)
    return null
  }
}

export async function exchangeForLongLived(
  shortLivedToken: string
): Promise<{ accessToken: string; expiresIn: number } | null> {
  try {
    const r = await axios.get(`${GRAPH_API}/oauth/access_token`, {
      params: {
        grant_type: 'fb_exchange_token',
        client_id: process.env.FB_APP_ID,
        client_secret: process.env.FB_APP_SECRET,
        fb_exchange_token: shortLivedToken,
      },
    })
    console.log('[OAuth] Long-lived token obtained (expires in', r.data.expires_in, 'seconds)')
    return {
      accessToken: r.data.access_token,
      expiresIn: r.data.expires_in,
    }
  } catch (e: any) {
    console.error('[OAuth] Exchange for long-lived failed:', e.response?.data?.error || e.message)
    return null
  }
}

export async function getFacebookPages(
  token: string
): Promise<any[]> {
  try {
    const r = await graphApi(token).get('/me/accounts', {
      params: { fields: 'id,name,instagram_business_account{id,username}' },
    })
    return r.data?.data || []
  } catch (e: any) {
    console.error('[OAuth] Fetch pages failed:', e.response?.data?.error || e.message)
    return []
  }
}

// ─── Account Info ────────────────────────────────────────

export async function fetchAccountInfo(): Promise<{
  id: string
  username: string
  accountType: string
  mediaCount: number
  tokenType: 'graph' | 'basic_display' | null
} | null> {
  const token = bestToken()
  if (!token) return null

  // If we have a Graph API token, use it
  if (graphToken) {
    try {
      const igId = await getIgBusinessAccountId(graphToken)
      if (igId) {
        const r = await graphApi(graphToken).get(`/${igId}`, {
          params: { fields: 'id,username,media_count' },
        })
        return {
          id: r.data.id,
          username: r.data.username,
          accountType: 'BUSINESS',
          mediaCount: r.data.media_count || 0,
          tokenType: 'graph',
        }
      }
    } catch (e: any) {
      console.error('[Instagram] Graph API account fetch failed:', e.response?.data?.error || e.message)
    }
  }

  // Fallback: try Basic Display with .env token
  const envToken = process.env.IG_ACCESS_TOKEN
  if (envToken) {
    try {
      const r = await axios.get(`${BASIC_DISPLAY_API}/me`, {
        params: { access_token: envToken, fields: 'id,username,account_type,media_count' },
      })
      return {
        id: r.data.id,
        username: r.data.username,
        accountType: r.data.account_type,
        mediaCount: r.data.media_count,
        tokenType: 'basic_display',
      }
    } catch {
      return null
    }
  }

  return null
}

// ─── IG Business Account from Page ───────────────────────

export async function getIgBusinessAccountId(token: string): Promise<string | null> {
  try {
    const pages = await getFacebookPages(token)
    for (const page of pages) {
      const ig = page.instagram_business_account
      if (ig?.id) {
        console.log(`[Instagram] Found IG Business Account: ${ig.id} (@${ig.username}) via page "${page.name}"`)
        return ig.id
      }
    }
    console.error('[Instagram] No Instagram Business Account found on any page')
    return null
  } catch (e: any) {
    console.error('[Instagram] Failed to get IG business account:', e.response?.data?.error || e.message)
    return null
  }
}

// ─── Reels / Media ───────────────────────────────────────

export async function fetchMedia(): Promise<any[]> {
  const token = bestToken()
  if (!token) return []

  // If we have Graph API token, use it to fetch reels via IG user
  if (graphToken) {
    try {
      const igId = await getIgBusinessAccountId(graphToken)
      if (igId) {
        const r = await graphApi(graphToken).get(`/${igId}/media`, {
          params: {
            fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',
            limit: 25,
          },
        })
        return (r.data?.data || []).filter((m: any) => m.media_type === 'REELS' || m.media_type === 'VIDEO')
      }
    } catch {
      // fall through to Basic Display
    }
  }

  // Fallback: Basic Display
  const envToken = process.env.IG_ACCESS_TOKEN
  if (envToken) {
    try {
      const r = await axios.get(`${BASIC_DISPLAY_API}/me/media`, {
        params: {
          access_token: envToken,
          fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',
          limit: 25,
        },
      })
      return (r.data?.data || []).filter((m: any) => m.media_type === 'VIDEO')
    } catch {
      return []
    }
  }

  return []
}
