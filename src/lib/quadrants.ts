// Fonte única dos nomes e da regra que liga urgência/importância ao quadrante.
// Índices: 0 Fazer agora, 1 Agendar, 2 Delegar, 3 Eliminar.
export const QUADRANT_LABELS = ['Fazer agora', 'Agendar', 'Delegar', 'Eliminar'] as const;

// Como cada quadrante descreve a tarefa (para dizer ao usuário o que mudou ou para onde vai).
export const QUADRANT_LEVELS = [
  'urgente e importante',
  'importante, não urgente',
  'urgente, não importante',
  'nem urgente nem importante',
] as const;

// Notas de 1 a 10 continuam no banco: acima de 5 conta como urgente/importante.
export const isUrgent = (urgency: number) => urgency > 5;
export const isImportant = (importance: number) => importance > 5;

export const quadrantFor = (urgency: number, importance: number): number => {
  const u = isUrgent(urgency);
  const i = isImportant(importance);
  if (u && i) return 0;
  if (!u && i) return 1;
  if (u && !i) return 2;
  return 3;
};

// Valores usados quando a pessoa escolhe Sim/Não. Se a resposta não mudou, o número salvo é preservado;
// se voltar ao lado do número original, ele é restaurado (ex.: 5 -> Sim -> Não volta a 5, não a 3).
export const withUrgent = (current: number, yes: boolean, original: number = current): number =>
  isUrgent(current) === yes ? current : isUrgent(original) === yes ? original : yes ? 8 : 3;
export const withImportant = (current: number, yes: boolean, original: number = current): number =>
  isImportant(current) === yes ? current : isImportant(original) === yes ? original : yes ? 8 : 3;

// Valores iniciais para cada quadrante (botão "Adicionar" dentro do quadrante).
export const QUADRANT_PRESETS: ReadonlyArray<{ urgency: number; importance: number }> = [
  { urgency: 8, importance: 8 },
  { urgency: 3, importance: 8 },
  { urgency: 8, importance: 3 },
  { urgency: 3, importance: 3 },
];

// Limite do título, igual no servidor (server/src/schemas.ts), nos modais e na edição rápida.
export const TITLE_MAX = 200;
