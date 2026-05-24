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
        message: "node scripts/write-compose-override.js"
      }
    },
    {
      method: "shell.run",
      params: {
        path: "app/deploy",
        message: [
          "docker compose -f {{platform === 'win32' ? 'docker-compose.yml' : 'docker-compose-linux.yml'}} -f docker-compose.pinokio.yml up -d",
          "docker compose -f {{platform === 'win32' ? 'docker-compose.yml' : 'docker-compose-linux.yml'}} -f docker-compose.pinokio.yml ps"
        ]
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
        path: "app",
        message: "npm run start"
      }
    }
  ]
}
