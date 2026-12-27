import { app } from './app.ts'
import { completeForgottenJobs } from './services/jobs.ts'

const PORT = Number(process.env.API_PORT ?? 4000)
const ONE_HOUR = 60 * 60 * 1000

completeForgottenJobs()
setInterval(completeForgottenJobs, ONE_HOUR)

app.listen(PORT, (error) => {
  if (error) throw error
  console.log(`API running on http://localhost:${PORT}`)
})
