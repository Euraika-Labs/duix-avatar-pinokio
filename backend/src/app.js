import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { JsonStore, defaultDataRoot } from './store.js';

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const ASSET_TYPES = new Set([
  'avatar_video',
  'voice_audio',
  'render_audio',
  'background_media',
  'consent_release'
]);
const SUBJECT_ROLES = new Set(['self', 'employee', 'contractor', 'licensed_talent']);
const CONSENT_TYPES = new Set(['voice', 'likeness', 'voice_and_likeness']);

export function createApp(options = {}) {
  const dataRoot = path.resolve(options.dataRoot ?? defaultDataRoot());
  const duixDataRoot = path.resolve(options.duixDataRoot ?? process.env.DUIX_AVATAR_DATA_DIR ?? path.resolve(process.cwd(), 'data'));
  const publicDir = path.resolve(options.publicDir ?? path.join(backendDir(), '..', 'public'));
  const serviceUrls = {
    voice: options.serviceUrls?.voice ?? process.env.DUIX_VOICE_URL ?? 'http://127.0.0.1:18180',
    asr: options.serviceUrls?.asr ?? process.env.DUIX_ASR_URL ?? 'http://127.0.0.1:10095',
    video: options.serviceUrls?.video ?? process.env.DUIX_VIDEO_URL ?? 'http://127.0.0.1:8383'
  };
  const dockerStatus = options.dockerStatus ?? process.env.DUIX_DOCKER_STATUS ?? 'unknown';
  const store = options.store ?? new JsonStore(dataRoot);

  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        return sendEmpty(res, 204);
      }

      await store.ready();
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const route = matchRoute(req.method, url.pathname);

      if (route) {
        const result = await route.handler({
          req,
          url,
          params: route.params,
          store,
          dataRoot,
          duixDataRoot,
          serviceUrls,
          dockerStatus
        });
        return sendJson(res, result.status ?? 200, result.body);
      }

      if ((req.method === 'GET' || req.method === 'HEAD') && !url.pathname.startsWith('/v1/')) {
        return serveStatic(res, url.pathname, publicDir, req.method === 'HEAD');
      }

      if (url.pathname.startsWith('/v1/')) {
        return sendJson(res, 404, { error: 'not_found' });
      }

      return serveStatic(res, '/index.html', publicDir, req.method === 'HEAD');
    } catch (error) {
      const status = error.statusCode ?? 500;
      const body = { error: error.code ?? 'internal_error' };
      if (error.details) body.details = error.details;
      if (status >= 500) body.details = { message: error.message };
      return sendJson(res, status, body);
    }
  });
}

function matchRoute(method, pathname) {
  const routes = [
    ['GET', /^\/v1\/health$/, getHealth],
    ['GET', /^\/v1\/projects$/, listProjects],
    ['POST', /^\/v1\/projects$/, createProject],
    ['GET', /^\/v1\/projects\/([^/]+)$/, getProject, ['projectId']],
    ['POST', /^\/v1\/assets\/import$/, importAsset],
    ['POST', /^\/v1\/consent-records$/, createConsentRecord],
    ['GET', /^\/v1\/avatars$/, listAvatars],
    ['POST', /^\/v1\/avatars$/, createAvatar],
    ['GET', /^\/v1\/voices$/, listVoices],
    ['POST', /^\/v1\/voices$/, createVoice],
    ['GET', /^\/v1\/jobs$/, listJobs],
    ['GET', /^\/v1\/jobs\/([^/]+)$/, getJob, ['jobId']],
    ['POST', /^\/v1\/renders$/, createRender],
    ['GET', /^\/v1\/renders\/([^/]+)$/, getRender, ['renderId']]
  ];

  for (const [routeMethod, pattern, handler, names = []] of routes) {
    const match = pathname.match(pattern);
    if (routeMethod === method && match) {
      const params = Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(match[index + 1])]));
      return { handler, params };
    }
  }

  return null;
}

async function getHealth({ dataRoot, duixDataRoot, serviceUrls, dockerStatus }) {
  const services = {
    voice: await serviceHealth(serviceUrls.voice),
    asr: await serviceHealth(serviceUrls.asr),
    video: await serviceHealth(serviceUrls.video),
    docker: { status: dockerStatus }
  };

  return {
    body: {
      status: runtimeStatus(services),
      data_root: dataRoot,
      duix_data_root: duixDataRoot,
      services
    }
  };
}

