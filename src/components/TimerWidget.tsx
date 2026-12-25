import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, Square, Settings, Volume2, VolumeX, Coffee, X, ChevronDown, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { QUADRANT_LABELS } from '@/lib/quadrants';

interface Task {
  id: string;
  title: string;
  quadrant: number;
  timeSpent?: number;
}

interface TimerStats {
  totalSessions: number;
  totalFocusTime: number;
  totalBreakTime: number;
  sessionsToday: number;
  timePerQuadrant: { [key: number]: number };
}

interface TimerWidgetProps {
  activeTask: Task | null;
  onTimerComplete: (taskId: string, timeSpent: number) => void;
  onTimerStart: (taskId: string) => void;
  onTimerStop: () => void;
  /** Tarefas abertas, para vincular o foco a uma delas (opcional). */
  tasks: Task[];
  /** Vincula (id) ou desvincula (null) uma tarefa sem iniciar o foco. */
  onPickTask?: (taskId: string | null) => void;
  /** Muda a cada clique no relógio de um cartão: inicia o timer da tarefa ativa. */
  startSignal?: number;
  /** Muda quando o usuário pede para parar o timer pelo cartão. */
  stopSignal?: number;
  /** Elemento (na barra do título, no desktop) onde o chip fica ancorado. */
  chipHost?: HTMLElement | null;
}

/** true quando a tela tem 1024px ou mais (a barra de navegação inferior some). */
function useIsDesktop() {
  const query = '(min-width: 1024px)';
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return matches;
}

const shortTitle = (title: string, max = 18) => (title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title);

const TIMER_DURATIONS = [
  { label: '15 min', value: 15 * 60 },
  { label: '25 min', value: 25 * 60 },
  { label: '45 min', value: 45 * 60 },
  { label: '60 min', value: 60 * 60 },
];

const BREAK_DURATIONS = {
  short: 5 * 60,
  long: 15 * 60,
};

