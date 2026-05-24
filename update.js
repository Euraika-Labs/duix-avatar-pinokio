module.exports = {
  requires: {
    bundle: "ai"
  },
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
        message: "node scripts/ensure-repo.js --update"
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
        path: "app",
        message: [
          "npm install",
          "npm run build"
        ]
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
        message: "node scripts/docker-compose.js pull"
      }
    }
  ]
}
