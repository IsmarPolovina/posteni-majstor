import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { errorHandler, notFound } from './errors.ts'
import { authRoutes } from './routes/auth.ts'
import { buildingRoutes } from './routes/building.ts'
import { dashboardRoutes } from './routes/dashboard.ts'
import { handymanRoutes } from './routes/handymen.ts'
import { jobExtraRoutes } from './routes/jobExtras.ts'
import { jobRoutes } from './routes/jobs.ts'
import { photoRoutes } from './routes/photos.ts'
import { reminderRoutes } from './routes/reminders.ts'
import { priceRoutes, reviewRoutes } from './routes/reviews.ts'
import { savedRoutes } from './routes/saved.ts'
import { statsRoutes } from './routes/stats.ts'
import { workRoutes } from './routes/work.ts'

export const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '50kb' }))

app.use('/api/auth', authRoutes)
app.use('/api/handymen', handymanRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/jobs', jobExtraRoutes)
app.use('/api/building', buildingRoutes)
app.use('/api/reminders', reminderRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/prices', priceRoutes)
app.use('/api/stats', statsRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/saved', savedRoutes)
app.use('/api/work', workRoutes)
app.use('/api', photoRoutes)
app.use('/api', notFound)

// After "npm run build" the same server also delivers the React app.
const clientBuild = join(import.meta.dirname, '..', 'client', 'dist')
if (existsSync(clientBuild)) app.use(express.static(clientBuild))

app.use(errorHandler)