async function listProjects({ store }) {
  return { body: { items: await store.list('projects') } };
}

async function createProject({ req, store }) {
  const body = await readJson(req);
  requireString(body, 'name');
  const now = timestamp();
  const project = {
    id: makeId('project'),
    name: body.name,
    script: body.script ?? '',
    render_settings: body.render_settings ?? {},
    created_at: now,
    updated_at: now
  };
  copyOptional(body, project, ['selected_avatar_id', 'selected_voice_id']);
  await store.insert('projects', project);
  return { status: 201, body: project };
}

async function getProject({ params, store }) {
  return { body: await requireRecord(store, 'projects', params.projectId) };
}

async function importAsset({ req, store, dataRoot, duixDataRoot }) {
  const body = await readJson(req);
  requireString(body, 'source_path');
  requireString(body, 'asset_type');
  if (!ASSET_TYPES.has(body.asset_type)) throw httpError(400, 'invalid_asset_type');
  if (body.rights_confirmed !== true) throw httpError(400, 'rights_confirmation_required');

  if (body.project_id) await requireRecord(store, 'projects', body.project_id);

  const sourcePath = path.resolve(body.source_path);
  const sourceStat = await stat(sourcePath).catch(() => null);
  if (!sourceStat?.isFile()) throw httpError(400, 'source_asset_not_found');

  const sourceHash = await sha256File(sourcePath);
  const id = makeId('asset');
  const copyIntoWorkspace = body.copy_into_workspace !== false;
  let hostPath = sourcePath;
  let containerPath;

  if (copyIntoWorkspace) {
    const extension = path.extname(sourcePath);
    const assetDir = duixAssetDir(duixDataRoot, body.asset_type);
    await mkdir(assetDir, { recursive: true });
    hostPath = path.join(assetDir, `${id}${extension}`);
    await copyFile(sourcePath, hostPath);
  }
  containerPath = toDuixContainerPath(hostPath, duixDataRoot);

  const now = timestamp();
  const asset = {
    id,
    project_id: body.project_id,
    asset_type: body.asset_type,
    host_path: hostPath,
    container_path: containerPath,
    duix_path: toDuixServicePath(hostPath, duixDataRoot, body.asset_type),
    source_hash: sourceHash,
    created_at: now
  };
  await store.insert('assets', compact(asset));
  return { status: 201, body: compact(asset) };
}

async function createConsentRecord({ req, store }) {
  const body = await readJson(req);
  requireString(body, 'subject_name');
  requireString(body, 'consent_type');
  requireString(body, 'permitted_uses');
  requireString(body, 'source_media_hash');
  if (!CONSENT_TYPES.has(body.consent_type)) throw httpError(400, 'invalid_consent_type');
  if (body.subject_role && !SUBJECT_ROLES.has(body.subject_role)) throw httpError(400, 'invalid_subject_role');
  if (body.signed_release_asset_id) await requireRecord(store, 'assets', body.signed_release_asset_id);

  const record = compact({
    id: makeId('consent'),
    subject_name: body.subject_name,
    subject_role: body.subject_role,
    consent_type: body.consent_type,
    permitted_uses: body.permitted_uses,
    expires_at: body.expires_at,
    source_media_hash: body.source_media_hash,
    signed_release_asset_id: body.signed_release_asset_id,
    notes: body.notes,
    status: isExpired(body.expires_at) ? 'expired' : 'active',
    created_at: timestamp()
  });
  await store.insert('consentRecords', record);
  return { status: 201, body: record };
}

async function listAvatars({ store }) {
  return { body: { items: await store.list('avatars') } };
}

async function createAvatar({ req, store }) {
  const body = await readJson(req);
  requireString(body, 'display_name');
  requireString(body, 'source_asset_id');
  requireString(body, 'consent_record_id');
  const asset = await requireRecord(store, 'assets', body.source_asset_id);
  if (asset.asset_type !== 'avatar_video') throw httpError(400, 'avatar_requires_avatar_video_asset');
  const consent = await requireActiveConsent(store, body.consent_record_id, ['likeness', 'voice_and_likeness']);

  const avatar = compact({
    id: makeId('avatar'),
    display_name: body.display_name,
    source_asset_id: asset.id,
    consent_record_id: consent.id,
    thumbnail_path: body.thumbnail_path,
    duix_model_path: body.duix_model_path,
    notes: body.notes,
    created_at: timestamp()
  });
  await store.insert('avatars', avatar);
  return { status: 201, body: avatar };
}

