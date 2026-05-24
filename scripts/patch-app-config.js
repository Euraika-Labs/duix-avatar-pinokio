const fs = require("fs")
const path = require("path")

const root = path.resolve(__dirname, "..")
const appRoot = path.join(root, "app")
const configPath = path.join(root, "app", "src", "main", "config", "config.js")

if (!fs.existsSync(configPath)) {
  console.error("Missing app/src/main/config/config.js. Run Install first so the Duix Avatar repository is cloned.")
  process.exit(1)
}

function appPath(relPath) {
  return path.join(appRoot, ...relPath.split("/"))
}

function readAppFile(relPath) {
  const fullPath = appPath(relPath)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing ${relPath}. The upstream Duix Avatar layout may have changed.`)
  }
  return fs.readFileSync(fullPath, "utf8")
}

function writeAppFile(relPath, content) {
  fs.writeFileSync(appPath(relPath), content)
}

function replaceInAppFile(relPath, replacements) {
  let content = readAppFile(relPath)
  let changed = false

  for (const replacement of replacements) {
    const from = replacement.from
    const to = replacement.to
    const before = content

    if (from instanceof RegExp) {
      content = content.replace(from, to)
    } else if (content.includes(from)) {
      content = content.split(from).join(to)
    }

    if (content !== before) {
      changed = true
    }
  }

  if (changed) {
    writeAppFile(relPath, content)
  }
}

function forceEnglishStartup() {
  const relPath = "src/renderer/src/App.vue"
  const content = readAppFile(relPath)
  if (content.includes("const language = 'en'\n  localStorage.setItem('language', language)")) {
    return
  }

  const patchedContent = content.replace(
    /  const language = localStorage\.getItem\('language'\)\r?\n  if \(language && language !== 'null'\) \{\r?\n    locale\.value = language\r?\n    home\.setLanguage\(language\)\r?\n  \} else \{\r?\n    locale\.value = 'zh'\r?\n    home\.setLanguage\('zh'\)\r?\n  \}/,
    "  const language = 'en'\n  localStorage.setItem('language', language)\n  locale.value = language\n  home.setLanguage(language)"
  )

  if (patchedContent === content) {
    throw new Error("Could not patch the Duix Avatar startup language default.")
  }

  writeAppFile(relPath, patchedContent)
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

forceEnglishStartup()

replaceInAppFile("src/renderer/src/stores/home.js", [
  { from: "language: 'zh'", to: "language: 'en'" }
])

writeAppFile(
  "src/renderer/src/i18n/config/zh.js",
  `import { commonEn } from '../components/common.js'

const messages = {
  common: commonEn
}

export default messages
`
)

replaceInAppFile("src/renderer/src/components/AppHeader.vue", [
  { from: "\u7528\u6237\u534f\u8bae", to: "User Agreement" },
  { from: "\u6253\u5f00\u65e5\u5fd7", to: "Open Log" },
  { from: "\u8bed\u8a00\u5207\u6362", to: "Language switch" },
  { from: "\u4e2d\u6587", to: "Chinese" },
  { from: "\u82f1\u6587", to: "English" },
  {
    from: /watch\(locale, \(\) => \{\r?\n([\s\S]*?)\r?\n\}\)/,
    to: "watch(locale, () => {\n$1\n}, { immediate: true })"
  }
])

replaceInAppFile("src/renderer/src/components/agreement.vue", [
  { from: "<template v-if=\"locale === 'zh'\">", to: "<template v-if=\"false\">" }
])

replaceInAppFile("src/renderer/src/components/model-create/ModelCreateView.vue", [
  { from: "\u8bf7\u8f93\u5165\u6a21\u7279\u540d\u79f0", to: "Please enter an avatar name" },
  { from: "\u8bf7\u4e0a\u4f20\u62cd\u6444\u597d\u7684\u539f\u59cb\u89c6\u9891", to: "Please upload the source video" },
  { from: "\u5236\u4f5c\u5931\u8d25~", to: "Creation failed." }
])

replaceInAppFile("src/renderer/src/components/model-create/ModalBoxGuide.vue", [
  { from: "locale.value === 'zh' ? ImageStand : ImageStandEn", to: "ImageStandEn" },
  { from: "locale.value === 'zh' ? ImageSit : ImageSitEn", to: "ImageSitEn" },
  { from: "\u7ad9\u59ff\u53c2\u8003", to: "Standing reference" },
  { from: "\u5750\u59ff\u53c2\u8003", to: "Seated reference" },
  { from: "\u591a\u5f20\u4eba\u8138", to: "Multiple faces" },
  { from: "\u9762\u90e8\u8fc7\u5927", to: "Face too large" },
  { from: "\u672a\u68c0\u6d4b\u5230\u4eba\u8138", to: "No face detected" },
  { from: "\u4e94\u5b98\u906e\u6321", to: "Facial features blocked" }
])

replaceInAppFile("src/renderer/src/stores/user.js", [
  { from: "\u767b\u5f55\u5931\u8d25", to: "Login failed" }
])

replaceInAppFile("src/renderer/src/views/home/components/myModelList.vue", [
  { from: ":global-config=\"locale === 'zh' ? globalZh : globalEn\"", to: ":global-config=\"globalEn\"" },
  { from: "\u8bad\u7ec3\u5931\u8d25", to: "Training failed" },
  { from: "\u672a\u68c0\u6d4b\u5230\u4eba\u8138", to: "No face detected" },
  { from: "\u77ed\u89c6\u9891", to: "Short video" },
  { from: "\u6700\u8fd1\u4f7f\u7528", to: "Recently used" },
  { from: "\u6781\u901f\u5b9a\u5236", to: "Fast customization" }
])

replaceInAppFile("src/renderer/src/views/home/components/worksList.vue", [
  { from: ":global-config=\"locale === 'zh' ? globalZh : globalEn\"", to: ":global-config=\"globalEn\"" }
])

replaceInAppFile("src/renderer/src/views/video-edit/VideoEditView.vue", [
  { from: "text=\"\u52a0\u8f7d\u4e2d...\"", to: "text=\"Loading...\"" },
  { from: "\u521d\u59cb\u5316\u89c6\u9891\u7f16\u8f91\u9875\u9762\u5931\u8d25", to: "Failed to initialize video edit page" },
  { from: "\u67e5\u8be2\u6a21\u7279\u5217\u8868\u5931\u8d25", to: "Failed to load avatar list" },
  { from: "\u5408\u6210\u89c6\u9891\u5931\u8d25", to: "Video synthesis failed" }
])

replaceInAppFile("src/renderer/src/components/menuLIst.vue", [
  { from: "\u8d26\u53f7", to: "Account" }
])

replaceInAppFile("src/renderer/src/views/account/index.vue", [
  { from: "\u8d26\u6237", to: "Account" }
])

replaceInAppFile("src/renderer/src/views/video-edit/header/HeaderView.vue", [
  { from: "\u4fdd\u5b58", to: "Save" }
])

replaceInAppFile("src/renderer/src/views/video-edit/edit/EditListener.vue", [
  { from: "\u672a\u627e\u5230\u97f3\u9891\u94fe\u63a5", to: "No audio link found" },
  { from: "\u672a\u547d\u540d", to: "Untitled" }
])

replaceInAppFile("src/renderer/src/views/video-edit/edit/EditText.vue", [
  { from: "\u8bf7\u9009\u62e9\u97f3\u8272", to: "Please select a voice" },
  { from: "\u6587\u672c\u8f6c\u97f3\u9891\u5931\u8d25", to: "Text-to-speech failed" },
  { from: "\u8bd5\u542c\u5931\u8d25", to: "Preview failed" }
])

replaceInAppFile("src/renderer/src/views/video-edit/edit/EditTextSpeaker.vue", [
  { from: "\u672a\u627e\u5230${speaker.name}\u7684\u97f3\u9891\u94fe\u63a5", to: "No audio link found for ${speaker.name}" },
  { from: "\u67e5\u8be2\u97f3\u8272\u5217\u8868\u5931\u8d25", to: "Failed to load voice list" }
])

console.log("Patched Duix Avatar for launcher data paths and an English-first UI.")
