const { execFileSync } = require("child_process")

function run(command, args) {
  try {
    execFileSync(command, args, { stdio: "inherit" })
  } catch (error) {
    console.error("")
    console.error("Docker Desktop must be installed and running before using this launcher.")
    console.error("Duix Avatar also requires NVIDIA GPU support in Docker.")
    process.exit(error.status || 1)
  }
}

run("docker", ["version"])
run("docker", ["compose", "version"])
