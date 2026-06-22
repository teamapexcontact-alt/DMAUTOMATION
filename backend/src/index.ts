require('dotenv').config()

import app from './app'
import { config } from './config'

const url = config.baseUrl || `http://localhost:${config.port}`

console.log('')
console.log('╔══════════════════════════════════════╗')
console.log(`║  Server  : ${`${url}`.padEnd(36)}║`)
console.log(`║  Health  : ${`${url}/health`.padEnd(36)}║`)
console.log(`║  Webhook : ${`${url}/webhook`.padEnd(36)}║`)
if (config.baseUrl) console.log(`║  🌐 PRODUCTION MODE                        ║`)
console.log('╚══════════════════════════════════════╝')
console.log('')

const hasToken = !!process.env.IG_ACCESS_TOKEN
console.log(`IG_ACCESS_TOKEN: ${hasToken ? '✓ loaded' : '✗ missing (add to .env)'}`)

app.listen(config.port, () => {
  console.log(`Listening on port ${config.port}`)
})