async function listVoices({ store }) {
  return { body: { items: await store.list('voices') } };
}

async function createVoice({ req, store, serviceUrls }) {
  const body = await readJson(req);
  requireString(body, 'display_name');
  requireString(body, 'reference_asset_id');
  requireString(body, 'language');
  requireString(body, 'consent_record_id');
  const asset = await requireRecord(store, 'assets', body.reference_asset_id);
  if (asset.asset_type !== 'voice_audio') throw httpError(400, 'voice_requires_voice_audio_asset');
  const consent = await requireActiveConsent(store, body.consent_record_id, ['voice', 'voice_and_likeness']);

  const voice = compact({
    id: makeId('voice'),
    display_name: body.display_name,
    reference_asset_id: asset.id,
    language: body.language,
    reference_text: body.reference_text,
    consent_record_id: consent.id,
    duix_asr_audio_url: body.duix_asr_audio_url,
    duix_reference_audio_text: body.duix_reference_audio_text ?? body.reference_text,
    preprocess_status: body.duix_asr_audio_url ? 'ready' : 'not_started',
    created_at: timestamp()
  });
  await store.insert('voices', voice);

  if (body.preprocess_now === true) {
    const job = {
      id: makeId('job'),
      type: 'voice_preprocess',
      status: 'running',
      resource_type: 'voice',
      resource_id: voice.id,
      created_at: timestamp(),
      raw_diagnostics: { voice_id: voice.id, reference_asset_id: asset.id }
    };
    await store.insert('jobs', job);
    try {
      const result = await preprocessVoice(asset, body.language, serviceUrls);
      const patch = {
        preprocess_status: 'ready',
        duix_asr_audio_url: result.asr_format_audio_url,
        duix_reference_audio_text: result.reference_audio_text ?? body.reference_text,
        raw_diagnostics: { preprocess: result }
      };
      const updatedVoice = await store.patch('voices', voice.id, compact(patch));
      await store.patch('jobs', job.id, {
        status: 'succeeded',
        progress: 100,
        completed_at: timestamp(),
        raw_diagnostics: { ...job.raw_diagnostics, preprocess: result }
      });
      return { status: 201, body: updatedVoice };
    } catch (error) {
      const failedVoice = await store.patch('voices', voice.id, {
        preprocess_status: 'failed',
        raw_diagnostics: { preprocess_error: error.message }
      });
      await store.patch('jobs', job.id, {
        status: 'failed',
        error_message: error.message,
        completed_at: timestamp(),
        raw_diagnostics: { ...job.raw_diagnostics, error: error.message }
      });
      return { status: 201, body: failedVoice };
    }
  }

  return { status: 201, body: voice };
}

async function listJobs({ store }) {
  return { body: { items: await store.list('jobs') } };
}

async function getJob({ params, store }) {
  return { body: await requireRecord(store, 'jobs', params.jobId) };
}

