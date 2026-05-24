module.exports = {
  run: [
    {
      method: "shell.run",
      params: {
        message: "node scripts/docker-compose.js down"
      }
    },
    {
      method: "fs.rm",
      params: {
        path: "app"
      }
    }
  ]
}
