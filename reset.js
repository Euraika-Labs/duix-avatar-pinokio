module.exports = {
  run: [
    {
      method: "shell.run",
      params: {
        path: "app/deploy",
        message: "docker compose -f {{platform === 'win32' ? 'docker-compose.yml' : 'docker-compose-linux.yml'}} -f docker-compose.pinokio.yml down"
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
