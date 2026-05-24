import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createApp } from '../src/app.js';

test('health reports local data root and service slots', async (t) => {
  const fixture = await startFixture(t);
  const response = await fixture.request('/v1/health');

  assert.equal(response.status, 200);
  assert.ok(['healthy', 'degraded', 'unhealthy'].includes(response.body.status));
  assert.equal(response.body.data_root, fixture.dataRoot);
  assert.equal(response.body.duix_data_root, fixture.duixDataRoot);
  assert.deepEqual(Object.keys(response.body.services).sort(), ['asr', 'docker', 'video', 'voice']);
});

test('serves the browser studio shell', async (t) => {
  const fixture = await startFixture(t);
  const response = await fetch(`${fixture.baseUrl}/`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(html, /Euraika Avatar Studio/);
});

test('creates projects and persists them across server instances', async (t) => {
  const fixture = await startFixture(t);

  const created = await fixture.request('/v1/projects', {
    method: 'POST',
    body: { name: 'Launch clip', script: 'Hello from Euraika.' }
  });

  assert.equal(created.status, 201);
  assert.match(created.body.id, /^project_/);

  await fixture.close();
  const restarted = await startFixture(t, { dataRoot: fixture.dataRoot });
  const listed = await restarted.request('/v1/projects');

  assert.equal(listed.status, 200);
  assert.equal(listed.body.items.length, 1);
  assert.equal(listed.body.items[0].name, 'Launch clip');
});

test('imports an asset only when rights are confirmed', async (t) => {
  const fixture = await startFixture(t);
  const sourcePath = path.join(fixture.tempRoot, 'avatar.mp4');
  await writeFile(sourcePath, 'fake video bytes');

  const rejected = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: sourcePath, asset_type: 'avatar_video', rights_confirmed: false }
  });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.error, 'rights_confirmation_required');

  const imported = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: sourcePath, asset_type: 'avatar_video', rights_confirmed: true }
  });
  assert.equal(imported.status, 201);
  assert.match(imported.body.id, /^asset_/);
  assert.equal(imported.body.source_hash.length, 64);
  assert.match(imported.body.container_path, /^\/code\/data\/temp\/asset_/);
  assert.match(imported.body.duix_path, /^asset_/);
});

test('creates consented avatar, voice, and render job from uploaded render audio', async (t) => {
  const fixture = await startFixture(t);
  const avatarPath = path.join(fixture.tempRoot, 'avatar.mp4');
  const voicePath = path.join(fixture.tempRoot, 'voice.wav');
  const renderAudioPath = path.join(fixture.tempRoot, 'render.wav');
  await writeFile(avatarPath, 'fake avatar');
  await writeFile(voicePath, 'fake voice');
  await writeFile(renderAudioPath, 'fake render audio');

  const project = await fixture.request('/v1/projects', {
    method: 'POST',
    body: { name: 'Demo', script: 'Welcome.' }
  });
  const avatarAsset = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: avatarPath, asset_type: 'avatar_video', rights_confirmed: true }
  });
  const voiceAsset = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: voicePath, asset_type: 'voice_audio', rights_confirmed: true }
  });
  const renderAudioAsset = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: renderAudioPath, asset_type: 'render_audio', rights_confirmed: true }
  });
  const consent = await fixture.request('/v1/consent-records', {
    method: 'POST',
    body: {
      subject_name: 'Approved Talent',
      consent_type: 'voice_and_likeness',
      permitted_uses: 'Internal product demo',
      source_media_hash: avatarAsset.body.source_hash
    }
  });
  const avatar = await fixture.request('/v1/avatars', {
    method: 'POST',
    body: {
      display_name: 'Demo Avatar',
      source_asset_id: avatarAsset.body.id,
      consent_record_id: consent.body.id
    }
  });
  const voice = await fixture.request('/v1/voices', {
    method: 'POST',
    body: {
      display_name: 'Demo Voice',
      reference_asset_id: voiceAsset.body.id,
      language: 'en',
      consent_record_id: consent.body.id,
      preprocess_now: false
    }
  });
  const render = await fixture.request('/v1/renders', {
    method: 'POST',
    body: {
      project_id: project.body.id,
      avatar_id: avatar.body.id,
      audio_asset_id: renderAudioAsset.body.id,
      disclosure: { ai_generated: true }
    }
  });
  const fetched = await fixture.request(`/v1/renders/${render.body.id}`);
  const job = await fixture.request(`/v1/jobs/${render.body.id}`);

  assert.equal(avatar.status, 201);
  assert.equal(voice.status, 201);
  assert.equal(render.status, 202);
  assert.equal(render.body.status, 'failed');
  assert.match(render.body.error_message, /fetch|failed|ECONN|bad port/i);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.id, render.body.id);
  assert.equal(job.status, 200);
  assert.equal(job.body.type, 'render');
});

