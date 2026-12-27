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

/** Número do dia civil (y/m/d locais) sem depender de horário de verão: UTC puro, sempre inteiro. */
const civilDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Lê o prazo. Texto só com data ("2026-12-27") é o dia LOCAL daquela data (não meia-noite UTC,
 * que no fuso -03 cairia no dia anterior). Data com hora segue como instante e é vista no fuso local.
 */
export function parseDue(value: string | Date): Date | null {
  if (typeof value === 'string') {
    const m = DATE_ONLY.exec(value.trim());
    if (m) {
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      // recusa datas que o calendário não tem (ex.: 2026-02-31 viraria 03/03)
      if (d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
      return d;
    }
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Número do dia local (inteiro) do prazo, ou null se vazio ou inválido. */
export function dueDayNumber(value?: string | Date | null): number | null {
  if (!value) return null;
  const d = parseDue(value);
  return d ? civilDay(d) : null;
}

export function getDueInfo(value?: string | Date | null, now: Date = new Date()): DueInfo | null {
  if (!value) return null;
  const d = parseDue(value);
  if (!d) return null;
  const days = civilDay(d) - civilDay(now);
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
