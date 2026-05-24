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
          DUIX_AVATAR_DATA_DIR: path.resolve(__dirname, "data")
        },
        path: "app",
        message: "npm run start"
      }
    }
  ]
}
