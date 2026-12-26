import { getCalendarAccessToken as getAccessToken } from './googleIdentity';
import { logError, ErrorType } from '@/lib/logError';
import { QUADRANT_LABELS } from '@/lib/quadrants';
import { toast } from '@/hooks/use-toast';

// Adicionar declaração para o tipo Window global com gapi
declare global {
  interface Window {
    gapi: typeof gapi;
    GOOGLE_API_KEY?: string;
  }
}

// Tipos para tarefas
export interface Task {
  id: string;
  title: string;
  description?: string;
  quadrant: number;
  start_date?: string | null;
  completed: boolean;
  tags?: string[];
}

// Tipos para erros específicos do Google Calendar
interface GoogleCalendarError {
  code?: string;
  message: string;
  details?: Record<string, unknown>;
}

// Interface para erros da API Google
interface GoogleApiError extends Error {
  code?: string;
  status?: number;
  result?: {
    error?: {
      code: number;
      message: string;
      errors: Array<{
        message: string;
        domain: string;
        reason: string;
      }>;
    }
  };
}

// Verifica se a API do Google está carregada
const isGapiLoaded = (): boolean => {
  return Boolean(window.gapi && window.gapi.client);
};

// Carrega o script da API do Google só na primeira vez que a agenda é usada
// (antes ele era baixado em todas as páginas, inclusive na landing).
let gapiScript: Promise<void> | null = null;
const loadGapiScript = (): Promise<void> => {
  if (window.gapi) return Promise.resolve();
  gapiScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      gapiScript = null; // permite tentar de novo
      reject(new Error('Não foi possível carregar a API do Google. Verifique a conexão.'));
    };
    document.head.appendChild(script);
  });
  return gapiScript;
};

// Inicializa a API do Google Calendar
const initGoogleCalendarApi = async (): Promise<void> => {
  try {
    await loadGapiScript();
  } catch (error) {
    logError(error as Error, {
      type: ErrorType.API,
      code: 'gapi_not_loaded',
      context: { component: 'googleCalendar', action: 'initApi' }
    });
    throw error;
  }

  return new Promise((resolve, reject) => {

    // Carregar a biblioteca cliente
    window.gapi.load('client', async () => {
      try {
        // Inicializar cliente com chaves da aplicação
        await window.gapi.client.init({
          // As chaves devem ser obtidas do ambiente ou configuração
          apiKey: import.meta.env.VITE_GOOGLE_API_KEY || window.GOOGLE_API_KEY,
          discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
        });

        // Carregar a biblioteca do calendário
        await window.gapi.client.load('calendar', 'v3');
        resolve();
      } catch (error) {
        if (error instanceof Error) {
          logError(error, { 
            type: ErrorType.API, 
            code: 'gapi_init_failed',
            context: { component: 'googleCalendar', action: 'initApi' }
          });
        }
        reject(error);
      }
    });
  });
};

// Verifica se tem permissão para acessar o calendário
export const checkCalendarAccess = async (): Promise<boolean> => {
  const token = getAccessToken();
  if (!token) return false;

  try {
    if (!isGapiLoaded()) {
      await initGoogleCalendarApi();
    }

    // Configurar o token de acesso
    window.gapi.client.setToken({
      access_token: token
    });

    // Lista os calendários para verificar permissão
    const response = await window.gapi.client.calendar.calendarList.list({
      maxResults: 1
    });
    
    return response.status === 200;
  } catch (error) {
    // Se der erro 401 ou 403, provavelmente é falta de permissão
    console.error('Erro ao verificar acesso ao calendário:', error);
    return false;
  }
};

