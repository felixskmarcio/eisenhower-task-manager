
import React, { useState, useEffect } from 'react';
import { PageHeader } from '../components/PageHeader';
import { BarChart2, ClipboardList, Clock, CheckCircle, Activity, PieChart as PieChartIcon, Target, Zap } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, LabelList } from 'recharts';
import { formatDate } from '../utils/dateUtils';
import { getTasks } from '../services/database';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { Task as DatabaseTask } from '../services/types';
import { QUADRANT_LABELS } from '../lib/quadrants';

// Define uma interface local para a Task que será usada no dashboard
interface Task {
  id: string;
  title: string;
  description?: string;
  urgency: number;
  importance: number;
  quadrant: number;
  completed: boolean;
  createdAt: Date;
  completedAt: Date | null;
}

// Função para converter os dados do formato do banco para o formato usado no dashboard
const convertTasksFormat = (tasks: DatabaseTask[]): Task[] => {
  return tasks.map(task => ({
    id: task.id || '',
    title: task.title || '',
    description: task.description || '',
    urgency: task.urgency,
    importance: task.importance,
    quadrant: task.quadrant,
    completed: task.completed,
    createdAt: new Date(task.created_at || new Date()),
    completedAt: task.completed_at ? new Date(task.completed_at) : null
  }));
};

