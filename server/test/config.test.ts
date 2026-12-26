import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/db', JWT_SECRET: 'x'.repeat(32) };

describe('loadConfig', () => {
  it('aplica os padrões', () => {
    const c = loadConfig({ ...base });
    expect(c).toMatchObject({ PORT: 3001, NODE_ENV: 'development', DATABASE_SSL: false, MIGRATE_ON_START: false, TRUST_PROXY: 0 });
    expect(c.CORS_ORIGINS).toEqual(['http://localhost:5000']);
  });

  it('exige DATABASE_URL e um JWT_SECRET forte', () => {
    expect(() => loadConfig({ JWT_SECRET: 'x'.repeat(32) })).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ ...base, JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET/);
  });

  it('separa as origens do CORS', () => {
    expect(loadConfig({ ...base, CORS_ORIGINS: ' https://a.com , https://b.com ,' }).CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('recusa CORS "*" em produção', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);
  });

  it('a mensagem de erro não vaza o segredo', () => {
    try {
      loadConfig({ ...base, JWT_SECRET: 'segredo-curto-demais' });
    } catch (e) {
      expect((e as Error).message).not.toContain('segredo-curto-demais');
    }
  });
});