test('creates voice profiles by default and pollable preprocess jobs on request', async (t) => {
  const fixture = await startFixture(t);
  const voicePath = path.join(fixture.tempRoot, 'voice.wav');
  await writeFile(voicePath, 'fake voice');

  const voiceAsset = await fixture.request('/v1/assets/import', {
    method: 'POST',
    body: { source_path: voicePath, asset_type: 'voice_audio', rights_confirmed: true }
  });
  const consent = await fixture.request('/v1/consent-records', {
    method: 'POST',
    body: {
      subject_name: 'Approved Voice',
      consent_type: 'voice',
      permitted_uses: 'Internal narration',
      source_media_hash: voiceAsset.body.source_hash
    }
  });
  const voice = await fixture.request('/v1/voices', {
    method: 'POST',
    body: {
      display_name: 'Queued Voice',
      reference_asset_id: voiceAsset.body.id,
      language: 'en',
      consent_record_id: consent.body.id,
      preprocess_now: false
    }
  });
  const job = await fixture.request('/v1/voices', {
    method: 'POST',
    body: {
      display_name: 'Preprocess Voice',
      reference_asset_id: voiceAsset.body.id,
      language: 'en',
      consent_record_id: consent.body.id,
      preprocess_now: true
    }
  });
  const jobs = await fixture.request('/v1/jobs');
  const fetched = await fixture.request(`/v1/jobs/${jobs.body.items[0].id}`);

  assert.equal(voice.status, 201);
  assert.equal(voice.body.preprocess_status, 'not_started');
  assert.equal(job.status, 201);
  assert.equal(job.body.preprocess_status, 'failed');
  assert.equal(jobs.status, 200);
  assert.equal(jobs.body.items.length, 1);
  assert.equal(fetched.body.type, 'voice_preprocess');
  assert.equal(fetched.body.status, 'failed');
});

test('rejects render jobs without required AI disclosure', async (t) => {
  const fixture = await startFixture(t);
  const response = await fixture.request('/v1/renders', {
    method: 'POST',
    body: { project_id: 'missing', avatar_id: 'missing', disclosure: { ai_generated: false } }
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'ai_disclosure_required');
});

async function startFixture(t, options = {}) {
  const tempRoot = options.tempRoot ?? await mkdtemp(path.join(tmpdir(), 'euraika-backend-'));
  const dataRoot = path.resolve(options.dataRoot ?? path.join(tempRoot, 'backend-data'));
  const duixDataRoot = path.resolve(options.duixDataRoot ?? path.join(tempRoot, 'duix-data'));
  const server = createApp({
    dataRoot,
    duixDataRoot,
    serviceUrls: {
      voice: 'http://127.0.0.1:1',
      asr: 'http://127.0.0.1:1',
      video: 'http://127.0.0.1:1'
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const fixture = {
    tempRoot,
    dataRoot,
    duixDataRoot,
    baseUrl: `http://127.0.0.1:${port}`,
    async request(pathname, options = {}) {
      const response = await fetch(`${fixture.baseUrl}${pathname}`, {
        method: options.method ?? 'GET',
        headers: options.body ? { 'content-type': 'application/json' } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined
      });
      return { status: response.status, body: await response.json() };
    },
    async close() {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  };

  t.after(async () => {
    if (server.listening) await fixture.close();
    if (!options.dataRoot) await rm(tempRoot, { recursive: true, force: true });
  });

  return fixture;
}
