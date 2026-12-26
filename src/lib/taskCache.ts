// Cópia offline das tarefas, separada por conta: outra pessoa no mesmo navegador não a enxerga.
const keyFor = (userId: string) => `tasks:${userId}`;

export function readTaskCache(userId: string | undefined): string | null {
  localStorage.removeItem('tasks'); // chave antiga, sem dono
  return userId ? localStorage.getItem(keyFor(userId)) : null;
}

export function writeTaskCache(userId: string | undefined, tasks: unknown): void {
  if (userId) localStorage.setItem(keyFor(userId), JSON.stringify(tasks));
}
