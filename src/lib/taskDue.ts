// Prazo da tarefa: o campo start_date do servidor é tratado como o prazo em toda a interface.
// O prazo é um DIA de calendário, não um instante: o app envia só 'YYYY-MM-DD' e o servidor devolve
// '...T00:00:00.000Z'. As duas formas valem o mesmo dia em qualquer fuso. Prazos antigos foram gravados
// como a meia-noite local de quem criou (ex.: 03:00Z em São Paulo) e continuam lidos como dia local.
// Todo ponto que lê ou grava start_date usa parseDue, toDueDay e dueForServer; nunca new Date(start_date).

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
 * Lê o prazo como Date local, pronto para o calendário e para format(). Dia de calendário ("2026-12-27"
 * ou exatamente meia-noite UTC) vira o começo daquele dia no fuso de quem vê. Qualquer outro instante é
 * legado e é visto no fuso local. Um Date já é local e passa direto.
 */
export function parseDue(value?: string | Date | null): Date | null {
  if (!value) return null;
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
  if (Number.isNaN(d.getTime())) return null;
  if (typeof value === 'string' && d.getTime() % DAY_MS === 0) return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return d;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Grava o prazo: o dia local de um Date (o que o calendário devolve) como 'YYYY-MM-DD'. */
export const toDueDay = (d: Date): string => `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/**
 * Prazo como vai para o servidor: dia de calendário sai como 'YYYY-MM-DD'; instante legado sai intacto,
 * para que editar outro campo ou desfazer não mude o dia dele. Vazio vira null.
 */
export function dueForServer(value?: string | null): string | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return t % DAY_MS === 0 ? new Date(t).toISOString().slice(0, 10) : value;
}

/** Dia 'YYYY-MM-DD' quando o prazo não tem hora (dia de calendário ou meia-noite local legada); senão null. */
export function dueDayOnly(value: string | Date): string | null {
  const d = parseDue(value);
  // Compara com o começo do dia local: em alguns fusos o horário de verão começa à meia-noite e o dia abre à 1h.
  return d && d.getTime() === new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() ? toDueDay(d) : null;
}

/** Número do dia local (inteiro) do prazo, ou null se vazio ou inválido. */
export function dueDayNumber(value?: string | Date | null): number | null {
  const d = parseDue(value);
  return d ? civilDay(d) : null;
}

export function getDueInfo(value?: string | Date | null, now: Date = new Date()): DueInfo | null {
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