async function createRender({ req, store, dataRoot, duixDataRoot, serviceUrls }) {
  const body = await readJson(req);
  requireString(body, 'project_id');
  requireString(body, 'avatar_id');
  if (body.disclosure?.ai_generated !== true) throw httpError(400, 'ai_disclosure_required');
  const project = await requireRecord(store, 'projects', body.project_id);
  const avatar = await requireRecord(store, 'avatars', body.avatar_id);
  const avatarAsset = await requireRecord(store, 'assets', avatar.source_asset_id);
  const voice = body.voice_id ? await requireRecord(store, 'voices', body.voice_id) : null;
  const audioAsset = body.audio_asset_id ? await requireRecord(store, 'assets', body.audio_asset_id) : null;
  const script = body.script || project.script;

  if (!audioAsset && (!voice || !script)) {
    throw httpError(400, 'render_requires_audio_asset_or_voice_and_script');
  }
  if (audioAsset && audioAsset.asset_type !== 'render_audio') {
    throw httpError(400, 'render_audio_asset_required');
  }
  if (audioAsset && !audioAsset.duix_path) {
    throw httpError(400, 'render_audio_asset_not_available_to_duix');
  }
  if (voice && !audioAsset && (!voice.duix_asr_audio_url || !voice.duix_reference_audio_text)) {
    throw httpError(400, 'voice_not_preprocessed');
  }
  if (!avatarAsset.duix_path) {
    throw httpError(400, 'avatar_asset_not_available_to_duix');
  }

  const id = makeId('render');
  const metadataPath = path.join(dataRoot, 'renders', id, 'metadata.json');
  const job = compact({
    id,
    project_id: project.id,
    avatar_id: avatar.id,
    voice_id: body.voice_id,
    status: 'queued',
    progress: 0,
    metadata_path: metadataPath,
    raw_diagnostics: {
      script_source: body.script ? 'request' : project.script ? 'project' : 'none',
      output: {
        format: body.output?.format ?? 'mp4',
        captions: body.output?.captions ?? 'sidecar_srt'
      },
      disclosure: {
        ai_generated: true,
        visible_label: body.disclosure.visible_label ?? false,
        metadata_label: body.disclosure.metadata_label ?? true
      }
    },
    created_at: timestamp()
  });
  await mkdir(path.dirname(metadataPath), { recursive: true });
  await writeFile(metadataPath, `${JSON.stringify(job.raw_diagnostics, null, 2)}\n`);
  await store.insert('renders', job);
  await store.insert('jobs', {
    id: job.id,
    type: 'render',
    status: job.status,
    created_at: job.created_at,
    raw_diagnostics: { render_id: job.id, project_id: project.id, avatar_id: avatar.id }
  });
  const submitted = await submitRenderIfReady({
    store,
    render: job,
    voice,
    audioAsset,
    avatarAsset,
    script,
    duixDataRoot,
    serviceUrls
  });
  return { status: 202, body: submitted };
}

async function getRender({ params, store, duixDataRoot, serviceUrls }) {
  const render = await requireRecord(store, 'renders', params.renderId);
  if (render.status === 'rendering' && render.duix_task_code) {
    return { body: await syncRenderStatus(store, render, duixDataRoot, serviceUrls) };
  }
  return { body: render };
}

async function readJson(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw httpError(413, 'payload_too_large');
    chunks.push(chunk);
  }

  if (chunks.length === 0) return {};

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw httpError(400, 'invalid_json');
  }
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...commonHeaders(),
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

function sendEmpty(res, status) {
  res.writeHead(status, commonHeaders());
  res.end();
}

async function serveStatic(res, pathname, publicDir, headOnly = false) {
  const relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.replace(/^\/+/, ''));
  const targetPath = path.resolve(publicDir, relativePath);
  if (!isInside(publicDir, targetPath)) {
    throw httpError(403, 'forbidden');
  }

  const fileStat = await stat(targetPath).catch(() => null);
  if (!fileStat?.isFile()) {
    throw httpError(404, 'not_found');
  }

  const body = headOnly ? Buffer.alloc(0) : await readFile(targetPath);
  res.writeHead(200, {
    ...commonHeaders(),
    'content-type': contentType(targetPath),
    'content-length': headOnly ? fileStat.size : body.length
  });
  res.end(body);
}

async function serviceHealth(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return { status: 'ok', url, message: `HTTP ${response.status}` };
  } catch (error) {
    if (await canConnect(url)) {
      return { status: 'ok', url, message: 'TCP open' };
    }
    return { status: 'unavailable', url, message: error.code ?? error.message };
  }
}

async function canConnect(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const port = Number.parseInt(parsed.port || (parsed.protocol === 'https:' ? '443' : '80'), 10);
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: parsed.hostname, port });
    const done = (result) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function runtimeStatus(services) {
  const core = [services.voice.status, services.video.status];
  if (core.every((status) => status === 'ok')) {
    return services.docker.status === 'unavailable' ? 'degraded' : 'healthy';
  }
  if (Object.values(services).some((service) => service.status === 'ok')) {
    return 'degraded';
  }
  return 'unhealthy';
}

function commonHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type,accept',
    'x-content-type-options': 'nosniff'
  };
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
  }[extension] ?? 'application/octet-stream';
}

async function preprocessVoice(asset, language, serviceUrls) {
  if (!asset.duix_path) throw new Error('voice_asset_not_available_to_duix');
  const result = await postJson(`${serviceUrls.voice}/v1/preprocess_and_tran`, {
    format: path.extname(asset.host_path).replace('.', '') || 'wav',
    reference_audio: asset.duix_path,
    lang: language
  });
  if (result.code !== 0) {
    throw new Error(result.msg || 'voice_preprocess_failed');
  }
  return result;
}

