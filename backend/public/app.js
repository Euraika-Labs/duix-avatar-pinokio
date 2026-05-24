const API_BASE = window.location.origin;
const STORE_KEY = "euraika-avatar-studio";

const state = loadState();
let apiAvailable = false;

const elements = {
  activityLog: document.querySelector("#activityLog"),
  healthGrid: document.querySelector("#healthGrid"),
  recordList: document.querySelector("#recordList"),
  runtimeStatus: document.querySelector("#runtimeStatus"),
  privacyDot: document.querySelector("#privacyDot")
};

const collections = {
  projects: [],
  assets: [],
  consentRecords: [],
  avatars: [],
  voices: [],
  renders: []
};

Object.assign(collections, state);

document.querySelector("#refreshHealth").addEventListener("click", refreshHealth);
document.querySelector("#reloadRecords").addEventListener("click", loadRemoteRecords);
document.querySelector("#clearActivity").addEventListener("click", () => {
  elements.activityLog.innerHTML = "";
});

bindForm("#projectForm", async (form) => {
  const payload = {
    name: value(form, "projectName"),
    script: value(form, "projectScript")
  };
  const project = await createResource("/v1/projects", payload, "projects", "project");
  setInput("#renderProjectId", project.id);
  setInput("#projectName", "");
  setInput("#projectScript", "");
});

bindForm("#assetForm", async (form) => {
  const payload = {
    source_path: value(form, "assetPath"),
    asset_type: value(form, "assetType"),
    copy_into_workspace: true,
    rights_confirmed: form.rightsConfirmed.checked
  };
  if (!payload.rights_confirmed) {
    throw new Error("Rights confirmation is required before importing an asset.");
  }
  const asset = await createResource("/v1/assets/import", payload, "assets", "asset");
  if (payload.asset_type === "avatar_video") setInput("#avatarAssetId", asset.id);
  if (payload.asset_type === "voice_audio") setInput("#voiceAssetId", asset.id);
  setInput("#assetPath", "");
  form.rightsConfirmed.checked = false;
});

bindForm("#consentForm", async (form) => {
  const payload = {
    subject_name: value(form, "subjectName"),
    subject_role: value(form, "subjectRole"),
    consent_type: value(form, "consentType"),
    permitted_uses: value(form, "permittedUses"),
    source_media_hash: value(form, "sourceHash")
  };
  const consent = await createResource("/v1/consent-records", payload, "consentRecords", "consent record");
  setInput("#avatarConsentId", consent.id);
  setInput("#voiceConsentId", consent.id);
});

bindForm("#avatarForm", async (form) => {
  const payload = {
    display_name: value(form, "avatarName"),
    source_asset_id: value(form, "avatarAssetId"),
    consent_record_id: value(form, "avatarConsentId")
  };
  const avatar = await createResource("/v1/avatars", payload, "avatars", "avatar");
  setInput("#renderAvatarId", avatar.id);
});

bindForm("#voiceForm", async (form) => {
  const payload = {
    display_name: value(form, "voiceName"),
    reference_asset_id: value(form, "voiceAssetId"),
    language: value(form, "voiceLanguage"),
    consent_record_id: value(form, "voiceConsentId"),
    preprocess_now: false
  };
  const voice = await createResource("/v1/voices", payload, "voices", "voice");
  if (voice.id) setInput("#renderVoiceId", voice.id);
});

bindForm("#renderForm", async (form) => {
  const payload = {
    project_id: value(form, "renderProjectId"),
    avatar_id: value(form, "renderAvatarId"),
    voice_id: value(form, "renderVoiceId") || undefined,
    script: value(form, "renderScript") || undefined,
    disclosure: {
      ai_generated: true,
      visible_label: form.visibleLabel.checked,
      metadata_label: form.metadataLabel.checked
    },
    output: {
      format: "mp4",
      captions: value(form, "captions")
    }
  };
  await createResource("/v1/renders", payload, "renders", "render job");
});

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
  });
});

renderRecords();
refreshHealth();
loadRemoteRecords();