export function TimerWidget({
  activeTask,
  onTimerComplete,
  onTimerStart,
  onTimerStop,
  tasks,
  onPickTask,
  startSignal = 0,
  stopSignal = 0,
  chipHost = null,
}: TimerWidgetProps) {
  const isDesktop = useIsDesktop();
  // O painel só abre quando o usuário pede (chip). Começa fechado e não cobre a matriz.
  const [panelOpen, setPanelOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [runningTask, setRunningTask] = useState<Task | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [totalTime, setTotalTime] = useState(25 * 60);
  const [selectedDuration, setSelectedDuration] = useState(25 * 60);
  const [isBreak, setIsBreak] = useState(false);
  const [breakType, setBreakType] = useState<'short' | 'long'>('short');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [stats, setStats] = useState<TimerStats>(() => {
    const saved = localStorage.getItem('pomodoro-stats');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
      const today = new Date().toDateString();
      if (parsed.lastDate !== today) {
        return { ...parsed, sessionsToday: 0, lastDate: today };
      }
      return parsed;
      } catch {
        console.warn('Estatísticas do Pomodoro ilegíveis; começando do zero.');
      }
    }
    return {
      totalSessions: 0,
      totalFocusTime: 0,
      totalBreakTime: 0,
      sessionsToday: 0,
      timePerQuadrant: { 0: 0, 1: 0, 2: 0, 3: 0 },
      lastDate: new Date().toDateString(),
    };
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number; maxHeight: number } | null>(null);

  const closePanel = useCallback((restoreFocus: boolean) => {
    setPanelOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // Desktop: o painel é fixo, ancorado abaixo do chip e nunca abaixo do cabeçalho fixo da página.
  useLayoutEffect(() => {
    if (!panelOpen || !isDesktop) {
      setPanelPos(null);
      return;
    }
    const update = () => {
      const chipEl = triggerRef.current?.closest('[data-testid="timer-widget-minimized"]') ?? triggerRef.current;
      if (!chipEl) return;
      const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      const r = chipEl.getBoundingClientRect();
      const top = Math.max(r.bottom + 8, headerBottom + 8);
      setPanelPos({ top, right: Math.max(8, window.innerWidth - r.right), maxHeight: Math.max(160, window.innerHeight - top - 16) });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [panelOpen, isDesktop]);

  // Esc e clique fora fecham o painel (Esc devolve o foco ao chip).
  useEffect(() => {
    if (!panelOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t) return;
      if (panelRef.current?.contains(t) || t.closest('[data-testid="timer-widget-minimized"]')) return;
      if (t.closest('[role="menu"], [data-radix-popper-content-wrapper]')) return;
      setPanelOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      closePanel(true);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [panelOpen, closePanel]);

  // Initialize audio
  useEffect(() => {
    audioRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2teleRMhLFm11+erYBsFKmCg0N2tYhsHO1+Xz+CsZB0KQGCUzN6rZB0KRGKSytyqZh4MRmSQyNqpZx8OR2WOxdipaCEPSGaNw9WnaiIPSmeMwdOlayMRTGmLv9GjbCQSTWqKvs+ibiYTT2uJvMyecCcUT22HusmbbikWUW6FtseYbyoXU3GDtMSVcCsYVHKBssKScywZVXR/sMCQdC0aV3V9rr2Ndi4bWHZ6rLqLdy8cWnh4qriJeDAeW3l1prWGejEfXXpzpLKDfDIgX3txoq+BfjMhYHxunqx+gDQiYn1rm6l7gjUjZH5pmqZ4hDYlZn9mmKR2hjcmaIFklqFzhzgoaoNilZ5xijkpbIRgk5tupDsrbYZdkZhriDwtb4dbj5VpijwucIhZjZJmjD4vcYlXjJBkjj8xc4tVio1ikEAydIxTiYpgkkEzdo5RiIdek0M1d49Ph4Rek0Q2eZFNhYFbkEY4epJLhH5ZjUg5fJRJg3tWjEo7fZZHgnlUi0s8f5hFgXZSiU09gJpDgHRQiE8+gZxBf3JNh1FAgJ0/fnBLhVNCgZ49fW5JhFRDgp87fGxHg1ZFg587e2pFgldGhJ84emhDgVlHhZ42eWZBgFpJhp40eGU/f1xKh500d2M9flxLiJwydmE8fV5MiZsxdV87e15NipsvcV45el1PjJouc1w4eVxQjZksclk3eFxRjpkrcFc2d1tSj5gqb1U1dlpTkJcob1Q0dFlUkZYnblIzdFhVkpUmbFEyclZWk5QlaVAycVVXlJMjZ08xb1RYlZIiZU0wblNZlpEhY0sub1JamZAgYEoub1FbnJAfXkguclFcnpAeXEcudFJeoY8dWkUvdlNfoo4cV0Qve1VhpI0bVUIxfldiqo0aU0AzgVljro0ZUEA0g1tlsI0YTz82hVxns44XTj44h11ptY4WTT46il5rt44VTD48jV9tu44UTD9Aj2BwvY4TTkBEkmFyv44ST0FHlWJ1wY4RUUJKmGN4w44QUkNNm2R7xY4PU0RQnmV/x44OVURZIT4=');
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Save stats to localStorage
  useEffect(() => {
    localStorage.setItem('pomodoro-stats', JSON.stringify(stats));
  }, [stats]);

  const playSound = useCallback(() => {
    if (soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => { });
    }
  }, [soundEnabled]);

  const startTimer = useCallback(() => {
    // Sem tarefa vinculada vira foco livre: conta o tempo, mas não registra em nenhuma tarefa.
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunningTask(activeTask);
    setIsRunning(true);
    setIsPaused(false);
    setTimeLeft(selectedDuration);
    setTotalTime(selectedDuration);
    setElapsedTime(0);
    setIsBreak(false);
    if (activeTask) onTimerStart(activeTask.id);

    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          playSound();
          return 0;
        }
        return prev - 1;
      });
      setElapsedTime((prev) => prev + 1);
    }, 1000);
  }, [activeTask, selectedDuration, onTimerStart, playSound]);

  const pauseTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPaused(true);
  }, []);

  const resumeTimer = useCallback(() => {
    if (!isRunning || !isPaused) return;

    setIsPaused(false);
    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          playSound();
          return 0;
        }
        return prev - 1;
      });
      if (!isBreak) {
        setElapsedTime((prev) => prev + 1);
      }
    }, 1000);
  }, [isRunning, isPaused, isBreak, playSound]);

  const stopTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const finished = isRunning ? runningTask : null;
    if (isRunning && elapsedTime > 0 && !isBreak) {
      if (finished) onTimerComplete(finished.id, elapsedTime);

      // Update stats
      setStats((prev) => ({
        ...prev,
        totalFocusTime: prev.totalFocusTime + elapsedTime,
        timePerQuadrant: finished
          ? { ...prev.timePerQuadrant, [finished.quadrant]: (prev.timePerQuadrant[finished.quadrant] || 0) + elapsedTime }
          : prev.timePerQuadrant,
      }));
    }

    setIsRunning(false);
    setIsPaused(false);
    setTimeLeft(selectedDuration);
    setElapsedTime(0);
    setIsBreak(false);
    onTimerStop();
  }, [isRunning, runningTask, elapsedTime, isBreak, selectedDuration, onTimerComplete, onTimerStop]);

  const startBreak = useCallback((type: 'short' | 'long') => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    const breakDuration = BREAK_DURATIONS[type];
    setBreakType(type);
    setIsBreak(true);
    setTimeLeft(breakDuration);
    setTotalTime(breakDuration);
    setIsPaused(false);

    // Update session count when starting break (means focus session completed)
    setStats((prev) => ({
      ...prev,
      totalSessions: prev.totalSessions + 1,
      sessionsToday: prev.sessionsToday + 1,
    }));

    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          playSound();
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          setIsBreak(false);
          setTimeLeft(selectedDuration);
          setTotalTime(selectedDuration);
          setIsRunning(false);
          return selectedDuration;
        }
        return prev - 1;
      });
    }, 1000);
  }, [selectedDuration, playSound]);

  // Handle timer completion
  useEffect(() => {
    if (isRunning && !isPaused && timeLeft === 0 && !isBreak) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      const finished = runningTask;
      if (finished) onTimerComplete(finished.id, elapsedTime);
      setStats((prev) => ({
        ...prev,
        totalFocusTime: prev.totalFocusTime + elapsedTime,
        timePerQuadrant: finished
          ? { ...prev.timePerQuadrant, [finished.quadrant]: (prev.timePerQuadrant[finished.quadrant] || 0) + elapsedTime }
          : prev.timePerQuadrant,
      }));

      setIsRunning(false);
      setElapsedTime(0);
      setTimeLeft(selectedDuration);
      onTimerStop();
    }
  }, [timeLeft, isRunning, isPaused, isBreak, runningTask, elapsedTime, selectedDuration, onTimerComplete, onTimerStop]);

  // Relógio do cartão: inicia direto (1 clique). Se outra tarefa estava em andamento, salva a sessão dela antes.
  useEffect(() => {
    if (startSignal <= 0 || !activeTask) return;
    if (isRunning) stopTimer();
    startTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startSignal]);

  // Botão de parar do cartão.
  useEffect(() => {
    if (stopSignal <= 0) return;
    if (isRunning) stopTimer();
    else onTimerStop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopSignal]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimeHours = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const progress = totalTime > 0 ? ((totalTime - timeLeft) / totalTime) * 100 : 0;

  const quadrantNames = QUADRANT_LABELS;

  const chipTask = isRunning ? runningTask : activeTask;
  const chipText = isBreak
    ? `Pausa · ${formatTime(timeLeft)}`
    : chipTask
      ? `${shortTitle(chipTask.title)} · ${formatTime(timeLeft)}`
      : `Cronômetro · ${formatTime(timeLeft)}`;
  // Sessão em andamento, pausada ou em intervalo: só então a faixa fixa aparece no celular.
  const sessionActive = isRunning || isBreak;

  // Pausar/retomar direto no chip (alvo de 44px no celular).
  const chipToggle = isRunning && !isBreak ? (
    <button
      type="button"
      onClick={isPaused ? resumeTimer : pauseTimer}
      className="inline-flex h-11 w-11 lg:h-9 lg:w-9 items-center justify-center rounded-lg text-[#4338ca] hover:bg-[#eef2ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f46e5]"
      aria-label={isPaused ? 'Retomar cronômetro' : 'Pausar cronômetro'}
      data-testid="button-chip-toggle"
    >
      {isPaused ? <Play className="h-4 w-4 fill-current" aria-hidden="true" /> : <Pause className="h-4 w-4 fill-current" aria-hidden="true" />}
    </button>
  ) : null;

  // Celular sem sessão: só um botão de relógio de 44px na linha do título (abre o painel).
  const compactIdle = !isDesktop && !sessionActive;

  const chip = (
    <div
      className={cn(
        'flex items-center gap-1 bg-white text-[#4338ca]',
        isDesktop
          ? 'h-[38px] rounded-lg border border-[#e5e7eb] pr-1 shadow-sm'
          : compactIdle
            ? 'h-11 rounded-lg border border-[#e5e7eb]'
            : 'op-timer-strip fixed inset-x-0 z-40 h-12 border-t border-[#e5e7eb] px-2 bottom-[calc(60px+env(safe-area-inset-bottom))]'
      )}
      data-testid="timer-widget-minimized"
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setPanelOpen((o) => !o)}
        aria-expanded={panelOpen}
        aria-controls="timer-panel"
        aria-label={`${chipText}. ${panelOpen ? 'Fechar' : 'Abrir'} detalhes do cronômetro`}
        data-testid="button-expand-timer"
        className={cn(
          'flex min-w-0 items-center gap-2 rounded-lg text-sm font-semibold hover:bg-[#f8fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f46e5]',
          compactIdle ? 'h-11 w-11 justify-center' : 'flex-1 px-3',
          !compactIdle && (isDesktop ? 'h-9' : 'h-11')
        )}
      >
        <Clock className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        {!compactIdle && <span className="truncate tabular-nums" aria-hidden="true">{chipText}</span>}
      </button>
      {chipToggle}
    </div>
  );

  const panel = panelOpen ? (
    <Card
      ref={panelRef}
      id="timer-panel"
      role="region"
      aria-label="Cronômetro"
      className={cn(
        'z-50 overflow-y-auto overscroll-contain border border-[#e5e7eb] bg-white shadow-xl rounded-xl',
        isDesktop
          ? 'fixed w-72'
          : cn(
              'fixed inset-x-2 max-h-[calc(100dvh-220px)]',
              sessionActive ? 'bottom-[calc(60px+48px+8px+env(safe-area-inset-bottom))]' : 'bottom-[calc(60px+8px+env(safe-area-inset-bottom))]'
            )
      )}
      style={isDesktop ? (panelPos ? { top: panelPos.top, right: panelPos.right, maxHeight: panelPos.maxHeight } : { visibility: 'hidden' }) : undefined}
      data-testid="timer-widget"
    >
      <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#f8fafc] py-1 pl-3 pr-1">
        <span className="text-sm font-semibold text-[#0f172a]">
          {isBreak ? `Pausa ${breakType === 'short' ? 'curta' : 'longa'}` : 'Pomodoro'}
        </span>
        <div className="flex items-center">
          <Button
            size="icon"
            variant="ghost"
            className="h-11 w-11 lg:h-8 lg:w-8 rounded-lg text-[#556478] hover:text-[#0f172a] hover:bg-[#e5e7eb]"
            onClick={() => setSoundEnabled(!soundEnabled)}
            data-testid="button-toggle-sound"
            aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-11 w-11 lg:h-8 lg:w-8 rounded-lg text-[#556478] hover:text-[#0f172a] hover:bg-[#e5e7eb]"
            onClick={() => closePanel(true)}
            data-testid="button-minimize-timer"
            aria-label="Fechar cronômetro"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-3 bg-white">
        <div className="flex flex-col items-center">
          <div className="relative w-24 h-24 mb-3">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
              <circle cx="56" cy="56" r="48" fill="none" stroke="#e5e7eb" strokeWidth="4" />
              <circle
                cx="56"
                cy="56"
                r="48"
                fill="none"
                stroke={isBreak ? '#22c55e' : '#4f46e5'}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 48}
                strokeDashoffset={2 * Math.PI * 48 - (progress / 100) * (2 * Math.PI * 48)}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-2xl font-semibold tabular-nums ${isBreak ? 'text-[#15803d]' : 'text-[#4f46e5]'}`} data-testid="text-timer-display">
                {formatTime(timeLeft)}
              </span>
              {isRunning && !isBreak && (
                <span className="text-xs text-[#556478] tabular-nums">+{formatTime(elapsedTime)}</span>
              )}
            </div>
          </div>

          {isRunning || isBreak ? (
            <p className="mb-3 w-full truncate px-2 text-center text-sm font-medium text-[#0f172a]" data-testid="text-active-task" title={runningTask?.title}>
              {isBreak ? 'Hora de descansar' : runningTask ? runningTask.title : 'Foco livre, sem tarefa vinculada'}
            </p>
          ) : (
            <div className="mb-3 w-full">
              <label htmlFor="timer-task-select" className="mb-1 block text-xs text-[#556478]">Vincular a uma tarefa (opcional)</label>
              <select
                id="timer-task-select"
                data-testid="select-timer-task"
                value={activeTask && tasks.some((t) => t.id === activeTask.id) ? activeTask.id : ''}
                onChange={(e) => onPickTask?.(e.target.value || null)}
                className="h-11 lg:h-9 w-full truncate rounded-lg border border-[#cbd5e1] bg-white px-2 text-sm text-[#0f172a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f46e5]"
              >
                <option value="">Sem tarefa (foco livre)</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex w-full items-center justify-center gap-2">
            {!isRunning ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="button-duration-selector"
                      aria-label={`Duração do foco: ${selectedDuration / 60} minutos`}
                      className="h-11 lg:h-9 min-w-[76px] rounded-lg border-[#e5e7eb] bg-transparent text-sm text-[#556478] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
                    >
                      <Settings className="h-4 w-4 mr-2" aria-hidden="true" />
                      {selectedDuration / 60}m
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                    <DropdownMenuLabel className="text-sm text-[#556478]">Duração do foco</DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-[#e5e7eb]" />
                    {TIMER_DURATIONS.map((duration) => (
                      <DropdownMenuItem
                        key={duration.value}
                        onClick={() => {
                          setSelectedDuration(duration.value);
                          setTimeLeft(duration.value);
                          setTotalTime(duration.value);
                        }}
                        data-testid={`menu-duration-${duration.value / 60}`}
                        className="min-h-[44px] lg:min-h-0 text-sm focus:bg-[#eef2ff] focus:text-[#4f46e5] cursor-pointer rounded-md"
                      >
                        {duration.label}
                        {selectedDuration === duration.value && <span className="ml-auto text-[#4f46e5]">✓</span>}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  onClick={startTimer}
                  data-testid="button-start-timer"
                  className="h-11 lg:h-9 flex-1 rounded-lg bg-[#4f46e5] px-4 text-sm font-medium text-white hover:bg-[#4338ca]"
                >
                  <Play className="h-4 w-4 mr-1.5 fill-current" aria-hidden="true" />
                  Iniciar
                </Button>
              </>
            ) : (
              <>
                {isPaused ? (
                  <Button onClick={resumeTimer} className="h-11 lg:h-9 flex-1 rounded-lg bg-[#4f46e5] text-sm font-medium text-white hover:bg-[#4338ca]" data-testid="button-resume-timer">
                    <Play className="h-4 w-4 mr-1.5 fill-current" aria-hidden="true" />
                    Retomar
                  </Button>
                ) : (
                  <Button onClick={pauseTimer} variant="outline" className="h-11 lg:h-9 flex-1 rounded-lg border-[#4f46e5] bg-transparent text-sm font-medium text-[#4f46e5] hover:bg-[#eef2ff]" data-testid="button-pause-timer">
                    <Pause className="h-4 w-4 mr-1.5 fill-current" aria-hidden="true" />
                    Pausar
                  </Button>
                )}
                <Button
                  onClick={stopTimer}
                  variant="destructive"
                  className="h-11 lg:h-9 rounded-lg bg-[#b91c1c] px-3 text-sm font-medium hover:bg-[#991b1b]"
                  data-testid="button-stop-timer"
                  title="Finalizar e salvar sessão"
                >
                  <Square className="h-4 w-4 mr-1.5 fill-current" aria-hidden="true" />
                  Finalizar
                </Button>
              </>
            )}
          </div>

          {!isRunning && !isBreak && (
            <div className="mt-2 grid w-full grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => startBreak('short')}
                className="h-11 lg:h-9 rounded-lg border-[#e5e7eb] px-2 text-sm text-[#15803d] hover:bg-[#f0fdf4] hover:border-[#86efac]"
                data-testid="button-short-break"
              >
                <Coffee className="h-4 w-4 mr-1.5" aria-hidden="true" />
                5m pausa
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => startBreak('long')}
                className="h-11 lg:h-9 rounded-lg border-[#e5e7eb] px-2 text-sm text-[#15803d] hover:bg-[#f0fdf4] hover:border-[#86efac]"
                data-testid="button-long-break"
              >
                <Coffee className="h-4 w-4 mr-1.5" aria-hidden="true" />
                15m pausa
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#e5e7eb] bg-[#f8fafc]">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          aria-expanded={showDetails}
          aria-controls="timer-details"
          data-testid="button-timer-details"
          className="flex h-11 lg:h-9 w-full items-center justify-between px-3 text-sm font-medium text-[#334155] hover:bg-[#f1f5f9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f46e5]"
        >
          Detalhes
          <ChevronDown className={cn('h-4 w-4 transition-transform', showDetails && 'rotate-180')} aria-hidden="true" />
        </button>

        {showDetails && (
          <div id="timer-details" className="px-3 pb-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-[#556478]">Estatísticas</span>
              <Badge variant="outline" className="rounded-full border-[#e5e7eb] bg-white px-2 py-0 text-xs text-[#4f46e5]" data-testid="badge-sessions-today">
                {stats.sessionsToday} sessões hoje
              </Badge>
            </div>

            <div className="mb-2 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e5e7eb] bg-[#e5e7eb]">
              <div className="flex flex-col bg-white p-2">
                <span className="mb-0.5 text-xs text-[#556478]">Total de foco</span>
                <span className="text-sm font-medium text-[#0f172a] tabular-nums" data-testid="text-total-focus">{formatTimeHours(stats.totalFocusTime)}</span>
              </div>
              <div className="flex flex-col bg-white p-2">
                <span className="mb-0.5 text-xs text-[#556478]">Sessões</span>
                <span className="text-sm font-medium text-[#0f172a] tabular-nums" data-testid="text-total-sessions">{stats.totalSessions}</span>
              </div>
            </div>

            <span className="mb-1.5 block text-xs text-[#556478]">Tempo por quadrante</span>
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((q) => (
                <div key={q} className="flex items-center justify-between rounded-md border border-[#e5e7eb] bg-white p-1.5 text-xs">
                  <span className={`font-medium ${q === 0 ? 'text-[#b91c1c]' : q === 1 ? 'text-[#1d4ed8]' : q === 2 ? 'text-[#b45309]' : 'text-[#556478]'}`}>{quadrantNames[q]}</span>
                  <span className="text-[#334155] tabular-nums" data-testid={`text-quadrant-${q}-time`}>
                    {formatTimeHours(stats.timePerQuadrant[q] || 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  ) : null;

  // O painel vai para o body: assim o `position: fixed` não depende de nenhum ancestral com transform.
  const panelPortal = panel ? createPortal(panel, document.body) : null;

  // Desktop, e celular sem sessão: o chip fica ancorado na linha do título.
  if (isDesktop || compactIdle) {
    if (!chipHost) return null;
    return <>{createPortal(chip, chipHost)}{panelPortal}</>;
  }

  // Celular com sessão em andamento, pausada ou em intervalo: faixa acima da barra de navegação.
  return <>{chip}{panelPortal}</>;
}
