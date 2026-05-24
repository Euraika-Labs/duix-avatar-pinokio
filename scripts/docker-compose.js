const { spawnSync } = require("child_process")
const fs = require("fs")
const path = require("path")

const root = path.resolve(__dirname, "..")
const deployDir = path.join(root, "app", "deploy")
const command = process.argv[2]

if (!["pull", "up", "down"].includes(command)) {
  console.error("Usage: node scripts/docker-compose.js <pull|up|down>")
  process.exit(1)
}

if (!fs.existsSync(deployDir)) {
  if (command === "down") {
    console.log("No app/deploy folder found; nothing to stop.")
    process.exit(0)
  }

  console.error("Missing app/deploy. Run Install first so the Duix Avatar repository is cloned.")
  process.exit(1)
}

const baseFile = process.platform === "win32" ? "docker-compose.yml" : "docker-compose-linux.yml"
const baseArgs = ["compose", "-f", baseFile, "-f", "docker-compose.pinokio.yml"]

function run(args) {
  const result = spawnSync("docker", args, {
    cwd: deployDir,
    stdio: "inherit",
    shell: false
  })

  if (result.error) {
    console.error(result.error.message)
    return 1
  }

  return typeof result.status === "number" ? result.status : 1
}

if (command === "pull") {
  const attempts = 3
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    console.log(`Docker Compose pull attempt ${attempt}/${attempts}`)
    const status = run([...baseArgs, "pull"])
    if (status === 0) {
      process.exit(0)
    }

    if (attempt < attempts) {
      console.log("Docker pull failed; retrying because large image downloads can be interrupted.")
    } else {
      process.exit(status)
    }
  }
}

if (command === "up") {
  const status = run([...baseArgs, "up", "-d"])
  if (status !== 0) {
    process.exit(status)
  }
  process.exit(run([...baseArgs, "ps"]))
}

process.exit(run([...baseArgs, "down"]))