// O ID do evento vem do ID da tarefa: sincronizar de novo atualiza o mesmo evento em vez de duplicar.
// O Google só aceita a-v e 0-9 (base32hex); um UUID sem hífens já cabe.
export const eventIdFor = (taskId: string): string => {
  const plain = taskId.replace(/-/g, '').toLowerCase();
  if (/^[a-v0-9]{5,}$/.test(plain)) return plain;
  return 'task' + Array.from(taskId, c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
};

const pad = (n: number) => String(n).padStart(2, '0');
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Data sem hora (meia-noite local ou UTC) vira evento de dia inteiro. Os campos que não se usam vão
// como null para o patch conseguir trocar entre dia inteiro e horário.
const eventTimes = (value: string | Date) => {
  const start = new Date(value);
  const utcMidnight = start.toISOString().endsWith('T00:00:00.000Z');
  if (utcMidnight || (start.getHours() === 0 && start.getMinutes() === 0)) {
    const day = utcMidnight ? start.toISOString().slice(0, 10) : localDay(start);
    const next = new Date(`${day}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return { start: { date: day, dateTime: null }, end: { date: next.toISOString().slice(0, 10), dateTime: null } };
  }
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    start: { dateTime: start.toISOString(), timeZone, date: null },
    end: { dateTime: end.toISOString(), timeZone, date: null },
  };
};

// Cria ou atualiza o evento de uma tarefa no calendário principal.
const upsertEventFromTask = async (task: Task): Promise<string | null> => {
  try {
    // Cor por quadrante (índices 0-3, ver lib/quadrants): vermelho, azul, amarelo, cinza.
    const colorId = ['11', '9', '5', '8'][task.quadrant] ?? '1';
    const tags = task.tags?.length ? `\nTags: ${task.tags.join(', ')}` : '';
    const content = {
      summary: task.title,
      description: `${task.description || ''}\n\n--\nMatriz de Eisenhower: ${QUADRANT_LABELS[task.quadrant] ?? ''}${tags}`,
      colorId,
    };
    const eventId = eventIdFor(task.id);

    try {
      await window.gapi.client.calendar.events.insert({
        calendarId: 'primary',
        resource: { id: eventId, ...content, ...eventTimes(task.start_date ?? new Date()), reminders: { useDefault: true } } as never,
      });
    } catch (error) {
      if ((error as { status?: number }).status !== 409) throw error;
      // Já existe. Sem data na tarefa, o horário do evento fica como a pessoa deixou.
      // status 'confirmed' traz de volta um evento apagado no calendário.
      await window.gapi.client.calendar.events.patch({
        calendarId: 'primary',
        eventId,
        resource: { ...content, ...(task.start_date ? eventTimes(task.start_date) : {}), status: 'confirmed' },
      });
    }
    return eventId;
  } catch (error) {
    // Tratamento de erro
    const calendarError: GoogleCalendarError = {
      message: error instanceof Error ? error.message : 'Erro ao criar evento no Google Calendar'
    };
    
    if (error instanceof Error) {
      const googleError = error as GoogleApiError;
      calendarError.code = googleError.code || 'calendar_event_error';
      
      logError(error, {
        type: ErrorType.API,
        code: calendarError.code,
        context: {
          component: 'googleCalendar',
          action: 'upsertEventFromTask',
          taskInfo: {
            id: task.id,
            title: task.title,
            quadrant: task.quadrant
          }
        }
      });
    }
    
    toast({
      title: "Falha ao Sincronizar",
      description: calendarError.message,
      variant: "destructive"
    });
    
    return null;
  }
};

// Sincroniza múltiplas tarefas com o Google Calendar
export const syncTasksWithCalendar = async (tasks: Task[]): Promise<{
  success: boolean;
  synced: number;
  failed: number;
  errors?: GoogleCalendarError[];
}> => {
  if (!tasks.length) {
    return { success: true, synced: 0, failed: 0 };
  }

  const errors: GoogleCalendarError[] = [];
  let synced = 0;
  let failed = 0;

  try {
    // Inicializar API se necessário
    if (!isGapiLoaded()) {
      await initGoogleCalendarApi();
    }

    // Verificar acesso
    const hasAccess = await checkCalendarAccess();
    if (!hasAccess) {
      throw new Error('Sem permissão para acessar o Google Calendar');
    }

    // Para cada tarefa, criar um evento
    for (const task of tasks) {
      try {
        const eventId = await upsertEventFromTask(task);
        if (eventId) {
          synced++;
        } else {
          failed++;
        }
      } catch (err) {
        failed++;
        if (err instanceof Error) {
          const googleError = err as GoogleApiError;
          errors.push({
            code: googleError.code,
            message: err.message,
            details: { task: { id: task.id, title: task.title } }
          });
        }
      }
    }

    // Resultado geral
    const success = failed === 0;
    if (success) {
      toast({
        title: "Sincronização Concluída",
        description: `${synced} tarefas sincronizadas com o Google Calendar`,
      });
    } else {
      toast({
        title: "Sincronização Parcial",
        description: `${synced} tarefas sincronizadas, ${failed} falhas`,
        variant: "destructive"
      });
    }

    return { success, synced, failed, errors: errors.length ? errors : undefined };
  } catch (error) {
    // Erro geral na sincronização
    const errorMsg = error instanceof Error ? error.message : 'Erro desconhecido ao sincronizar com Google Calendar';
    
    if (error instanceof Error) {
      const googleError = error as GoogleApiError;
      logError(error, {
        type: ErrorType.API,
        code: 'calendar_sync_failed',
        context: {
          component: 'googleCalendar',
          action: 'syncTasksWithCalendar',
          tasksCount: tasks.length
        }
      });
    }
    
    toast({
      title: "Falha na Sincronização",
      description: errorMsg,
      variant: "destructive"
    });
    
    return {
      success: false,
      synced,
      failed: tasks.length - synced,
      errors: [{
        message: errorMsg,
        code: error instanceof Error ? (error as GoogleApiError).code : 'unknown_error'
      }]
    };
  }
};

// Exportar para uso global
export default {
  checkCalendarAccess,
  syncTasksWithCalendar
};
