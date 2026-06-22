require('dotenv').config()

import app from './app'
import { config } from './config'

console.log('')
console.log('╔══════════════════════════════════════╗')
console.log(`║  Server  : http://localhost:${config.port}        ║`)
console.log(`║  Health  : http://localhost:${config.port}/health  ║`)
console.log(`║  Webhook : http://localhost:${config.port}/webhook ║`)
console.log('╚══════════════════════════════════════╝')
console.log('')

const hasToken = !!process.env.IG_ACCESS_TOKEN
console.log(`IG_ACCESS_TOKEN: ${hasToken ? '✓ loaded' : '✗ missing (add to .env)'}`)

app.listen(config.port, () => {
  console.log(`Listening on port ${config.port}`)
})
