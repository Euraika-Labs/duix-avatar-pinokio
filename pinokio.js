module.exports = {
  version: "7.0",
  title: "Euraika Avatar Studio",
  description: "Local-first AI avatar video studio powered by Duix Avatar services.",
  icon: "icon.svg",
  menu: async (kernel, info) => {
    const installed = info.exists("app/node_modules") && info.exists("app/out")
    const running = {
      install: info.running("install.js"),
      start: info.running("start.js"),
      studio: info.running("studio.js"),
      update: info.running("update.js"),
      reset: info.running("reset.js")
    }

    if (running.install) {
      return [{
        default: true,
        icon: "fa-solid fa-plug",
        text: "Installing",
        href: "install.js"
      }]
    }

    if (running.update) {
      return [{
        default: true,
        icon: "fa-solid fa-arrows-rotate",
        text: "Updating",
        href: "update.js"
      }]
    }

    if (running.reset) {
      return [{
        default: true,
        icon: "fa-solid fa-broom",
        text: "Resetting",
        href: "reset.js"
      }]
    }

    if (!installed) {
      return [{
        default: true,
        icon: "fa-solid fa-plug",
        text: "Install",
        href: "install.js"
      }]
    }

    if (running.studio) {
      const local = info.local("studio.js")
      if (local && (local.url || local.studioUrl)) {
        const studioUrl = local.url || local.studioUrl
        return [{
          default: true,
          icon: "fa-solid fa-clapperboard",
          text: "Open Studio",
          href: studioUrl
        }, {
          icon: "fa-solid fa-terminal",
          text: "Studio Terminal",
          href: "studio.js"
        }, {
          icon: "fa-solid fa-video",
          text: "Video API",
          href: "http://127.0.0.1:8383"
        }, {
          icon: "fa-solid fa-microphone-lines",
          text: "Voice API",
          href: "http://127.0.0.1:18180"
        }]
      }

      return [{
        default: true,
        icon: "fa-solid fa-terminal",
        text: "Studio Terminal",
        href: "studio.js"
      }]
    }

    if (running.start) {
      return [{
        default: true,
        icon: "fa-solid fa-terminal",
        text: "Client Terminal",
        href: "start.js"
      }, {
        icon: "fa-solid fa-video",
        text: "Video API",
        href: "http://127.0.0.1:8383"
      }, {
        icon: "fa-solid fa-microphone-lines",
        text: "Voice API",
        href: "http://127.0.0.1:18180"
      }]
    }

    return [{
      default: true,
      icon: "fa-solid fa-clapperboard",
      text: "Start Studio",
      href: "studio.js"
    }, {
      icon: "fa-solid fa-power-off",
      text: "Start Duix Client",
      href: "start.js"
    }, {
      icon: "fa-solid fa-arrows-rotate",
      text: "Update",
      href: "update.js"
    }, {
      icon: "fa-solid fa-plug",
      text: "Reinstall",
      href: "install.js"
    }, {
      icon: "fa-solid fa-broom",
      text: "Reset App",
      href: "reset.js"
    }]
  }
}