async function submitRenderIfReady({ store, render, voice, audioAsset, avatarAsset, script, duixDataRoot, serviceUrls }) {
  try {
    let audioDuixPath = audioAsset?.duix_path;
    let diagnostics = render.raw_diagnostics;

    if (!audioDuixPath && voice) {
      await patchRenderAndJob(store, render.id, {
        status: 'generating_audio',
        progress: 15
      });
      audioDuixPath = await generateSpeech({ renderId: render.id, voice, text: script, duixDataRoot, serviceUrls });
      diagnostics = { ...diagnostics, generated_audio: audioDuixPath };
    }

    await patchRenderAndJob(store, render.id, {
      status: 'submitting_video',
      progress: 35
    });
    const duixTaskCode = render.id;
    const submitResult = await submitVideo({
      audioDuixPath,
      avatarDuixPath: avatarAsset.duix_path,
      code: duixTaskCode,
      serviceUrls
    });

    if (submitResult.code !== 10000) {
      throw new Error(submitResult.msg || 'video_submit_failed');
    }

    return await patchRenderAndJob(store, render.id, {
      status: 'rendering',
      progress: 40,
      duix_task_code: duixTaskCode,
      raw_diagnostics: { ...diagnostics, submit: submitResult }
    });
  } catch (error) {
    return await patchRenderAndJob(store, render.id, {
      status: 'failed',
      error_message: error.message,
      completed_at: timestamp(),
      raw_diagnostics: { ...render.raw_diagnostics, error: error.message }
    });
  }
}

