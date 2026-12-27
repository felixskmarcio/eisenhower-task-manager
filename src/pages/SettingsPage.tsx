import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card } from "../components/ui/card";
import { Separator } from "../components/ui/separator";
import { Settings, Moon, Sun, Palette, Calendar as CalendarIcon, Save, User, Key, Bell, ChevronRight, Eye, EyeOff } from "lucide-react";

import { Button } from '../components/ui/button';
import { toast } from '../hooks/use-toast';
import { requestCalendarAccessToken, getCalendarAccessToken, clearCalendarAccessToken } from '../services/googleIdentity';
import GoogleCalendarErrorDisplay from '../components/GoogleCalendarErrorDisplay';
import GoogleCalendarSyncButton from '../components/GoogleCalendarSyncButton';
import UserProfileCard from '../components/UserProfileCard';
import { useAuth } from '../contexts/AuthContext';
import { getTasks } from '../services/database';

interface Task {
  id: string;
  title: string;
  description?: string;
  quadrant: number;
  completed: boolean;
  start_date?: string | null;
  tags?: string[];
}

const SettingsPage = () => {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [calendarConnected, setCalendarConnected] = useState(() => getCalendarAccessToken() !== null);
  const [googleError, setGoogleError] = useState<{ code?: string; message: string; details?: Record<string, unknown> } | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);

  // Busca no servidor: a cópia local pode estar vazia ou antiga se a matriz não foi aberta.
  useEffect(() => {
    if (!user?.id || !calendarConnected) return;
    let cancelled = false;
    void getTasks(user.id).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) {
        toast({ title: 'Não foi possível carregar as tarefas', description: error?.message, variant: 'destructive' });
        return;
      }
      setTasks(data.map(t => ({ ...t, id: t.id as string, description: t.description ?? undefined, tags: t.tags ?? [] })));
    });
    return () => { cancelled = true; };
  }, [user?.id, calendarConnected]);

  const handleConnectCalendar = async () => {
    try {
      setIsLoading(true);
      setGoogleError(null);
      await requestCalendarAccessToken();
      setCalendarConnected(true);
      toast({ title: 'Conectado', description: 'Google Calendar conectado com sucesso.' });
    } catch (error) {
      console.error('Erro ao conectar com o Google Calendar:', error);
      setGoogleError({
        message: error instanceof Error ? error.message : 'Não foi possível conectar ao Google Calendar.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnectCalendar = () => {
    clearCalendarAccessToken();
    setCalendarConnected(false);
    toast({ title: 'Desconectado', description: 'Google Calendar desconectado.' });
  };

  return (
    <div className="min-h-screen bg-transparent text-[#0f172a] font-sans selection:bg-[#4f46e5] selection:text-[#0f172a] pb-8 px-4 sm:px-6 md:px-8 relative">
      <div className="container mx-auto max-w-2xl animate-in fade-in duration-500">
        <PageHeader title="Configurações" subtitle="Perfil, conta e integrações." />

        <UserProfileCard />

        <Card className="p-6 mb-8 bg-white border-[#e5e7eb] rounded-lg shadow-none">
          <h2 className="text-lg font-bold mb-2 flex items-center gap-2 text-[#0f172a] uppercase tracking-wide">
            <CalendarIcon className="h-4 w-4 text-[#4f46e5]" />
            Google Calendar
          </h2>
          <Separator className="my-4 bg-[#f1f5f9]" />

          <div>
            {googleError && (
              <div className="mb-4">
                <GoogleCalendarErrorDisplay
                  error={googleError}
                  onRetry={() => handleConnectCalendar()}
                />
              </div>
            )}

            {calendarConnected ? (
              <div className="bg-[#f8fafc] border border-[#e5e7eb] p-5 rounded-lg">
                <div className="flex items-center gap-2 text-[#4f46e5] mb-3 font-medium font-mono text-sm">
                  <CalendarIcon size={16} />
                  <span>Google Calendar conectado</span>
                </div>
                <p className="text-xs text-[#556478] mb-4 leading-relaxed font-mono uppercase">
                  STATUS: ONLINE | SYNC: ENABLED
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnectCalendar}
                  className="rounded-lg border-red-200 text-red-600 hover:text-red-600 hover:bg-red-50 hover:border-red-500/50 transition-all uppercase text-xs font-bold tracking-wider"
                >
                  Desconectar
                </Button>
                <div className="mt-4 pt-4 border-t border-[#e5e7eb]">
                  <h4 className="text-xs font-bold mb-3 text-[#0f172a] uppercase tracking-wider">Sincronização Calendar</h4>
                  <p className="text-xs text-[#556478] mb-3 font-mono">
                    &gt; Sincronize tarefas locais com Google Calendar.
                  </p>

                  <GoogleCalendarSyncButton
                    tasks={tasks}
                    className="w-full mt-2"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#556478] mb-4 leading-relaxed">
                  Conecte o Google Calendar para sincronizar suas tarefas.
                </p>
                <Button
                  onClick={handleConnectCalendar}
                  className="w-full bg-[#4f46e5] text-white hover:bg-[#4338ca] rounded-lg font-semibold border-none h-auto min-h-12 px-3 py-2 whitespace-normal"
                  disabled={isLoading}
                >
                  <CalendarIcon className="h-4 w-4" aria-hidden="true" />
                  {isLoading ? 'Conectando...' : 'Conectar Google Calendar'}
                </Button>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-6 bg-white border-[#e5e7eb] rounded-lg shadow-none">
          <h2 className="text-lg font-bold mb-2 text-[#0f172a] uppercase tracking-wide">Sobre</h2>
          <Separator className="my-4 bg-[#f1f5f9]" />
          <p className="text-xs font-bold mb-3 text-[#4f46e5]">
            Versão 1.3.0
          </p>
          <p className="text-sm text-[#556478] leading-relaxed max-w-prose">
            Organize suas tarefas pela Matriz de Eisenhower: o que fazer agora, agendar, delegar ou eliminar.
          </p>
        </Card>
      </div>
    </div>
  );
};

export default SettingsPage;
