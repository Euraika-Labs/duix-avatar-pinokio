import { createApp } from '../backend/src/app.js'

const port = Number.parseInt(process.env.PORT || process.env.BACKEND_PORT || '8791', 10)
const host = process.env.HOST || '127.0.0.1'
const server = createApp()

server.listen(port, host, () => {
  const address = server.address()
  const actualPort = typeof address === 'object' && address ? address.port : port
  console.log(`Euraika Avatar Studio API listening on http://${host}:${actualPort}`)
})

function shutdown() {
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
