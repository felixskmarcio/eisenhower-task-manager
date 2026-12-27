import { describe, expect, it } from 'vitest';
import { compareByDue, dueDayNumber, getDueInfo, parseDue } from './taskDue';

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
