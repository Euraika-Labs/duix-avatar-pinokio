# Duix Avatar Pinokio Launcher

This Pinokio app installs and starts [duixcom/Duix-Avatar](https://github.com/duixcom/Duix-Avatar), an offline digital human video synthesis and voice cloning application. It runs the Duix Avatar Docker services and launches the Electron client from the local source checkout.

Launcher repository: [Euraika-Labs/duix-avatar-pinokio](https://github.com/Euraika-Labs/duix-avatar-pinokio)

## Requirements

- Windows with Docker Desktop running, or Ubuntu 22.04 with Docker and NVIDIA Container Toolkit.
- NVIDIA GPU with working drivers and Docker GPU support.
- Enough free disk space for the Docker images. The upstream project notes that the full service download is large.
- Pinokio's bundled Node/NPM and Git are used by the launcher.

The upstream Compose files map data to `D:\duix_avatar_data` on Windows and `~/duix_avatar_data` on Linux. This launcher patches the Electron client to honor `DUIX_AVATAR_DATA_DIR` and writes a Compose override so voice and face data stay under this Pinokio app's `data/` folder instead.

The launcher also patches the Duix Avatar client to use English by default. This is applied during **Install**, **Update**, and **Start**, so existing local sessions are moved back to English automatically.

## Usage

1. Click **Install**. This clones Duix Avatar into `app/`, patches the client for local data paths and English UI defaults, installs Node dependencies, builds the Electron client, writes the Docker Compose override, and pulls the Docker images. Docker image pulls are retried because the upstream images are large.
2. Click **Start**. This reapplies the launcher patch, starts the Docker services, and opens the Duix Avatar Electron client.
3. Use **Update** to pull the latest Duix Avatar source, reapply the launcher patch, reinstall/build the client, and pull updated images.
4. Use **Reset App** to stop the Compose services and remove the cloned `app/` folder. The `data/` folder is kept.

## APIs

After **Start**, Duix Avatar exposes the same local APIs described by the upstream project.

### Model Training / Voice Preprocess

```bash
curl -X POST http://127.0.0.1:18180/v1/preprocess_and_tran \
  -H "Content-Type: application/json" \
  -d '{"format":".wav","reference_audio":"/code/data/example.wav","lang":"en"}'
```

```python
import requests

response = requests.post("http://127.0.0.1:18180/v1/preprocess_and_tran", json={
    "format": ".wav",
    "reference_audio": "/code/data/example.wav",
    "lang": "en"
})
print(response.json())
```

```javascript
const response = await fetch("http://127.0.0.1:18180/v1/preprocess_and_tran", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    format: ".wav",
    reference_audio: "/code/data/example.wav",
    lang: "en"
  })
})
console.log(await response.json())
```

### Audio Synthesis

```bash
curl -X POST http://127.0.0.1:18180/v1/invoke \
  -H "Content-Type: application/json" \
  -d '{"speaker":"demo","text":"Hello from Duix Avatar","format":"wav","topP":0.7,"max_new_tokens":1024,"chunk_length":100,"repetition_penalty":1.2,"temperature":0.7,"need_asr":false,"streaming":false,"is_fixed_seed":0,"is_norm":0,"reference_audio":"/code/data/example.wav","reference_text":"Hello"}'
```

```python
import requests

payload = {
    "speaker": "demo",
    "text": "Hello from Duix Avatar",
    "format": "wav",
    "topP": 0.7,
    "max_new_tokens": 1024,
    "chunk_length": 100,
    "repetition_penalty": 1.2,
    "temperature": 0.7,
    "need_asr": False,
    "streaming": False,
    "is_fixed_seed": 0,
    "is_norm": 0,
    "reference_audio": "/code/data/example.wav",
    "reference_text": "Hello"
}
response = requests.post("http://127.0.0.1:18180/v1/invoke", json=payload)
print(response.json())
```

```javascript
const payload = {
  speaker: "demo",
  text: "Hello from Duix Avatar",
  format: "wav",
  topP: 0.7,
  max_new_tokens: 1024,
  chunk_length: 100,
  repetition_penalty: 1.2,
  temperature: 0.7,
  need_asr: false,
  streaming: false,
  is_fixed_seed: 0,
  is_norm: 0,
  reference_audio: "/code/data/example.wav",
  reference_text: "Hello"
}
const response = await fetch("http://127.0.0.1:18180/v1/invoke", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload)
})
console.log(await response.json())
```

### Video Synthesis

```bash
curl -X POST http://127.0.0.1:8383/easy/submit \
  -H "Content-Type: application/json" \
  -d '{"audio_url":"/code/data/audio.wav","video_url":"/code/data/video.mp4","code":"demo-task","chaofen":0,"watermark_switch":0,"pn":1}'

curl "http://127.0.0.1:8383/easy/query?code=demo-task"
```

```python
import requests

task = {
    "audio_url": "/code/data/audio.wav",
    "video_url": "/code/data/video.mp4",
    "code": "demo-task",
    "chaofen": 0,
    "watermark_switch": 0,
    "pn": 1
}
print(requests.post("http://127.0.0.1:8383/easy/submit", json=task).json())
print(requests.get("http://127.0.0.1:8383/easy/query", params={"code": "demo-task"}).json())
```

```javascript
const task = {
  audio_url: "/code/data/audio.wav",
  video_url: "/code/data/video.mp4",
  code: "demo-task",
  chaofen: 0,
  watermark_switch: 0,
  pn: 1
}
await fetch("http://127.0.0.1:8383/easy/submit", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(task)
})
const progress = await fetch("http://127.0.0.1:8383/easy/query?code=demo-task")
console.log(await progress.json())
```
