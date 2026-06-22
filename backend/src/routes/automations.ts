import { Router, Request, Response } from 'express'
import { supabase } from '../services/supabase'
import { getAutomations, addAutomation, removeAutomation, updateAutomation } from '../automation-engine'

const router = Router()

let idCounter = 1

router.get('/', async (_req: Request, res: Response) => {
  if (supabase) {
    const { data, error } = await supabase
      .from('automations')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) {
      res.status(500).json({ error: error.message })
      return
    }
    res.json({ automations: data || [] })
    return
  }

  res.json({ automations: getAutomations() })
})

router.post('/', async (req: Request, res: Response) => {
  const { keyword, comment_reply, dm_message, instagram_media_id, status } = req.body
  if (!keyword) {
    res.status(400).json({ error: 'Missing required field: keyword' })
    return
  }

  if (supabase) {
    const { data, error } = await supabase
      .from('automations')
      .insert({
        keyword,
        comment_reply: comment_reply || '',
        dm_message: dm_message || '',
        instagram_media_id: instagram_media_id || null,
        status: status !== undefined ? status : true,
      })
      .select()
      .single()
    if (error) {
      res.status(500).json({ error: error.message })
      return
    }
    res.status(201).json({ automation: data })
    return
  }

  const id = String(idCounter++)
  const automation = {
    id,
    keyword,
    commentReply: comment_reply || '',
    dmMessage: dm_message || '',
    instagramMediaId: instagram_media_id || null,
    status: status !== undefined ? status : true,
  }
  addAutomation(automation)
  res.status(201).json({ automation })
})

router.put('/:id', async (req: Request, res: Response) => {
  const { id } = req.params
  const updates: Record<string, any> = {}
  for (const field of ['keyword', 'comment_reply', 'dm_message', 'status']) {
    if (req.body[field] !== undefined) updates[field] = req.body[field]
  }
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No fields to update' })
    return
  }

  if (supabase) {
    const { data, error } = await supabase
      .from('automations')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    if (error) {
      res.status(500).json({ error: error.message })
      return
    }
    res.json({ automation: data })
    return
  }

  const mapped: Record<string, string | boolean | null> = {}
  if (updates.keyword !== undefined) mapped.keyword = updates.keyword
  if (updates.comment_reply !== undefined) mapped.commentReply = updates.comment_reply
  if (updates.dm_message !== undefined) mapped.dmMessage = updates.dm_message
  if (updates.status !== undefined) mapped.status = updates.status
  updateAutomation(id, mapped as any)
  res.json({ automation: getAutomations().find((a) => a.id === id) })
})

router.delete('/:id', async (req: Request, res: Response) => {
  if (supabase) {
    const { error } = await supabase
      .from('automations')
      .delete()
      .eq('id', req.params.id)
    if (error) {
      res.status(500).json({ error: error.message })
      return
    }
    res.json({ success: true })
    return
  }

  removeAutomation(req.params.id)
  res.json({ success: true })
})

export default router
