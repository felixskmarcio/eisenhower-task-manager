import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarIcon, RefreshCw, Check, AlertTriangle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useTags } from '@/contexts/TagContext';
import { syncTasksWithCalendar, checkCalendarAccess } from '@/services/googleCalendar';
import { getCalendarAccessToken as getAccessToken } from '@/services/googleIdentity';
import GoogleCalendarErrorDisplay from './GoogleCalendarErrorDisplay';

interface GoogleCalendarSyncButtonProps {
  tasks: Array<{
    id: string;
    title: string;
    description?: string;
    quadrant: number;
    start_date?: string | null;
    completed: boolean;
    tags?: string[];
  }>;
  className?: string;
}

const GoogleCalendarSyncButton: React.FC<GoogleCalendarSyncButtonProps> = ({
  tasks,
  className = ''
}) => {
  const { getTagById } = useTags();
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [syncError, setSyncError] = useState<{
    code?: string;
    message: string;
    details?: Record<string, unknown>;
  } | null>(null);

  // Verificar se o usuário está conectado quando o componente montar
  useEffect(() => {
    checkConnection();
  }, []);
  
  // Verificar conexão com o Google Calendar
  const checkConnection = async () => {
    const token = getAccessToken();
    
    if (!token) {
      setIsConnected(false);
      return;
    }
    
    try {
      const hasAccess = await checkCalendarAccess();
      setIsConnected(hasAccess);
    } catch (error) {
      console.error("Erro ao verificar acesso ao Google Calendar:", error);
      setIsConnected(false);
    }
  };
  
  // Só as pendentes; as já sincronizadas são atualizadas, não duplicadas.
  const getTasksToSync = () => tasks.filter(task => !task.completed);

  // Sincronizar tarefas com o Google Calendar
  const handleSync = async () => {
    setSyncError(null);
    setIsLoading(true);
    
    const tasksToSync = getTasksToSync();
    
    // Verificar se há tarefas para sincronizar
    if (tasksToSync.length === 0) {
      toast({
        title: "Nenhuma tarefa para sincronizar",
        description: "Não há tarefas para sincronizar no momento.",
      });
      setIsLoading(false);
      return;
    }
    
    try {
      // Sincronizar tarefas
      const result = await syncTasksWithCalendar(
        tasksToSync.map(task => ({ ...task, tags: task.tags?.map(id => getTagById(id)?.name ?? id) })),
      );
      
      if (!result.success && result.errors?.length) {
        setSyncError(result.errors[0]);
      }
    } catch (error) {
      if (error instanceof Error) {
        setSyncError({
          code: 'sync_failed',
          message: error.message,
          details: { 
            tasks: tasksToSync.length,
            error: error.toString() 
          }
        });
      } else {
        setSyncError({
          code: 'unknown_error',
          message: 'Erro desconhecido durante a sincronização.'
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Tentar novamente a sincronização
  const handleRetry = () => {
    setSyncError(null);
    handleSync();
  };

  if (isConnected === null) {
    // Ainda verificando conexão
    return (
      <Button
        variant="outline"
        size="sm"
        disabled
        className={`flex items-center gap-2 ${className}`}
      >
        <RefreshCw size={16} className="animate-spin" />
        <span>Verificando...</span>
      </Button>
    );
  }

  if (!isConnected) {
    // Não conectado ao Google
    return (
      <Button
        variant="outline"
        size="sm"
        className={`text-amber-600 border-amber-200 hover:bg-amber-50 flex items-center gap-2 ${className}`}
        onClick={() => toast({
          title: "Não conectado ao Google",
          description: "Acesse as configurações e conecte-se ao Google para sincronizar tarefas.",
          variant: "destructive",
        })}
      >
        <AlertTriangle size={16} />
        <span>Não conectado</span>
      </Button>
    );
  }

  return (
    <div className={className}>
      {syncError && (
        <div className="mb-4">
          <GoogleCalendarErrorDisplay
            error={syncError}
            onRetry={handleRetry}
          />
        </div>
      )}
      
      <Button
        variant="outline"
        size="sm"
        onClick={handleSync}
        disabled={isLoading}
        className="flex items-center gap-2 text-primary"
      >
        {isLoading ? (
          <>
            <RefreshCw size={16} className="animate-spin" />
            <span>Sincronizando...</span>
          </>
        ) : (
          <>
            <CalendarIcon size={16} />
            <span>Sincronizar com Google Calendar</span>
          </>
        )}
      </Button>
    </div>
  );
};

export default GoogleCalendarSyncButton; 