const fs = require("fs")
const path = require("path")

const root = path.resolve(__dirname, "..")
const configPath = path.join(root, "app", "src", "main", "config", "config.js")

if (!fs.existsSync(configPath)) {
  console.error("Missing app/src/main/config/config.js. Run Install first so the Duix Avatar repository is cloned.")
  process.exit(1)
}

const patched = `import path from 'path'
import os from 'os'

const isDev = process.env.NODE_ENV === 'development'
const isWin = process.platform === 'win32'
const dataRoot =
  process.env.DUIX_AVATAR_DATA_DIR ||
  (isWin ? path.join('D:', 'duix_avatar_data') : path.join(os.homedir(), 'duix_avatar_data'))

export const serviceUrl = {
  face2face: isDev ? 'http://192.168.4.204:8383/easy' : 'http://127.0.0.1:8383/easy',
  tts: isDev ? 'http://192.168.4.204:18180' : 'http://127.0.0.1:18180'
}

export const assetPath = {
  model: path.join(dataRoot, 'face2face', 'temp'),
  ttsProduct: path.join(dataRoot, 'face2face', 'temp'),
  ttsRoot: path.join(dataRoot, 'voice', 'data'),
  ttsTrain: path.join(dataRoot, 'voice', 'data', 'origin_audio')
}
`

fs.writeFileSync(configPath, patched)
console.log("Patched app/src/main/config/config.js to honor DUIX_AVATAR_DATA_DIR.")
