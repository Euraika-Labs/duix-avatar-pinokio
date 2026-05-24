const path = require("path")

module.exports = {
  daemon: true,
  run: [
    {
      method: "shell.run",
      params: {
        message: "node scripts/check-docker.js"
      }
    },
    {
      method: "shell.run",
      params: {
        message: "node scripts/patch-app-config.js"
      }
    },
    {
      method: "shell.run",
      params: {
        message: "node scripts/write-compose-override.js"
      }
    },
    {
      method: "shell.run",
      params: {
        message: "node scripts/docker-compose.js up"
      }
    },
    {
      method: "local.set",
      params: {
        videoApi: "http://127.0.0.1:8383",
        voiceApi: "http://127.0.0.1:18180",
        asrApi: "http://127.0.0.1:10095"
      }
    },
    {
      method: "shell.run",
      params: {
        env: {
          HOST: "127.0.0.1",
          PORT: "{{port}}",
          BACKEND_DATA_ROOT: path.resolve(__dirname, "data", "studio"),
          DUIX_AVATAR_DATA_DIR: path.resolve(__dirname, "data"),
          DUIX_VOICE_URL: "http://127.0.0.1:18180",
          DUIX_ASR_URL: "http://127.0.0.1:10095",
          DUIX_VIDEO_URL: "http://127.0.0.1:8383"
        },
        message: "node scripts/run-studio-backend.mjs",
        on: [{
          event: "/(http:\\/\\/[0-9.:]+)/",
          done: true
        }]
      }
    },
    {
      method: "local.set",
      params: {
        url: "{{input.event[1]}}",
        studioUrl: "{{input.event[1]}}"
      }
    }
  ]
}