const ProductivityDashboard = () => {
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('week');

  // Usando React Query para buscar as tarefas
  const { data: tasksData, isLoading, error } = useQuery({
    queryKey: ['tasks', 'dashboard'],
    queryFn: async () => {
      const { data, error } = await getTasks();
      if (error) {
        throw new Error(`Erro ao buscar tarefas: ${error.message}`);
      }
      return data || [];
    },
    staleTime: 30000, // 30 segundos
  });

  // Mostrar erro se houver
  useEffect(() => {
    if (error) {
      console.error('Erro ao carregar tarefas:', error);
      toast.error(`Não foi possível carregar os dados: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
    }
  }, [error]);

  // Converter os dados do formato do banco para o formato usado no dashboard
  const tasks = tasksData ? convertTasksFormat(tasksData) : [];

  // Período: "criadas" usa a data de criação; "concluídas" usa a data de conclusão.
  const cutoffDate = (() => {
    const d = new Date();
    if (period === 'week') d.setDate(d.getDate() - 7);
    else if (period === 'month') d.setMonth(d.getMonth() - 1);
    else return null;
    return d;
  })();
  const inPeriod = (date: Date | null) => !!date && (!cutoffDate || date >= cutoffDate);

  const createdTasks = tasks.filter(t => inPeriod(t.createdAt));
  const completedTasks = tasks.filter(t => t.completed && inPeriod(t.completedAt ?? t.createdAt));
  const openTasks = tasks.filter(t => !t.completed);

  const QUADRANT_NAMES = [...QUADRANT_LABELS];
  // Mesmas cores dos quadrantes na matriz; o nome sempre aparece junto (cor nunca é a única pista).
  const COLORS = ['#dc2626', '#2563eb', '#b45309', '#475569'];

  const completedTasksByQuadrant = QUADRANT_NAMES.map((name, q) => ({
    name,
    value: completedTasks.filter(t => t.quadrant === q).length,
  }));
  const openTasksByQuadrant = QUADRANT_NAMES.map((name, q) => ({
    name,
    value: openTasks.filter(t => t.quadrant === q).length,
  }));

  // Tempo médio entre criar e concluir, sobre as tarefas concluídas no período. Sem concluídas: sem número.
  const withDuration = completedTasks.filter(t => t.completedAt);
  const averageDays = withDuration.length
    ? withDuration.reduce((sum, t) => sum + Math.max(0, (t.completedAt!.getTime() - t.createdAt.getTime()) / 86400000), 0) / withDuration.length
    : null;
  const formatAverage = (days: number) =>
    days < 1 ? 'menos de 1 dia' : `${days.toFixed(1).replace('.', ',')} ${days >= 1.95 ? 'dias' : 'dia'}`;

  // Últimos 7 dias, sempre sobre todas as tarefas (independe do filtro de período).
  const sameDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const timelineData = Array.from({ length: 7 }, (_, k) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - k));
    return {
      date: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      Criadas: tasks.filter(t => sameDay(t.createdAt, date)).length,
      Concluídas: tasks.filter(t => t.completedAt && sameDay(t.completedAt, date)).length,
    };
  });
  const timelineEmpty = timelineData.every(d => d.Criadas === 0 && d.Concluídas === 0);

  const recentlyCompletedTasks = [...completedTasks]
    .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
    .slice(0, 5);

  const periodLabel = period === 'week' ? 'nos últimos 7 dias' : period === 'month' ? 'nos últimos 30 dias' : 'desde o início';
  const completedEmpty = completedTasksByQuadrant.every(q => q.value === 0);
  const openEmpty = openTasks.length === 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-transparent text-[#4f46e5]">
        <div className="flex flex-col items-center gap-4">
          <Zap className="w-8 h-8 animate-pulse" />
          <span className="text-sm animate-pulse">Carregando...</span>
        </div>
      </div>
    );
  }

  const kpis = [
    { label: 'Criadas', val: String(createdTasks.length), sub: periodLabel, icon: ClipboardList, color: 'text-[#0f172a]' },
    { label: 'Concluídas', val: String(completedTasks.length), sub: periodLabel, icon: CheckCircle, color: 'text-[#4f46e5]' },
    { label: 'Em aberto agora', val: String(openTasks.length), sub: 'de todos os períodos', icon: Target, color: 'text-[#0f172a]' },
    {
      label: 'Tempo até concluir',
      val: averageDays === null ? '—' : formatAverage(averageDays),
      sub: averageDays === null ? 'ainda sem tarefas concluídas' : 'em média, da criação à conclusão',
      icon: Clock,
      color: 'text-[#0f172a]',
    },
  ];

  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    color: '#0f172a',
    fontFamily: 'Geist, system-ui, sans-serif',
    fontSize: '12px',
  };

  const EmptyNote = ({ children }: { children: React.ReactNode }) => (
    <p className="absolute inset-0 flex items-center justify-center text-center text-sm text-[#556478] px-6 z-10 bg-white">
      {children}
    </p>
  );

  return (
    <div className="min-h-screen bg-transparent text-[#0f172a] px-6 lg:px-12 pb-6 lg:pb-12 font-sans selection:bg-[#4f46e5] selection:text-white">
      <div className="relative z-10 max-w-7xl mx-auto">

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 [&_.op-page-header]:mb-0">
          <PageHeader
            title="Produtividade"
            subtitle="Veja quantas tarefas você criou e concluiu."
            back={{ to: '/matrix', label: 'Voltar para a matriz' }}
          />

          <div role="group" aria-label="Período" className="flex border border-[#e5e7eb] bg-white">
            {[
              { id: 'week', label: '7 dias' },
              { id: 'month', label: '30 dias' },
              { id: 'all', label: 'Tudo' }
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id as 'week' | 'month' | 'all')}
                aria-pressed={period === p.id}
                className={`px-4 py-2 min-h-[44px] text-sm transition-all ${period === p.id
                  ? 'bg-[#4f46e5] text-white font-semibold'
                  : 'text-[#556478] hover:text-[#0f172a] hover:bg-[#f1f5f9]'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Números do período */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="bg-white border border-[#e5e7eb] p-5">
              <div className="flex justify-between items-start mb-3">
                <span className="text-sm font-medium text-[#556478]">{kpi.label}</span>
                <kpi.icon className="w-4 h-4 text-[#556478]" aria-hidden="true" />
              </div>
              <div className={`text-2xl font-bold ${kpi.color} tabular-nums`}>{kpi.val}</div>
              <div className="mt-1 text-xs text-[#556478]">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Criadas e concluídas por dia */}
        <div className="bg-white border border-[#e5e7eb] p-6 mb-8">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
            <div>
              <h2 className="font-semibold text-base flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#4f46e5]" aria-hidden="true" />
                Tarefas criadas e concluídas por dia
              </h2>
              <p className="text-xs text-[#556478] mt-1">Sempre os últimos 7 dias, não muda com o período escolhido.</p>
            </div>
            <ul className="flex gap-4 list-none p-0 m-0" aria-label="Legenda">
              <li className="flex items-center gap-2 text-xs text-[#556478]">
                <svg width="24" height="10" aria-hidden="true"><line x1="0" y1="5" x2="24" y2="5" stroke="#475569" strokeWidth="2" strokeDasharray="4 3" /><circle cx="12" cy="5" r="3" fill="#475569" /></svg>
                Criadas
              </li>
              <li className="flex items-center gap-2 text-xs text-[#556478]">
                <svg width="24" height="10" aria-hidden="true"><line x1="0" y1="5" x2="24" y2="5" stroke="#4f46e5" strokeWidth="2.5" /><rect x="8" y="1" width="8" height="8" fill="#4f46e5" /></svg>
                Concluídas
              </li>
            </ul>
          </div>

          <div
            className="h-[260px] w-full relative"
            role="img"
            aria-label={`Tarefas por dia nos últimos 7 dias. ${timelineData.map(d => `${d.date}: ${d.Criadas} criadas, ${d.Concluídas} concluídas`).join('; ')}.`}
          >
            {timelineEmpty && <EmptyNote>Nenhuma tarefa criada ou concluída nos últimos 7 dias.</EmptyNote>}
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timelineData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="date" stroke="#556478" fontSize={12} tickLine={false} axisLine={false} dy={8} />
                <YAxis stroke="#556478" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
                <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: '#0f172a' }} />
                <Line type="monotone" dataKey="Criadas" stroke="#475569" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: '#475569' }} isAnimationActive={false} />
                <Line type="monotone" dataKey="Concluídas" stroke="#4f46e5" strokeWidth={2.5} dot={<SquareDot />} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {/* Concluídas por quadrante */}
          <div className="bg-white border border-[#e5e7eb] p-6 flex flex-col">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#4f46e5]" aria-hidden="true" />
              Concluídas por quadrante
            </h2>
            <p className="text-xs text-[#556478] mt-1 mb-4">{periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1)}</p>
            <div
              className="flex-1 min-h-[200px] relative"
              role="img"
              aria-label={`Concluídas por quadrante ${periodLabel}: ${completedTasksByQuadrant.map(q => `${q.name} ${q.value}`).join(', ')}.`}
            >
              {completedEmpty && <EmptyNote>Nenhuma tarefa concluída neste período.</EmptyNote>}
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={completedTasksByQuadrant} layout="vertical" margin={{ right: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                  <XAxis type="number" hide domain={[0, 'dataMax']} />
                  <YAxis dataKey="name" type="category" width={84} stroke="#556478" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={tooltipStyle} formatter={(v: number) => [v, 'Concluídas']} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    {completedTasksByQuadrant.map((_, index) => (
                      <Cell key={index} fill={COLORS[index]} />
                    ))}
                    <LabelList dataKey="value" position="right" fill="#0f172a" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Em aberto por quadrante */}
          <div className="bg-white border border-[#e5e7eb] p-6 flex flex-col">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-[#4f46e5]" aria-hidden="true" />
              Em aberto por quadrante
            </h2>
            <p className="text-xs text-[#556478] mt-1 mb-4">Tarefas ainda não concluídas, de qualquer data.</p>
            <div
              className="flex-1 min-h-[200px] relative"
              role="img"
              aria-label={`Em aberto por quadrante: ${openTasksByQuadrant.map(q => `${q.name} ${q.value}`).join(', ')}. Total ${openTasks.length}.`}
            >
              {openEmpty && <EmptyNote>Nenhuma tarefa em aberto.</EmptyNote>}
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie rootTabIndex={-1} data={openTasksByQuadrant} cx="50%" cy="50%" innerRadius={55} outerRadius={78} paddingAngle={openEmpty ? 0 : 4} dataKey="value" isAnimationActive={false}>
                    {openTasksByQuadrant.map((_, index) => (
                      <Cell key={index} fill={COLORS[index]} stroke="rgba(0,0,0,0)" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              {!openEmpty && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#0f172a] tabular-nums">{openTasks.length}</div>
                    <div className="text-xs text-[#556478]">em aberto</div>
                  </div>
                </div>
              )}
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 list-none p-0 m-0">
              {openTasksByQuadrant.map((q, index) => (
                <li key={q.name} className="flex items-center gap-2 text-xs text-[#556478]">
                  <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: COLORS[index] }} aria-hidden="true" />
                  <span className="flex-1">{q.name}</span>
                  <span className="font-semibold text-[#0f172a] tabular-nums">{q.value}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Últimas concluídas */}
          <div className="bg-white border border-[#e5e7eb] p-6 flex flex-col">
            <h2 className="font-semibold text-base flex items-center gap-2 mb-4">
              <CheckCircle className="w-4 h-4 text-[#4f46e5]" aria-hidden="true" />
              Últimas concluídas
            </h2>
            <ul className="flex-1 overflow-auto max-h-[250px] list-none p-0 m-0">
              {recentlyCompletedTasks.length > 0 ? (
                recentlyCompletedTasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 p-3 hover:bg-[#f1f5f9] transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[#0f172a] truncate">{task.title}</div>
                      <div className="text-xs text-[#556478] mt-0.5 tabular-nums">
                        {task.completedAt ? formatDate(task.completedAt) : ''}
                      </div>
                    </div>
                    <span className="text-xs text-[#556478] shrink-0 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[task.quadrant] }} aria-hidden="true" />
                      {QUADRANT_NAMES[task.quadrant]}
                    </span>
                  </li>
                ))
              ) : (
                <li className="h-full min-h-[120px] flex items-center justify-center text-center text-sm text-[#556478] border border-dashed border-[#e5e7eb] p-8">
                  Nenhuma tarefa concluída neste período.
                </li>
              )}
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
};

// Marcador quadrado para a série "Concluídas" (a outra série usa círculo: forma + traço, além da cor).
const SquareDot = (props: { cx?: number; cy?: number }) =>
  props.cx == null || props.cy == null ? null : (
    <rect x={props.cx - 4} y={props.cy - 4} width={8} height={8} fill="#4f46e5" />
  );

export default ProductivityDashboard;
