import { Router, Request, Response } from 'express'
import { supabase } from '../services/supabase'

const router = Router()

router.get('/', async (_req: Request, res: Response) => {
  if (!supabase) {
    res.json({ logs: [] })
    return
  }

  const { data, error } = await supabase
    .from('logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    res.status(500).json({ error: error.message })
    return
  }

  res.json({ logs: data || [] })
})

export default router
