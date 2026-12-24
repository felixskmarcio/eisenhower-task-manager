import { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Pause, Square, Settings, Volume2, VolumeX, Coffee, RotateCcw, X, Minimize2, Maximize2, Clock } from 'lucide-react';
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
  tasks: Task[];
  /** Muda a cada vez que o usuário escolhe uma tarefa: abre o widget. */
  openSignal?: number;
}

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
  openSignal = 0
}: TimerWidgetProps) {
  // Recolhido por padrão para não cobrir a matriz; a escolha do usuário é lembrada.
  const [isMinimized, setIsMinimizedState] = useState(() => localStorage.getItem('pomodoro-minimized') !== 'false');
  const setIsMinimized = useCallback((value: boolean) => {
    localStorage.setItem('pomodoro-minimized', String(value));
    setIsMinimizedState(value);
  }, []);

  useEffect(() => {
    if (openSignal > 0) setIsMinimizedState(false);
  }, [openSignal]);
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
    if (!activeTask) return;

    setIsRunning(true);
    setIsPaused(false);
    setTimeLeft(selectedDuration);
    setTotalTime(selectedDuration);
    setElapsedTime(0);
    setIsBreak(false);
    onTimerStart(activeTask.id);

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

    if (activeTask && elapsedTime > 0 && !isBreak) {
      onTimerComplete(activeTask.id, elapsedTime);

      // Update stats
      setStats((prev) => ({
        ...prev,
        totalFocusTime: prev.totalFocusTime + elapsedTime,
        timePerQuadrant: {
          ...prev.timePerQuadrant,
          [activeTask.quadrant]: (prev.timePerQuadrant[activeTask.quadrant] || 0) + elapsedTime,
        },
      }));
    }

    setIsRunning(false);
    setIsPaused(false);
    setTimeLeft(selectedDuration);
    setElapsedTime(0);
    setIsBreak(false);
    onTimerStop();
  }, [activeTask, elapsedTime, isBreak, selectedDuration, onTimerComplete, onTimerStop]);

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

      if (activeTask) {
        onTimerComplete(activeTask.id, elapsedTime);
        setStats((prev) => ({
          ...prev,
          totalFocusTime: prev.totalFocusTime + elapsedTime,
          timePerQuadrant: {
            ...prev.timePerQuadrant,
            [activeTask.quadrant]: (prev.timePerQuadrant[activeTask.quadrant] || 0) + elapsedTime,
          },
        }));
      }

      setIsRunning(false);
    }
  }, [timeLeft, isRunning, isPaused, isBreak, activeTask, elapsedTime, onTimerComplete]);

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
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const quadrantNames = ['Fazer', 'Agendar', 'Delegar', 'Eliminar'];
  const quadrantColors = ['text-red-500', 'text-blue-500', 'text-yellow-500', 'text-gray-500'];

  if (isMinimized) {
    return (
      <div
        className="fixed right-4 z-50 bottom-[calc(72px+env(safe-area-inset-bottom))] lg:bottom-4"
        data-testid="timer-widget-minimized"
      >
        <Button
          variant="default"
          className={cn(
            "h-12 px-4 rounded-xl shadow-lg border border-[#e5e7eb]",
            isRunning && !isPaused && "animate-pulse",
            "bg-white text-[#4f46e5] hover:bg-[#f8fafc]"
          )}
          onClick={() => setIsMinimized(false)}
          data-testid="button-expand-timer"
        >
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span className="text-sm font-semibold tabular-nums">{formatTime(timeLeft)}</span>
          </div>
        </Button>
      </div>
    );
  }

  return (
    <Card
      className="fixed z-50 shadow-xl border bg-white border-[#e5e7eb] rounded-xl overflow-y-auto overscroll-contain inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] max-h-[calc(100dvh-140px)] sm:left-auto sm:right-4 sm:w-72 lg:bottom-4 lg:max-h-[calc(100dvh-96px)]"
      data-testid="timer-widget"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-2.5 border-b border-[#e5e7eb] bg-[#f8fafc]">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-[#4f46e5]" />
          <span className="font-semibold text-xs text-[#0f172a]">
            {isBreak ? `Pausa ${breakType === 'short' ? 'curta' : 'longa'}` : 'Pomodoro'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 rounded-lg text-[#556478] hover:text-[#0f172a] hover:bg-[#e5e7eb]"
            onClick={() => setSoundEnabled(!soundEnabled)}
            data-testid="button-toggle-sound"
            aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 rounded-lg text-[#556478] hover:text-[#0f172a] hover:bg-[#e5e7eb]"
            onClick={() => setIsMinimized(true)}
            data-testid="button-minimize-timer"
            aria-label="Recolher Pomodoro"
          >
            <Minimize2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Timer Display */}
      <div className="p-4 bg-white">
        <div className="flex flex-col items-center">
          {/* Circular Progress */}
          <div className="relative w-28 h-28 mb-4">
            <div className="absolute inset-0 rounded-full border border-[#e5e7eb]"></div>
            <svg className="w-full h-full transform -rotate-90">
              {/* Background circle */}
              <circle
                cx="56"
                cy="56"
                r="48"
                fill="none"
                stroke="#e5e7eb"
                strokeWidth="4"
              />
              {/* Progress circle */}
              <circle
                cx="56"
                cy="56"
                r="48"
                fill="none"
                stroke={isBreak ? "#22c55e" : "#4f46e5"}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 48}
                strokeDashoffset={2 * Math.PI * 48 - (progress / 100) * (2 * Math.PI * 48)}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-2xl font-semibold tabular-nums ${isBreak ? "text-[#15803d]" : "text-[#4f46e5]"}`} data-testid="text-timer-display">
                {formatTime(timeLeft)}
              </span>
              {isRunning && !isBreak && (
                <span className="text-[10px] text-[#556478] mt-1 bg-[#f1f5f9] px-2 py-0.5 rounded-full tabular-nums">
                  +{formatTime(elapsedTime)}
                </span>
              )}
            </div>
          </div>

          {/* Active Task */}
          {activeTask && (
            <div className="text-center mb-4 w-full px-2">
              <div className="inline-flex items-center gap-2 mb-1 px-2 py-0.5 border border-[#e5e7eb] bg-[#f8fafc] rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] animate-pulse"></div>
                <span className="text-[10px] uppercase text-[#556478] tracking-wide">Tarefa ativa</span>
              </div>
              <p className="font-medium text-xs text-[#0f172a] truncate mt-1" data-testid="text-active-task">
                {activeTask.title}
              </p>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center gap-2 mb-2 w-full justify-center">
            {!isRunning ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="button-duration-selector"
                      className="rounded-lg border-[#e5e7eb] bg-transparent text-[#556478] hover:bg-[#f1f5f9] hover:text-[#0f172a] h-8 min-w-[70px] text-xs"
                    >
                      <Settings className="h-3 w-3 mr-2" />
                      {selectedDuration / 60}m
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
                    <DropdownMenuLabel className="uppercase text-xs text-[#556478]">Duração do foco</DropdownMenuLabel>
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
                        className="text-xs focus:bg-[#eef2ff] focus:text-[#4f46e5] cursor-pointer rounded-md"
                      >
                        {duration.label}
                        {selectedDuration === duration.value && <span className="ml-auto text-[#4f46e5]">✓</span>}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  onClick={startTimer}
                  disabled={!activeTask}
                  data-testid="button-start-timer"
                  className="rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-medium h-8 px-4 text-xs flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play className="h-3 w-3 mr-1.5 fill-current" />
                  Iniciar
                </Button>
              </>
            ) : (
              <>
                {isPaused ? (
                  <Button onClick={resumeTimer} className="rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-medium h-8 text-xs flex-1" data-testid="button-resume-timer">
                    <Play className="h-3 w-3 mr-1.5 fill-current" />
                    Retomar
                  </Button>
                ) : (
                  <Button onClick={pauseTimer} variant="outline" className="rounded-lg border-[#4f46e5] text-[#4f46e5] bg-transparent hover:bg-[#eef2ff] font-medium h-8 text-xs flex-1" data-testid="button-pause-timer">
                    <Pause className="h-3 w-3 mr-1.5 fill-current" />
                    Pausar
                  </Button>
                )}
                <Button
                  onClick={stopTimer}
                  variant="destructive"
                  className="rounded-lg h-8 px-2 text-[10px] bg-[#ef4444] hover:bg-[#dc2626] font-medium"
                  data-testid="button-stop-timer"
                  title="Finalizar e salvar sessão"
                >
                  <Square className="h-3 w-3 mr-1.5 fill-current" />
                  Finalizar
                </Button>
              </>
            )}
          </div>

          {/* Break Buttons */}
          {!isRunning && !isBreak && (
            <div className="grid grid-cols-2 gap-2 w-full mt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => startBreak('short')}
                className="rounded-lg border-[#e5e7eb] text-[#15803d] hover:bg-[#f0fdf4] hover:border-[#86efac] text-[10px] h-7 px-2"
                data-testid="button-short-break"
              >
                <Coffee className="h-3 w-3 mr-1.5" />
                5m pausa
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => startBreak('long')}
                className="rounded-lg border-[#e5e7eb] text-[#15803d] hover:bg-[#f0fdf4] hover:border-[#86efac] text-[10px] h-7 px-2"
                data-testid="button-long-break"
              >
                <Coffee className="h-3 w-3 mr-1.5" />
                15m pausa
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Stats Section */}
      <div className="border-t border-[#e5e7eb] p-3 bg-[#f8fafc]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] uppercase text-[#556478] tracking-wide">Estatísticas</span>
          <Badge variant="outline" className="text-[9px] rounded-full border-[#e5e7eb] text-[#4f46e5] bg-white px-1.5 py-0" data-testid="badge-sessions-today">
            {stats.sessionsToday} sessões
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-px bg-[#e5e7eb] mb-2 border border-[#e5e7eb] rounded-lg overflow-hidden">
          <div className="flex flex-col p-1.5 bg-white">
            <span className="text-[9px] text-[#556478] uppercase mb-0.5">Total foco</span>
            <span className="text-xs text-[#0f172a] font-medium tabular-nums" data-testid="text-total-focus">{formatTimeHours(stats.totalFocusTime)}</span>
          </div>
          <div className="flex flex-col p-1.5 bg-white">
            <span className="text-[9px] text-[#556478] uppercase mb-0.5">Sessões</span>
            <span className="text-xs text-[#0f172a] font-medium tabular-nums" data-testid="text-total-sessions">{stats.totalSessions}</span>
          </div>
        </div>

        {/* Time per quadrant */}
        <div>
          <span className="text-[9px] uppercase text-[#556478] tracking-wide mb-1.5 block">Distribuição por quadrante</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[0, 1, 2, 3].map((q) => (
              <div key={q} className="flex items-center justify-between text-[9px] p-1 border border-[#e5e7eb] bg-white rounded-md">
                <span className={`uppercase font-medium ${q === 0 ? 'text-[#b91c1c]' :
                  q === 1 ? 'text-[#1d4ed8]' :
                    q === 2 ? 'text-[#b45309]' :
                      'text-[#556478]'
                  }`}>{quadrantNames[q]}</span>
                <span className="text-[#334155] tabular-nums" data-testid={`text-quadrant-${q}-time`}>
                  {formatTimeHours(stats.timePerQuadrant[q] || 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
