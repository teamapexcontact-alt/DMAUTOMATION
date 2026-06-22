import { Request, Response } from 'express'
import { config } from '../config'
import { insertWebhookEvent } from '../services/supabase'
import { processComment } from '../automation-engine'

export function handleWebhookVerify(req: Request, res: Response): void {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (mode === 'subscribe' && token === config.webhook.verifyToken) {
    console.log('[Webhook] Verification successful')
    res.status(200).send(challenge)
  } else {
    console.warn('[Webhook] Verification failed — mode:', mode, 'token:', token)
    res.sendStatus(403)
  }
}

export async function handleWebhookEvent(req: Request, res: Response): Promise<void> {
  const body = req.body

  console.log('')
  console.log('═══════════════════════════════════════════')
  console.log('[Webhook] RAW EVENT RECEIVED')
  console.log('───────────────────────────────────────────')
  console.log(JSON.stringify(body, null, 2))
  console.log('═══════════════════════════════════════════')
  console.log('')

  await insertWebhookEvent(body).catch((err) =>
    console.error('[Webhook] Failed to store event:', err)
  )

  const entries = body?.entry
  if (!entries || !Array.isArray(entries)) {
    console.log('[Webhook] No entries in payload — acknowledged')
    res.sendStatus(200)
    return
  }

  for (const entry of entries) {
    const changes = entry.changes
    if (!changes || !Array.isArray(changes)) continue

    for (const change of changes) {
      if (change.field === 'comments') {
        const v = change.value
        console.log('')
        console.log('✦ COMMENT EVENT DETECTED ✦')
        console.log(`  Comment ID : ${v.id}`)
        console.log(`  Media ID   : ${v.media_id}`)
        console.log(`  Text       : "${v.text}"`)
        console.log(`  From       : ${v.from?.username} (${v.from?.id})`)
        console.log(`  Timestamp  : ${v.timestamp}`)
        console.log(`  Link       : ${v.permalink || 'N/A'}`)
        console.log('')

        // Process through automation engine
        processComment({
          id: v.id,
          text: v.text || '',
          username: v.from?.username || '',
          media_id: v.media_id,
          fromId: v.from?.id,
        })
      } else {
        console.log(`[Webhook] Non-comment event field: ${change.field}`)
      }
    }
  }

  res.sendStatus(200)
}
