import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const COLLECTIONS = ['projects', 'assets', 'consentRecords', 'avatars', 'voices', 'renders', 'jobs'];

export class JsonStore {
  constructor(dataRoot) {
    this.dataRoot = path.resolve(dataRoot);
    this.dbPath = path.join(this.dataRoot, 'studio.json');
    this.initPromise = null;
    this.writeChain = Promise.resolve();
  }

  async ready() {
    if (!this.initPromise) {
      this.initPromise = this.initialize();
    }
    return this.initPromise;
  }

  async list(collection) {
    const db = await this.read();
    return [...db[collection]].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }

  async get(collection, id) {
    const db = await this.read();
    return db[collection].find((record) => record.id === id) ?? null;
  }

  async insert(collection, record) {
    return this.update((db) => {
      db[collection].push(record);
      return record;
    });
  }

  async patch(collection, id, patch) {
    return this.update((db) => {
      const index = db[collection].findIndex((record) => record.id === id);
      if (index === -1) return null;
      db[collection][index] = { ...db[collection][index], ...patch };
      return db[collection][index];
    });
  }

  async update(mutator) {
    await this.ready();
    this.writeChain = this.writeChain.then(async () => {
      const db = await this.read();
      const result = mutator(db);
      await this.write(db);
      return result;
    });
    return this.writeChain;
  }

  async initialize() {
    await mkdir(this.dataRoot, { recursive: true });
    try {
      await readFile(this.dbPath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await this.write(emptyDb());
    }
  }

  async read() {
    await this.ready();
    const text = await readFile(this.dbPath, 'utf8');
    const db = JSON.parse(text);
    for (const collection of COLLECTIONS) {
      if (!Array.isArray(db[collection])) db[collection] = [];
    }
    return db;
  }

  async write(db) {
    await mkdir(this.dataRoot, { recursive: true });
    const tempPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(db, null, 2)}\n`);
    await rename(tempPath, this.dbPath);
  }
}

export function defaultDataRoot() {
  return process.env.BACKEND_DATA_ROOT
    ?? process.env.STUDIO_DATA_ROOT
    ?? process.env.EURAIKA_STUDIO_DATA_ROOT
    ?? path.resolve(process.cwd(), 'data', 'studio');
}

function emptyDb() {
  return Object.fromEntries(COLLECTIONS.map((collection) => [collection, []]));
}
