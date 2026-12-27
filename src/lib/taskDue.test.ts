import { afterAll, describe, expect, it } from 'vitest';
import { compareByDue, dueDayNumber, dueDayOnly, dueForServer, getDueInfo, parseDue, toDueDay } from './taskDue';

// Os casos usam datas locais construídas com new Date(a, m, d, h), então valem em qualquer fuso.
// Para ver o efeito do fuso: TZ=America/Sao_Paulo, TZ=America/New_York (horário de verão) ou TZ=Pacific/Auckland.
const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe('prazo só com data (YYYY-MM-DD) é dia local', () => {
  it('o mesmo dia é "Hoje", em qualquer horário do dia', () => {
    for (const h of [0, 0.5, 9, 23]) {
      const now = local(2026, 12, 27, Math.floor(h), (h % 1) * 60);
      expect(getDueInfo('2026-12-27', now)?.state).toBe('today');
    }
    expect(getDueInfo('2026-12-27', local(2026, 12, 27, 23, 59))?.label).toBe('Hoje');
  });
  it('o dia seguinte é "Amanhã" e o anterior é "Atrasada há 1 d"', () => {
    expect(getDueInfo('2026-12-28', local(2026, 12, 27))?.label).toBe('Amanhã');
    expect(getDueInfo('2026-12-26', local(2026, 12, 27))?.label).toBe('Atrasada há 1 d');
  });
  it('mostra a data escrita, sem deslocar para o dia anterior', () => {
    expect(getDueInfo('2027-01-05', local(2026, 12, 27))?.short).toBe('05/01');
  });
  it('recusa datas que não existem', () => {
    expect(parseDue('2026-02-31')).toBeNull();
    expect(getDueInfo('2026-13-01')).toBeNull();
  });
});

// O Node relê process.env.TZ a cada troca, então dá para ver o mesmo prazo de vários fusos.
// (globalThis: o tsconfig do app não traz os tipos do Node.)
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const originalTZ = env.TZ;
const inZone = <T>(tz: string, fn: () => T): T => {
  env.TZ = tz;
  try {
    return fn();
  } finally {
    if (originalTZ === undefined) delete env.TZ;
    else env.TZ = originalTZ;
  }
};
afterAll(() => {
  if (originalTZ === undefined) delete env.TZ;
});

const ZONES = ['Pacific/Pago_Pago', 'America/Sao_Paulo', 'America/New_York', 'UTC', 'Asia/Kolkata', 'Asia/Tokyo', 'Pacific/Auckland', 'Pacific/Kiritimati'];

