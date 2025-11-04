// src/lib/jsondb.ts
import { promises as fs } from 'node:fs';
import { join, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const DATA_DIR = join(process.cwd(), 'data');

async function ensureDir(filePath: string) {
  await fs.mkdir(dirname(filePath), { recursive: true });
}

export const JsonDB = {
  path(file: string) {
    return join(DATA_DIR, file);
  },

  async readJSON<T>(file: string, fallback: T): Promise<T> {
    const p = this.path(file);
    try {
      const txt = await fs.readFile(p, 'utf8'); // <- usa encoding correcto
      if (!txt.trim()) return fallback;
      return JSON.parse(txt) as T;
    } catch (err: any) {
      if (err?.code === 'ENOENT') return fallback; // si no existe, devuelve fallback
      throw err;
    }
  },

  async writeJSON(file: string, data: unknown): Promise<void> {
    const p = this.path(file);
    const tmp = p + '.tmp';
    const bak = p + '.bak';
    const payload = JSON.stringify(data, null, 2);

    await ensureDir(p);

    // 1) escribe a archivo temporal
    await fs.writeFile(tmp, payload, { encoding: 'utf8' });

    // 2) renombra el actual a .bak (si existe)
    try { await fs.rename(p, bak); } catch { /* no-op si no existe */ }

    // 3) mueve tmp -> definitivo (rename es atómico en la mayoría de FS)
    await fs.rename(tmp, p);
  },

  async appendAudit(entry: any): Promise<void> {
    const file = 'audit.json';
    const list = await this.readJSON<any[]>(file, []);
    list.push(entry);
    await this.writeJSON(file, list);
  },

  uuid(): string {
    return randomUUID();
  },
};
