import axios from 'axios'
import { bestToken, getFacebookPages } from '../services/instagram'

const GRAPH_API = 'https://graph.facebook.com/v21.0'

interface Automation {
  id: string
  keyword: string
  commentReply: string
  dmMessage: string
  status: boolean
  instagramMediaId: string | null
}

const automations: Automation[] = []
let pollingInterval: ReturnType<typeof setInterval> | null = null
let igUserId: string | null = null

export function getAutomations(): Automation[] {
  return automations
}

export function addAutomation(a: Automation) {
  automations.push(a)
}

export function removeAutomation(id: string) {
  const idx = automations.findIndex((a) => a.id === id)
  if (idx !== -1) automations.splice(idx, 1)
}

export function updateAutomation(id: string, updates: Partial<Automation>) {
  const a = automations.find((a) => a.id === id)
  if (a) Object.assign(a, updates)
}

async function getIgUserId(): Promise<string | null> {
  const token = bestToken()
  if (!token) return null
  try {
    const pages = await getFacebookPages(token)
    for (const page of pages) {
      if (page.instagram_business_account?.id) return page.instagram_business_account.id
    }
  } catch {}
  return null
}

async function getComments(mediaId: string, token: string): Promise<any[]> {
  try {
    const r = await axios.get(`${GRAPH_API}/${mediaId}/comments`, {
      params: { access_token: token, fields: 'id,text,username,timestamp' },
    })
    return r.data?.data || []
  } catch {
    return []
  }
}

async function replyToComment(commentId: string, message: string, token: string): Promise<boolean> {
  try {
    await axios.post(`${GRAPH_API}/${commentId}/replies`, null, {
      params: { access_token: token, message },
    })
    return true
  } catch {
    return false
  }
}

async function sendDM(igUserId: string, recipientId: string, message: string, token: string): Promise<boolean> {
  try {
    await axios.post(`${GRAPH_API}/${igUserId}/messages`, {
      recipient: { id: recipientId },
      message: { text: message },
    }, {
      params: { access_token: token },
    })
    return true
  } catch (e: any) {
    console.log(`[Engine] DM failed: ${e.response?.data?.error?.message || e.message}`)
    return false
  }
}

const repliedComments = new Set<string>()

// Called by webhook when a real-time comment arrives
export async function processComment(comment: { id: string, text: string, username: string, media_id: string, fromId?: string }): Promise<void> {
  const token = bestToken()
  if (!token) return
  if (repliedComments.has(comment.id)) return
  if (comment.username === 'buildwithapexx') return

  if (!igUserId) igUserId = await getIgUserId()
  if (!igUserId) return

  const activeRules = automations.filter(
    (a) => a.status && (!a.instagramMediaId || a.instagramMediaId === comment.media_id)
  )

  for (const rule of activeRules) {
    if (comment.text.toLowerCase().includes(rule.keyword.toLowerCase())) {
      if (rule.commentReply) {
        const ok = await replyToComment(comment.id, rule.commentReply, token)
        if (ok) {
          repliedComments.add(comment.id)
          console.log(`[Engine] Webhook reply to comment ${comment.id}: "${rule.commentReply}"`)
          // Send DM after reply if configured
          if (rule.dmMessage && comment.fromId) {
            const dmOk = await sendDM(igUserId, comment.fromId, rule.dmMessage, token)
            if (dmOk) console.log(`[Engine] DM sent to ${comment.fromId}`)
          }
        }
      }
    }
  }
}

async function poll() {
  const token = bestToken()
  if (!token) return

  if (!igUserId) {
    igUserId = await getIgUserId()
    if (!igUserId) return
  }

  try {
    const r = await axios.get(`${GRAPH_API}/${igUserId}/media`, {
      params: { access_token: token, fields: 'id', limit: 10 },
    })
    const mediaList = r.data?.data || []

    for (const media of mediaList) {
      const activeRules = automations.filter(
        (a) => a.status && (!a.instagramMediaId || a.instagramMediaId === media.id)
      )
      if (activeRules.length === 0) continue

      const comments = await getComments(media.id, token)
      for (const comment of comments) {
        if (repliedComments.has(comment.id)) continue
        if (comment.username === 'buildwithapexx') continue

        for (const rule of activeRules) {
          if (comment.text.toLowerCase().includes(rule.keyword.toLowerCase())) {
            if (rule.commentReply) {
              const ok = await replyToComment(comment.id, rule.commentReply, token)
              if (ok) {
                repliedComments.add(comment.id)
                console.log(`[Engine] Replied to comment ${comment.id} on media ${media.id} with "${rule.commentReply}"`)
                // Send DM after reply if configured
                if (rule.dmMessage) {
                  const dmOk = await sendDM(igUserId, comment.from?.id || comment.id, rule.dmMessage, token)
                  if (dmOk) console.log(`[Engine] DM sent to ${comment.from?.id}`)
                }
              }
            }
          }
        }
      }
    }
  } catch {}
}

export function startPolling(intervalMs = 10000) {
  if (pollingInterval) return
  console.log(`[Engine] Starting polling every ${intervalMs / 1000}s`)
  poll()
  pollingInterval = setInterval(poll, intervalMs)
}

export function stopPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval)
    pollingInterval = null
    console.log('[Engine] Polling stopped')
  }
}
