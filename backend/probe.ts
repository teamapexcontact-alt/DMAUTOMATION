import axios from 'axios'

const TOKEN = 'IGAAkb0XXovJJBZAFktMXQ2bnB3eGdhcHVraUNSdGk5S1dqNWNjaDZAIV3V4LXVNc090TnZA6WDloRlMzTG5kc1NUc1pacmljdm51ZATQ5RFRVSEZAyb2tfTnJGSW5BOS15dDhreC1uVlF1TDgyMUdsZAHpGVU1vYkJtSWJjOEtFeGRFQQZDZD'
const IG_ID = '27623786133901243'

async function run() {
  console.log('=== Test B: GET graph.facebook.com/v23.0/me/accounts ===')
  try {
    const r = await axios.get('https://graph.facebook.com/v23.0/me/accounts', { params: { access_token: TOKEN } })
    console.log('STATUS:', r.status)
    console.log('RAW:', JSON.stringify(r.data, null, 2))
  } catch (e: any) {
    console.log('STATUS:', e.response?.status)
    console.log('ERROR:', JSON.stringify(e.response?.data?.error, null, 2))
  }

  console.log('\n=== Test C: GET graph.facebook.com/v23.0/' + IG_ID + ' ===')
  try {
    const r = await axios.get(`https://graph.facebook.com/v23.0/${IG_ID}`, {
      params: { access_token: TOKEN, fields: 'id,username,account_type,media_count' },
    })
    console.log('STATUS:', r.status)
    console.log('RAW:', JSON.stringify(r.data, null, 2))
  } catch (e: any) {
    console.log('STATUS:', e.response?.status)
    console.log('ERROR:', JSON.stringify(e.response?.data?.error, null, 2))
  }
}

run()