async function generateSpeech({ renderId, voice, text, duixDataRoot, serviceUrls }) {
  const audioFileName = `${renderId}.wav`;
  const audioPath = path.join(duixDataRoot, 'face2face', 'temp', audioFileName);
  await mkdir(path.dirname(audioPath), { recursive: true });

  const response = await fetch(`${serviceUrls.voice}/v1/invoke`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      speaker: renderId,
      text,
      format: 'wav',
      topP: 0.7,
      max_new_tokens: 1024,
      chunk_length: 100,
      repetition_penalty: 1.2,
      temperature: 0.7,
      need_asr: false,
      streaming: false,
      is_fixed_seed: 0,
      is_norm: 1,
      reference_audio: voice.duix_asr_audio_url,
      reference_text: voice.duix_reference_audio_text
    }),
    signal: AbortSignal.timeout(120000)
  });

  if (!response.ok) {
    throw new Error(`tts_failed_http_${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(audioPath, buffer);
  return audioFileName;
}

async function submitVideo({ audioDuixPath, avatarDuixPath, code, serviceUrls }) {
  return postJson(`${serviceUrls.video}/easy/submit`, {
    audio_url: audioDuixPath,
    video_url: avatarDuixPath,
    code,
    chaofen: 0,
    watermark_switch: 0,
    pn: 1
  }, 30000);
}

async function syncRenderStatus(store, render, duixDataRoot, serviceUrls) {
  try {
    const status = await getJson(`${serviceUrls.video}/easy/query?code=${encodeURIComponent(render.duix_task_code)}`, 10000);
    if ([9999, 10002, 10003].includes(status.code)) {
      return patchRenderAndJob(store, render.id, {
        status: 'failed',
        error_message: status.msg || 'video_render_failed',
        completed_at: timestamp(),
        raw_diagnostics: { ...render.raw_diagnostics, query: status }
      });
    }
    if (status.code !== 10000 || !status.data) {
      return render;
    }
    if (status.data.status === 1) {
      return patchRenderAndJob(store, render.id, {
        status: 'rendering',
        progress: normalizeProgress(status.data.progress),
        raw_diagnostics: { ...render.raw_diagnostics, query: status }
      });
    }
    if (status.data.status === 2) {
      return patchRenderAndJob(store, render.id, {
        status: 'succeeded',
        progress: 100,
        output_path: status.data.result ? path.join(duixDataRoot, 'face2face', 'temp', status.data.result) : render.output_path,
        completed_at: timestamp(),
        raw_diagnostics: { ...render.raw_diagnostics, query: status }
      });
    }
    if (status.data.status === 3) {
      return patchRenderAndJob(store, render.id, {
        status: 'failed',
        error_message: status.data.msg || 'video_render_failed',
        completed_at: timestamp(),
        raw_diagnostics: { ...render.raw_diagnostics, query: status }
      });
    }
    return render;
  } catch (error) {
    return patchRenderAndJob(store, render.id, {
      status: 'unknown',
      error_message: error.message,
      raw_diagnostics: { ...render.raw_diagnostics, query_error: error.message }
    });
  }
}

async function patchRenderAndJob(store, id, patch) {
  const render = await store.patch('renders', id, patch);
  const jobStatus = ['queued', 'succeeded', 'failed', 'canceled', 'unknown'].includes(render.status)
    ? render.status
    : 'running';
  await store.patch('jobs', id, {
    status: jobStatus,
    progress: render.progress,
    error_message: render.error_message,
    completed_at: render.completed_at,
    raw_diagnostics: { render_id: id }
  });
  return render;
}

async function postJson(url, body, timeoutMs = 30000) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.msg || data.error || `http_${response.status}`);
  }
  return data;
}

async function getJson(url, timeoutMs = 10000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.msg || data.error || `http_${response.status}`);
  }
  return data;
}

function normalizeProgress(value) {
  const number = Number.parseInt(value, 10);
  if (Number.isNaN(number)) return 40;
  return Math.max(0, Math.min(99, number));
}

function requireString(body, field) {
  if (typeof body?.[field] !== 'string' || body[field].trim() === '') {
    throw httpError(400, 'validation_error', { field });
  }
}

async function requireRecord(store, collection, id) {
  const record = await store.get(collection, id);
  if (!record) throw httpError(404, 'not_found', { collection, id });
  return record;
}

async function requireActiveConsent(store, id, allowedTypes) {
  const consent = await requireRecord(store, 'consentRecords', id);
  if (consent.status !== 'active' || isExpired(consent.expires_at)) {
    throw httpError(400, 'consent_not_active');
  }
  if (!allowedTypes.includes(consent.consent_type)) {
    throw httpError(400, 'consent_type_not_permitted');
  }
  return consent;
}

function httpError(statusCode, code, details) {
  const error = new Error(code);
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
}

function makeId(prefix) {
  return `${prefix}_${randomUUID()}`;
}

function timestamp() {
  return new Date().toISOString();
}

function copyOptional(source, target, fields) {
  for (const field of fields) {
    if (source[field] !== undefined) target[field] = source[field];
  }
}

function compact(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

function isExpired(expiresAt) {
  return Boolean(expiresAt && Date.parse(expiresAt) <= Date.now());
}

async function sha256File(filePath) {
  const hash = createHash('sha256');
  await new Promise((resolve, reject) => {
    createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', resolve);
  });
  return hash.digest('hex');
}

function duixAssetDir(duixDataRoot, assetType) {
  if (assetType === 'voice_audio') return path.join(duixDataRoot, 'voice', 'data', 'origin_audio');
  if (assetType === 'avatar_video' || assetType === 'render_audio') {
    return path.join(duixDataRoot, 'face2face', 'temp');
  }
  return path.join(duixDataRoot, 'studio', 'assets', assetType);
}

function toDuixContainerPath(hostPath, duixDataRoot) {
  const voiceRoot = path.join(duixDataRoot, 'voice', 'data');
  const faceRoot = path.join(duixDataRoot, 'face2face');
  if (isInside(voiceRoot, hostPath)) {
    return `/code/data/${path.relative(voiceRoot, hostPath).replaceAll(path.sep, '/')}`;
  }
  if (isInside(faceRoot, hostPath)) {
    return `/code/data/${path.relative(faceRoot, hostPath).replaceAll(path.sep, '/')}`;
  }
  return undefined;
}

function toDuixServicePath(hostPath, duixDataRoot, assetType) {
  if (assetType === 'voice_audio') {
    const voiceRoot = path.join(duixDataRoot, 'voice', 'data');
    return isInside(voiceRoot, hostPath)
      ? path.relative(voiceRoot, hostPath).replaceAll(path.sep, '/')
      : undefined;
  }
  if (assetType === 'avatar_video' || assetType === 'render_audio') {
    const faceTempRoot = path.join(duixDataRoot, 'face2face', 'temp');
    return isInside(faceTempRoot, hostPath)
      ? path.relative(faceTempRoot, hostPath).replaceAll(path.sep, '/')
      : undefined;
  }
  return undefined;
}

function isInside(root, child) {
  const relative = path.relative(path.resolve(root), path.resolve(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function backendDir() {
  return path.dirname(fileURLToPath(import.meta.url));
}