describe('o mesmo dia em qualquer fuso', () => {
  it('a troca de fuso do teste funciona', () => {
    expect(inZone('Asia/Tokyo', () => new Date(0).getHours())).toBe(9);
    expect(inZone('America/Sao_Paulo', () => new Date(Date.UTC(2026, 0, 1)).getHours())).toBe(21);
  });
  it.each(ZONES)('%s: dia puro e meia-noite UTC são o dia escrito', (tz) => {
    inZone(tz, () => {
      for (const v of ['2027-01-05', '2027-01-05T00:00:00.000Z', '2027-01-05T00:00:00Z', '2027-01-05T00:00:00+00:00']) {
        expect(toDueDay(parseDue(v)!)).toBe('2027-01-05');
        expect(getDueInfo(v, local(2027, 1, 1))).toMatchObject({ short: '05/01', full: 'Prazo: 05/01/2027', days: 4 });
        expect(getDueInfo(v, local(2027, 1, 5, 23, 59))?.state).toBe('today');
        expect(dueDayOnly(v)).toBe('2027-01-05');
        expect(dueForServer(v)).toBe('2027-01-05');
      }
    });
  });
  it.each(ZONES)('%s: o dia escolhido no calendário vai e volta igual', (tz) => {
    inZone(tz, () => {
      for (const [y, m, d] of [[2026, 1, 1], [2026, 3, 8], [2026, 9, 27], [2026, 12, 31], [2028, 2, 29]] as const) {
        const day = toDueDay(new Date(y, m - 1, d));
        expect(day).toBe(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
        const back = parseDue(`${day}T00:00:00.000Z`)!;
        expect([back.getFullYear(), back.getMonth() + 1, back.getDate()]).toEqual([y, m, d]);
      }
    });
  });
  it('dia que começa à 1h (horário de verão à meia-noite) continua dia inteiro', () => {
    inZone('America/Santiago', () => {
      // 06/09/2026: em Santiago o relógio pula de 00:00 para 01:00
      expect(parseDue('2026-09-06')!.getHours()).toBe(1);
      expect(dueDayOnly('2026-09-06T00:00:00.000Z')).toBe('2026-09-06');
      expect(getDueInfo('2026-09-06', local(2026, 9, 6))?.state).toBe('today');
    });
  });
});

describe('prazo legado (meia-noite local gravada em UTC)', () => {
  const legacy = '2026-12-27T03:00:00.000Z'; // 27/12 em São Paulo
  it('em São Paulo continua no dia 27 e sem hora', () => {
    inZone('America/Sao_Paulo', () => {
      expect(getDueInfo(legacy, local(2026, 12, 27))?.state).toBe('today');
      expect(toDueDay(parseDue(legacy)!)).toBe('2026-12-27');
      expect(dueDayOnly(legacy)).toBe('2026-12-27');
    });
  });
  it('em outros fusos é lido como dia local do instante', () => {
    expect(inZone('Asia/Tokyo', () => toDueDay(parseDue(legacy)!))).toBe('2026-12-27');
    expect(inZone('America/Los_Angeles', () => toDueDay(parseDue(legacy)!))).toBe('2026-12-26');
    expect(inZone('Asia/Tokyo', () => dueDayOnly(legacy))).toBeNull(); // tem hora ali
  });
  it.each(ZONES)('%s: volta ao servidor intacto', (tz) => {
    expect(inZone(tz, () => dueForServer(legacy))).toBe(legacy);
  });
});

describe('vazio ou inválido', () => {
  it('não vira data', () => {
    for (const v of [undefined, null, '', 'abc']) expect(parseDue(v)).toBeNull();
    for (const v of [undefined, null, '']) expect(dueForServer(v)).toBeNull();
    expect(dueForServer('abc')).toBe('abc'); // o servidor recusa; não vira "sem prazo" em silêncio
  });
});

describe('data com hora segue como instante', () => {
  it('o instante cai no dia local que ele tem naquele fuso', () => {
    const inst = local(2026, 12, 27, 15);
    expect(getDueInfo(inst.toISOString(), local(2026, 12, 27, 8))?.state).toBe('today');
    expect(getDueInfo(inst, local(2026, 12, 28, 8))?.state).toBe('overdue');
  });
  it('meia-noite local gravada pelo calendário continua no dia certo', () => {
    const midnight = local(2026, 12, 27, 0);
    expect(getDueInfo(midnight.toISOString(), local(2026, 12, 27, 23))?.state).toBe('today');
  });
});

describe('virada de dia e horário de verão', () => {
  it('passada a meia-noite, o prazo de ontem vira atrasado', () => {
    expect(getDueInfo('2026-12-27', local(2026, 12, 27, 23, 59))?.state).toBe('today');
    expect(getDueInfo('2026-12-27', local(2026, 12, 28, 0, 1))?.state).toBe('overdue');
  });
  it('dias consecutivos diferem sempre em 1, também nos dias de 23h e 25h do horário de verão', () => {
    // 8/mar/2026 (início nos EUA) e 1/nov/2026 (fim); em fusos sem horário de verão é só uma conferência extra.
    for (const [y, m, d] of [[2026, 3, 8], [2026, 11, 1], [2026, 3, 29], [2026, 10, 25]] as const) {
      const iso = (k: number) => new Date(Date.UTC(y, m - 1, d + k)).toISOString().slice(0, 10);
      const prev = iso(-1);
      const day = iso(0);
      const next = iso(1);
      expect(dueDayNumber(day)! - dueDayNumber(prev)!).toBe(1);
      expect(dueDayNumber(next)! - dueDayNumber(day)!).toBe(1);
      expect(getDueInfo(day, local(y, m, d, 12))?.days).toBe(0);
      expect(getDueInfo(next, local(y, m, d, 23, 30))?.days).toBe(1);
      expect(getDueInfo(prev, local(y, m, d, 0, 30))?.days).toBe(-1);
    }
  });
  it('a ordem por prazo trata data pura e instante do mesmo dia como iguais', () => {
    const a = { id: 'a', start_date: '2026-12-27', urgency: 1, importance: 1 };
    const b = { id: 'b', start_date: local(2026, 12, 27, 18).toISOString(), urgency: 1, importance: 1 };
    expect(dueDayNumber(a.start_date)).toBe(dueDayNumber(b.start_date));
    expect(compareByDue(a, b)).toBeLessThan(0); // empate no dia: o id desempata
  });
});
