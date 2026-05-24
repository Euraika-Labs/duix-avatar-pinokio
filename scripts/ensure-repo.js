const { execFileSync } = require("child_process")
const fs = require("fs")
const path = require("path")

const root = path.resolve(__dirname, "..")
const appDir = path.join(root, "app")
const repo = "https://github.com/duixcom/Duix-Avatar.git"
const shouldUpdate = process.argv.includes("--update")

function run(command, args, cwd = root) {
  execFileSync(command, args, { cwd, stdio: "inherit" })
}

if (!fs.existsSync(appDir)) {
  run("git", ["clone", repo, "app"])
} else if (!fs.existsSync(path.join(appDir, ".git"))) {
  console.error("The app folder exists but is not a git checkout. Move it away or use Reset App first.")
  process.exit(1)
} else if (shouldUpdate) {
  run("git", ["pull", "--ff-only"], appDir)
} else {
  console.log("Duix Avatar source already exists in app/. Continuing with the existing checkout.")
}
