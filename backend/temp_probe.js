const axios = require('axios');

async function run() {
  const res = await axios.get('http://localhost:4000/api/debug/pages-temp');
  console.log(res.data);
}
run().catch(console.error);
