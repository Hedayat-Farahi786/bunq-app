import { Router } from 'express'
import { getProviderStatus } from '../providers/index.js'

export const healthRouter = Router()

healthRouter.get('/', async (req, res) => {
  const providers = await getProviderStatus()
  res.json({
    status:   'ok',
    uptime:   process.uptime(),
    env:      process.env.NODE_ENV,
    providers,
    timestamp: new Date().toISOString(),
  })
})