function bindForm(selector, handler) {
  document.querySelector(selector).addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button[type='submit']");
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "Working...";
    try {
      await handler(event.currentTarget);
    } catch (error) {
      logActivity("Needs attention", error.message);
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}

async function refreshHealth() {
  try {
    const health = await apiGet("/v1/health");
    apiAvailable = true;
    setRuntime(health.status, `Runtime ${health.status}`);
    renderHealth(health.services);
    logActivity("Runtime", `Connected to local API at ${API_BASE}.`);
  } catch (error) {
    apiAvailable = false;
    setRuntime("degraded", "Offline draft mode");
    renderHealth({
      voice: { status: "unknown", message: "Waiting for local API" },
      asr: { status: "unknown", message: "Waiting for local API" },
      video: { status: "unknown", message: "Waiting for local API" },
      docker: { status: "unknown", message: "Waiting for local API" }
    });
  }
}

async function loadRemoteRecords() {
  await refreshHealth();
  if (!apiAvailable) {
    renderRecords();
    logActivity("Records", "Using browser storage because the local API is unavailable.");
    return;
  }

  await Promise.all([
    hydrateCollection("/v1/projects", "projects"),
    hydrateCollection("/v1/avatars", "avatars"),
    hydrateCollection("/v1/voices", "voices")
  ]);
  renderRecords();
}

async function hydrateCollection(path, key) {
  try {
    const data = await apiGet(path);
    collections[key] = Array.isArray(data.items) ? data.items : [];
    saveState();
  } catch (error) {
    logActivity("Sync warning", `${path} could not be loaded.`);
  }
}

async function createResource(path, payload, collection, label) {
  let resource;
  if (apiAvailable) {
    try {
      resource = await apiPost(path, payload);
      logActivity("Saved", `Created ${label} through ${path}.`);
    } catch (error) {
      logActivity("API fallback", `${label} saved locally after API error: ${error.message}`);
    }
  }

  if (!resource) {
    resource = localResource(collection, payload);
    logActivity("Draft saved", `Created local ${label} in browser storage.`);
  }

  collections[collection].unshift(resource);
  saveState();
  renderRecords();
  return resource;
}

async function apiGet(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/json" }
  });
  return parseResponse(response);
}

async function apiPost(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(removeEmpty(body))
  });
  return parseResponse(response);
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `${response.status} ${response.statusText}`);
  }
  return data;
}

function localResource(collection, payload) {
  const singular = {
    projects: "project",
    assets: "asset",
    consentRecords: "consent",
    avatars: "avatar",
    voices: "voice",
    renders: "render"
  }[collection];
  const now = new Date().toISOString();
  const resource = {
    ...payload,
    id: `${singular}_${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`,
    created_at: now,
    updated_at: now
  };
  if (collection === "assets") {
    resource.host_path = payload.source_path;
    resource.source_hash = `local:${hashText(payload.source_path)}`;
  }
  if (collection === "consentRecords") resource.status = "active";
  if (collection === "renders") resource.status = "queued";
  return resource;
}

function renderHealth(services) {
  elements.healthGrid.innerHTML = Object.entries(services).map(([name, service]) => `
    <div class="service-row">
      <strong>${escapeHtml(labelize(name))}</strong>
      <span class="service-status ${escapeHtml(service.status || "unknown")}">${escapeHtml(service.status || "unknown")}</span>
      <span>${escapeHtml(service.message || service.url || "Local service")}</span>
    </div>
  `).join("");
}

function renderRecords() {
  const rows = [
    ...summaryRows("Projects", collections.projects, "name"),
    ...summaryRows("Assets", collections.assets, "asset_type"),
    ...summaryRows("Consent", collections.consentRecords, "subject_name"),
    ...summaryRows("Avatars", collections.avatars, "display_name"),
    ...summaryRows("Voices", collections.voices, "display_name"),
    ...summaryRows("Renders", collections.renders, "status")
  ];

  elements.recordList.innerHTML = rows.length ? rows.join("") : `
    <div class="record-item">
      <header><strong>No local records yet</strong></header>
      <span>Create a project, import an approved asset, then save consent before profiles or renders.</span>
    </div>
  `;
}

function summaryRows(title, items, labelKey) {
  return items.slice(0, 4).map((item) => `
    <article class="record-item">
      <header>
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(item[labelKey] || "Draft")}</span>
      </header>
      <code>${escapeHtml(item.id || "pending")}</code>
    </article>
  `);
}

function setRuntime(status, text) {
  elements.runtimeStatus.className = `runtime-pill ${status}`;
  elements.runtimeStatus.textContent = text;
  elements.privacyDot.style.background = status === "healthy" ? "var(--green)" : "var(--amber)";
}

function logActivity(title, message) {
  const item = document.createElement("li");
  item.innerHTML = `<strong>${escapeHtml(title)}</strong><br>${escapeHtml(message)}`;
  elements.activityLog.prepend(item);
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(collections));
}

function value(form, name) {
  return form[name].value.trim();
}

function setInput(selector, nextValue) {
  document.querySelector(selector).value = nextValue;
}

function removeEmpty(valueToClean) {
  return Object.fromEntries(Object.entries(valueToClean).filter(([, val]) => val !== "" && val !== undefined));
}

function hashText(text) {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) - hash) + text.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

function labelize(text) {
  return text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[character]));
}
