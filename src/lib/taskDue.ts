// Prazo da tarefa: o campo start_date do servidor é tratado como o prazo em toda a interface.
// Os dias são comparados no fuso local do usuário (o calendário grava a meia-noite local).

export type DueState = 'overdue' | 'today' | 'tomorrow' | 'later';

export interface DueInfo {
  state: DueState;
  /** Texto curto do chip: "Hoje", "Amanhã", "Atrasada há 2 d" ou "05/01". */
  label: string;
  /** Texto completo para leitores de tela e dica: "Prazo: 05/01/2027". */
  full: string;
  /** Data curta dd/MM. */
  short: string;
  /** Dias até o prazo (negativo = atrasada). */
  days: number;
}

const DAY_MS = 86_400_000;

const startOfLocalDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const two = (n: number) => String(n).padStart(2, '0');

/** Número do dia local (inteiro) do prazo, ou null se vazio ou inválido. */
export function dueDayNumber(value?: string | Date | null): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round(startOfLocalDay(d).getTime() / DAY_MS);
}

export function getDueInfo(value?: string | Date | null, now: Date = new Date()): DueInfo | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const days = Math.round((startOfLocalDay(d).getTime() - startOfLocalDay(now).getTime()) / DAY_MS);
  const short = `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  const long = `${short}/${d.getFullYear()}`;
  if (days < 0) return { short, state: 'overdue', label: `Atrasada há ${-days} d`, full: `Prazo: ${long} (atrasada há ${-days} ${-days === 1 ? 'dia' : 'dias'})`, days };
  if (days === 0) return { short, state: 'today', label: 'Hoje', full: `Prazo: hoje (${long})`, days };
  if (days === 1) return { short, state: 'tomorrow', label: 'Amanhã', full: `Prazo: amanhã (${long})`, days };
  return { short, state: 'later', label: short, full: `Prazo: ${long}`, days };
}

interface Sortable {
  id: string;
  start_date?: string | null;
  urgency: number;
  importance: number;
  createdAt?: Date | string | null;
}

/**
 * Ordem dentro de um quadrante: com prazo antes de sem prazo (atrasadas primeiro, pois o dia é menor),
 * depois mais urgente, mais importante e mais antiga; o id desempata para a ordem ser estável.
 */
export function compareByDue(a: Sortable, b: Sortable): number {
  const da = dueDayNumber(a.start_date);
  const db = dueDayNumber(b.start_date);
  if (da !== db) {
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db;
  }
  if (a.urgency !== b.urgency) return b.urgency - a.urgency;
  if (a.importance !== b.importance) return b.importance - a.importance;
  const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  if (ca !== cb) return ca - cb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
