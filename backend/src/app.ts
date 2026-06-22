import express from 'express'
import cors from 'cors'
import './config'
import { handleWebhookVerify, handleWebhookEvent } from './webhook/handler'
import instagramRoutes from './routes/instagram'
import automationRoutes from './routes/automations'
import logRoutes from './routes/logs'
import { startPolling, processComment } from './automation-engine'
import { bestToken } from './services/instagram'

const app = express()

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:4000'],
  credentials: true,
}))

app.use(express.json())

app.get('/webhook', handleWebhookVerify)
app.post('/webhook', handleWebhookEvent)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.use('/api/instagram', instagramRoutes)
app.use('/api/automations', automationRoutes)
app.use('/api/logs', logRoutes)

// Serve dashboard frontend
app.use(express.static('public'))
app.get('/', (_req, res) => { res.sendFile('index.html', { root: 'public' }) })

// Start automation polling
startPolling()

// Test endpoint to simulate webhook comment
app.post('/api/test-webhook', (req, res) => {
  const { media_id, text, username, from_id } = req.body
  if (!media_id || !text) { res.status(400).json({ error: 'media_id and text required' }); return }
  processComment({ id: `test-${Date.now()}`, text, username: username || 'test_user', media_id, fromId: from_id })
  res.json({ success: true, message: 'Comment processed by engine' })
})

export default app
