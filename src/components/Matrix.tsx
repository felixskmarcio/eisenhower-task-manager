import { useTags } from '@/contexts/TagContext';
import { onTag, tagEdge, tagInk, tagTint } from '@/lib/tagColor';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useNavigate } from 'react-router-dom';
import { Clock, CheckCircle, Plus, Trash2, List, Pencil, ChevronLeft, ChevronRight, Volume2, Headphones, X, LayoutGrid, AlertTriangle, Calendar as LucideCalendar, CalendarIcon, GripVertical, CalendarClock, MoreHorizontal, Move, Flame, Users, Inbox, Play, Timer, RotateCcw } from 'lucide-react';
import { Check, Search, ListFilter } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import AddTaskModal from './AddTaskModal';
import { QUADRANT_LABELS, QUADRANT_LEVELS, QUADRANT_PRESETS, TITLE_MAX, quadrantFor } from '@/lib/quadrants';
import EditTaskModal from './EditTaskModal';
import { compareByDue, getDueInfo } from '@/lib/taskDue';
import { readTaskCache, writeTaskCache } from '@/lib/taskCache';
import { TimerWidget } from './TimerWidget';
import { PageHeader } from './PageHeader';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatDate } from '@/utils/dateUtils';
import { useToast } from '@/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError, USE_API } from '@/services/apiClient';
import { createTask as dbCreateTask, getTasks as dbGetTasks, updateTask as dbUpdateTask, deleteTask as dbDeleteTask, toggleTaskCompletion as dbToggleTask } from '@/services/database';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { motion, AnimatePresence } from 'framer-motion';
import { Tag } from '../contexts/TagContext';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
  KeyboardCoordinateGetter,
  useDroppable,
  useDraggable,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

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
  timeSpent?: number;
  isTimerActive?: boolean;
  tags?: string[]; // Array of tag IDs for categorization
  start_date?: string | null;
}

// Uma ação desfazível: a tarefa antes (from) e depois (to); from nulo = criada, to nulo = excluída.
interface UndoEntry {
  what: string;
  from: Task | null;
  to: Task | null;
}

// Type for new task that excludes certain properties that will be generated when created
type NewTask = Omit<Task, 'id' | 'quadrant' | 'completed' | 'createdAt' | 'completedAt'>;

// Definir a interface para o resultado de drag-and-drop
interface DragResult {
  draggableId: string;
  type: string;
  source: {
    droppableId: string;
    index: number;
  };
  destination: {
    droppableId: string;
    index: number;
  } | null;
  reason: 'DROP' | 'CANCEL';
}

// Painéis dos quatro quadrantes. Fonte única para o grid responsivo (1 coluna no
// celular, 2x2 a partir de md), para que cada quadrante exista uma só vez no DOM
// e no dnd-kit (ids de droppable/sortable não podem se repetir).
const QUADRANT_PANELS = [
  {
    quadrantIndex: 0,
    taskQuadrant: 1,
    title: 'Fazer agora',
    rule: 'Urgente e importante',
    description: 'Prazo chegando, problema que não pode esperar',
    urgentLabel: 'Urgente',
    importantLabel: 'Importante',
  },
  {
    quadrantIndex: 1,
    taskQuadrant: 2,
    title: 'Agendar',
    rule: 'Importante, mas sem pressa',
    description: 'Planejar, estudar, cuidar da saúde',
    urgentLabel: 'Não urgente',
    importantLabel: 'Importante',
  },
  {
    quadrantIndex: 2,
    taskQuadrant: 3,
    title: 'Delegar',
    rule: 'Urgente, mas não importante',
    description: 'Pedidos que outra pessoa pode assumir',
    urgentLabel: 'Urgente',
    importantLabel: 'Não importante',
  },
  {
    quadrantIndex: 3,
    taskQuadrant: 4,
    title: 'Eliminar',
    rule: 'Nem urgente, nem importante',
    description: 'Distrações e tarefas sem retorno',
    urgentLabel: 'Não urgente',
    importantLabel: 'Não importante',
  },
] as const;

// Convite do estado vazio de cada quadrante (índice = número do quadrante, 1 a 4).
const QUADRANT_EMPTY: Record<number, string> = {
  1: 'Nada urgente por enquanto. Adicione aqui o que não pode esperar.',
  2: 'Reserve aqui o que importa e ainda não tem pressa.',
  3: 'Nada para repassar. Adicione o que outra pessoa pode fazer.',
  4: 'Nada para descartar. Adicione o que só toma o seu tempo.',
};

// Texto sem acento e em minúsculas, para comparar buscas.
const normalizeText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Contexto com o estado e as ações que os cards/quadrantes precisam. Eles ficam em
// nível de módulo (identidade estável) em vez de serem redefinidos a cada render da
// Matrix, o que desmontava e remontava a árvore a cada tick do timer.
interface MatrixCtxValue {
  tasks: Task[];
  openAddModal: (quadrant?: number) => void;
  overQuadrant: number | null;
  activeId: string | null;
  tagFilters: { project: string | null; context: string | null; lifearea: string | null };
  handleTagFilter: (type: 'project' | 'context' | 'lifearea', value: string | null) => void;
  matchesFilters: (task: Task) => boolean;
  matchesSearch: (task: Task) => boolean;
  filterActive: boolean;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  toggleTaskCompletion: (taskId: string) => void | Promise<void>;
  inlineEditingTaskId: string | null;
  inlineEditTitle: string;
  inlineEditDescription: string;
  setInlineEditTitle: React.Dispatch<React.SetStateAction<string>>;
  setInlineEditDescription: React.Dispatch<React.SetStateAction<string>>;
  startInlineEdit: (task: Task) => void;
  saveInlineEdit: (taskId: string) => void;
  cancelInlineEdit: () => void;
  handleEditTask: (task: Task) => void;
  confirmDeleteTask: (taskId: string) => void;
  moveTask: (task: Task, quadrant: number) => void | Promise<void>;
  activeTimer: string | null;
  stopTimer: () => void;
  formatTime: (seconds: number) => string;
}

const MatrixCtx = React.createContext<MatrixCtxValue | null>(null);

const useMatrixCtx = (): MatrixCtxValue => {
  const value = React.useContext(MatrixCtx);
  if (!value) throw new Error('Componentes da Matrix precisam estar dentro de <MatrixCtx.Provider>');
  return value;
};

// Ícone contextual por quadrante (nível de módulo: identidade estável entre renders)
const QuadrantIcon = ({ quadrantIndex }: { quadrantIndex: number }) => {
  const iconClass = "w-4 h-4";
  switch (quadrantIndex) {
    case 0: return <Flame className={iconClass} />;
    case 1: return <CalendarIcon className={iconClass} />;
    case 2: return <Users className={iconClass} />;
    case 3: return <Inbox className={iconClass} />;
    default: return null;
  }
};

// O cartão inteiro é arrastável, mas quem está num campo de texto está editando, não arrastando.
// Botões não entram aqui: no toque o navegador puxa o dedo para o botão mais próximo, e
// toque curto já clica enquanto segurar arrasta. No teclado, só o cartão focado arrasta.
const fromTextField = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('input, textarea, select');

const asSentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

class CardMouseSensor extends MouseSensor {
  static activators: typeof MouseSensor.activators = MouseSensor.activators.map(({ eventName, handler }) => ({
    eventName,
    handler: (event, options) => !fromTextField(event.nativeEvent.target) && handler(event, options),
  }));
}

class CardTouchSensor extends TouchSensor {
  static activators: typeof TouchSensor.activators = TouchSensor.activators.map(({ eventName, handler }) => ({
    eventName,
    handler: (event, options) => !fromTextField(event.nativeEvent.target) && handler(event, options),
  }));
}

class CardKeyboardSensor extends KeyboardSensor {
  static activators: typeof KeyboardSensor.activators = KeyboardSensor.activators.map(({ eventName, handler }) => ({
    eventName,
    handler: (event, options, context) => event.nativeEvent.target === event.currentTarget && handler(event, options, context),
  }));
}

// Teclado: cada seta salta para o quadrante vizinho (na direção da tela), em vez de andar 25px.
// Vale para o grid 2x2 do desktop e para a coluna única do celular.
const quadrantJump: KeyboardCoordinateGetter = (event, { context: { active, droppableRects, droppableContainers, collisionRect }, currentCoordinates }) => {
  const dir = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>)[event.code];
  if (!dir || !active || !collisionRect) return undefined;
  event.preventDefault();
  const boxes = droppableContainers.getEnabled()
    .filter(c => String(c.id).startsWith('quadrant-'))
    .map(c => ({ id: String(c.id), rect: droppableRects.get(c.id) }))
    .filter((b): b is { id: string; rect: NonNullable<typeof b.rect> } => !!b.rect)
    .map(b => ({ id: b.id, rect: b.rect, cx: b.rect.left + b.rect.width / 2, cy: b.rect.top + b.rect.height / 2 }));
  const px = collisionRect.left + collisionRect.width / 2;
  const py = collisionRect.top + collisionRect.height / 2;
  const here = boxes.find(b => px >= b.rect.left && px <= b.rect.left + b.rect.width && py >= b.rect.top && py <= b.rect.top + b.rect.height)
    ?? [...boxes].sort((a, b) => Math.hypot(a.cx - px, a.cy - py) - Math.hypot(b.cx - px, b.cy - py))[0];
  if (!here) return undefined;
  const next = boxes
    .filter(b => b !== here && (b.cx - here.cx) * dir[0] + (b.cy - here.cy) * dir[1] > 8)
    .sort((a, b) => {
      // Na direção pedida primeiro; o desvio lateral desempata.
      const along = (b0: typeof a) => (b0.cx - here.cx) * dir[0] + (b0.cy - here.cy) * dir[1];
      const across = (b0: typeof a) => Math.abs((b0.cx - here.cx) * dir[1]) + Math.abs((b0.cy - here.cy) * dir[0]);
      return (across(a) * 2 + along(a)) - (across(b) * 2 + along(b));
    })[0];
  if (!next) return currentCoordinates;
  return {
    x: next.cx - collisionRect.width / 2,
    y: next.cy - collisionRect.height / 2,
  };
};

// Componente de quadrante responsivo com useDroppable — Redesign Premium
const QuadrantContainer = ({ title, rule, description, children, quadrantIndex }: {
  title: string;
  rule: string;
  description: string;
  children: React.ReactNode;
  quadrantIndex: number;
}) => {
  const { tasks, openAddModal, overQuadrant, activeId, matchesFilters, filterActive } = useMatrixCtx();
  const { isOver, setNodeRef } = useDroppable({
    id: `quadrant-${quadrantIndex}`,
  });

  const isDragOver = isOver || overQuadrant === quadrantIndex;
  // Realça só o destino que vai mudar a tarefa, não o quadrante de onde ela saiu.
  const dragSource = activeId ? tasks.find(t => t.id === activeId)?.quadrant : undefined;
  const isDropTarget = !!activeId && isDragOver && dragSource !== quadrantIndex;

  // Contagem de tarefas no quadrante
  const openInQuadrant = tasks.filter(t => t.quadrant === quadrantIndex && !t.completed);
  const taskCount = openInQuadrant.length;
  const shownCount = filterActive ? openInQuadrant.filter(matchesFilters).length : taskCount;
  // Sinal real: só aparece quando há tarefa atrasada neste quadrante.
  const overdueCount = openInQuadrant.filter(t => getDueInfo(t.start_date)?.state === 'overdue').length;

  return (
    <motion.div
      ref={setNodeRef}
      className={`quadrant-card q${quadrantIndex + 1} flex flex-col ${isDropTarget ? 'is-drop-target' : ''}`}
      data-drop-target={isDropTarget ? 'true' : undefined}
      animate={{ scale: isDropTarget ? 1.01 : 1 }}
      transition={{ type: 'spring', damping: 20, stiffness: 300 }}
    >
      {/* Header Premium */}
      <div className="quadrant-header">
        <div className="quadrant-header-left">
          <div className="quadrant-icon">
            <QuadrantIcon quadrantIndex={quadrantIndex} />
          </div>
          <div className="quadrant-header-text">
            <h2>{title}</h2>
            <p className="quadrant-rule">{rule}</p>
            <p className="quadrant-example">{description}</p>
            {overdueCount > 0 && (
              <span className="quadrant-overdue" title={`${overdueCount} ${overdueCount === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'} neste quadrante`}>
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {overdueCount} {overdueCount === 1 ? 'atrasada' : 'atrasadas'}
              </span>
            )}
          </div>
        </div>
        <div className="quadrant-header-right">
          <span
            className="quadrant-badge"
            aria-label={filterActive ? `${shownCount} de ${taskCount} tarefas` : `${taskCount} ${taskCount === 1 ? 'tarefa' : 'tarefas'}`}
          >
            {filterActive ? `${shownCount} de ${taskCount}` : taskCount}
          </span>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="quadrant-content custom-scrollbar relative">
        <AnimatePresence>
          {isDragOver && activeId && (
            <motion.div
              className="matrix-drop-indicator mb-2 p-2 text-center"
              initial={{ opacity: 0, y: -5, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -5, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              <p className="text-xs font-medium text-industrial-accent">Solte para mover</p>
            </motion.div>
          )}
        </AnimatePresence>
        {children}
        {/* O botão fica logo depois da última tarefa */}
        <button
          type="button"
          onClick={() => openAddModal(quadrantIndex)}
          className="quadrant-add-btn"
          aria-label={`Adicionar tarefa em ${title}`}
        >
          <Plus className="w-3 h-3 quadrant-add-icon" aria-hidden="true" />
          <span>Adicionar</span>
        </button>
      </div>
    </motion.div>
  );
};

// Busca de texto nas tarefas (título, descrição e nome de tag). "/" foca este campo.
const TaskSearch = () => {
  const { searchQuery, setSearchQuery } = useMatrixCtx();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="task-search relative min-w-0 flex-1 md:max-w-64" role="search" data-task-search="">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556478]" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        name="busca-tarefas"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && searchQuery) {
            e.preventDefault();
            e.stopPropagation();
            setSearchQuery('');
            inputRef.current?.focus();
          }
        }}
        placeholder="Buscar tarefas"
        aria-label="Buscar tarefas"
        aria-keyshortcuts="/"
        autoComplete="off"
        spellCheck={false}
        title="Buscar tarefas (atalho: /)"
        className="task-search-input h-11 w-full rounded-lg border border-[#cbd5e1] bg-white pl-9 pr-20 text-sm text-[#0f172a] placeholder:text-[#556478]"
      />
      {searchQuery ? (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => { setSearchQuery(''); inputRef.current?.focus(); }}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-[#556478] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-[#cbd5e1] px-1.5 text-xs leading-4 text-[#556478] md:inline-block" aria-hidden="true">/</kbd>
      )}
    </div>
  );
};

// Aviso quando a busca não encontra nada, com a saída à mão
const SearchEmpty = () => {
  const { searchQuery, setSearchQuery } = useMatrixCtx();
  return (
    <div className="empty-note flex flex-wrap items-center gap-x-3 gap-y-1" role="status">
      <span>Nenhuma tarefa encontrada para “{searchQuery.trim()}”.</span>
      <button type="button" className="min-h-[44px] px-2 font-medium text-[#4338ca] underline underline-offset-2" onClick={() => setSearchQuery('')}>Limpar</button>
    </div>
  );
};

// Filtro por tag: um botão abre um painel com as tags agrupadas por tipo e uma busca.
// Fica sempre no layout (invisível fora da matriz) para a barra não mudar de altura ao trocar de aba.
const TAG_GROUPS = [
  { type: 'project', label: 'Projeto' },
  { type: 'context', label: 'Contexto' },
  { type: 'lifearea', label: 'Área da vida' },
] as const;

const QuickTagSelector = ({ visible }: { visible: boolean }) => {
  const { tagFilters, handleTagFilter } = useMatrixCtx();
  const { tags } = useTags();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  if (tags.length === 0) return null;
  const selected = TAG_GROUPS.filter(g => !!tagFilters[g.type]).length;
  const term = normalizeText(q.trim());
  const groups = TAG_GROUPS
    .map(g => ({ ...g, items: tags.filter(t => t.type === g.type && (!term || normalizeText(t.name).includes(term))) }))
    .filter(g => g.items.length > 0);
  return (
    <div className={`tag-selector flex-shrink-0 ${visible ? '' : 'invisible'}`} data-tag-filter="">
      <Popover open={open && visible} onOpenChange={(o) => { setOpen(o); if (!o) setQ(''); }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={!visible}
            className="tag-filter-btn"
            data-active={selected > 0 ? 'true' : undefined}
          >
            <ListFilter className="h-4 w-4" aria-hidden="true" />
            <span>Filtrar<span className="sr-only md:not-sr-only"> por tag</span></span>
            {selected > 0 && <span className="tag-filter-count" aria-label={`${selected} ${selected === 1 ? 'filtro ativo' : 'filtros ativos'}`}>{selected}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="tag-filter-panel w-[min(20rem,calc(100vw-2rem))] p-3 bg-white text-[#0f172a] border-[#cbd5e1]">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar tag"
            aria-label="Buscar tag"
            autoComplete="off"
            className="h-11 w-full rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] placeholder:text-[#556478]"
          />
          <div className="mt-2 max-h-72 overflow-y-auto">
            {groups.length === 0 && <p className="px-1 py-3 text-sm text-[#556478]">Nenhuma tag com esse nome.</p>}
            {groups.map(g => (
              <div key={g.type} role="group" aria-label={g.label} className="mb-2">
                <h3 className="px-1 pb-1 pt-1 text-xs font-semibold text-[#334155]">{g.label}</h3>
                <div className="flex flex-col">
                  {g.items.map(tag => {
                    const on = tagFilters[g.type] === tag.id;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => handleTagFilter(g.type, on ? null : tag.id)}
                        className="flex min-h-[44px] items-center gap-2 rounded-md px-2 text-left text-sm text-[#0f172a] hover:bg-[#f1f5f9]"
                        style={on ? { background: tagTint(tag.color) } : undefined}
                      >
                        <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ background: tagEdge(tag.color) }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate" style={on ? { color: tagInk(tag.color), fontWeight: 600 } : undefined}>{tag.name}</span>
                        {on && <Check className="h-4 w-4 flex-shrink-0" aria-hidden="true" style={{ color: tagInk(tag.color) }} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

// Faixa que diz qual filtro está valendo e deixa limpar de uma vez
const FilterStrip = () => {
  const { tagFilters, handleTagFilter, filterActive, searchQuery, setSearchQuery } = useMatrixCtx();
  const { getTagById } = useTags();
  if (!filterActive) return null;
  const term = searchQuery.trim();
  const names = [tagFilters.project, tagFilters.context, tagFilters.lifearea]
    .filter((id): id is string => !!id)
    .map(id => getTagById(id)?.name)
    .filter(Boolean)
    .join(', ');
  const parts = [names ? `tag ${names}` : '', term ? `busca “${term}”` : ''].filter(Boolean);
  return (
    <div className="filter-strip" role="status">
      <span>Filtro: <strong>{parts.join(' · ') || 'tags selecionadas'}</strong></span>
      <button
        type="button"
        aria-label="Limpar filtros"
        onClick={() => { handleTagFilter('project', null); handleTagFilter('context', null); handleTagFilter('lifearea', null); setSearchQuery(''); }}
      >
        Limpar
      </button>
    </div>
  );
};

const QUADRANT_NAMES = ['fazer', 'agendar', 'delegar', 'eliminar'] as const;
// Como cada quadrante descreve a tarefa, para dizer ao usuário o que mudou ao arrastar.
const UNDO_MS = 10000; // quanto tempo o botão Desfazer fica no aviso
const UNDO_LIMIT = 20; // ações guardadas na pilha de desfazer (e na de refazer)

// Conteúdo compacto de um cartão de tarefa: usado na matriz (arrastável) e nas listas (uma coluna).
// Linha divisória e rodapé só existem se houver o que mostrar: tags, prazo e tempo aparecem quando existem.
// Menu "…" do cartão (celular e desktop): editar, foco, mover de quadrante (alternativa ao arraste) e excluir.
const TaskMenu = ({ task, onSelectForTimer }: { task: Task; onSelectForTimer: (task: Task) => void }) => {
  const { toggleTaskCompletion, handleEditTask, confirmDeleteTask, moveTask, activeTimer, stopTimer } = useMatrixCtx();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="task-icon-btn"
          title="Mais ações"
          aria-label={`Mais ações: ${task.title}`}
          data-testid={`button-more-${task.id}`}
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="op-task-menu rounded-lg border-[#e5e7eb] bg-white text-[#0f172a]">
        <DropdownMenuItem className="task-menu-item" onSelect={() => handleEditTask(task)}>
          <Pencil className="w-4 h-4 mr-2" aria-hidden="true" />
          Editar
        </DropdownMenuItem>
        {activeTimer === task.id ? (
          <DropdownMenuItem className="task-menu-item" onSelect={stopTimer}>
            <X className="w-4 h-4 mr-2" aria-hidden="true" />
            Parar foco
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            className="task-menu-item"
            disabled={task.completed}
            onSelect={() => onSelectForTimer(task)}
            data-testid={`menu-select-timer-${task.id}`}
          >
            <Play className="w-4 h-4 mr-2" aria-hidden="true" />
            Iniciar foco
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-semibold text-[#475569]">Mover para…</DropdownMenuLabel>
        {task.completed ? (
          <DropdownMenuItem className="task-menu-item" onSelect={() => toggleTaskCompletion(task.id)} data-testid={`menu-reopen-${task.id}`}>
            <RotateCcw className="w-4 h-4 mr-2" aria-hidden="true" />
            Reabrir tarefa
          </DropdownMenuItem>
        ) : (
          QUADRANT_LABELS.map((label, q) => q === task.quadrant ? null : (
            <DropdownMenuItem key={q} className="task-menu-item" onSelect={() => moveTask(task, q)} data-testid={`menu-move-${q}`}>
              <span className="flex flex-col leading-tight">
                <span>{label}</span>
                <span className="text-xs font-normal text-[#556478]">{QUADRANT_LEVELS[q]}</span>
              </span>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="task-menu-item is-danger" onSelect={() => confirmDeleteTask(task.id)}>
          <Trash2 className="w-4 h-4 mr-2" aria-hidden="true" />
          Excluir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const TaskCardBody = ({ task, onSelectForTimer, isSelectedForTimer, showQuadrant, isNext, grip }: {
  task: Task;
  isNext?: boolean;
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
  showQuadrant?: boolean;
  /** Alça de arraste (só na matriz, no desktop). */
  grip?: React.ReactNode;
}) => {
  const { getTagById } = useTags();
  const isMobile = useIsMobile();
  const { toggleTaskCompletion, inlineEditingTaskId, inlineEditTitle, inlineEditDescription, setInlineEditTitle, setInlineEditDescription, startInlineEdit, saveInlineEdit, cancelInlineEdit, handleEditTask, activeTimer, stopTimer } = useMatrixCtx();

  const tags = (task.tags ?? []).map(id => getTagById(id)).filter((t): t is NonNullable<typeof t> => !!t);
  const spentSeconds = task.timeSpent || 0;
  const hasTime = spentSeconds > 0 || activeTimer === task.id;
  const qName = QUADRANT_NAMES[task.quadrant];
  const due = getDueInfo(task.start_date);
  const dueState = task.completed && due ? 'later' : due?.state;
  const inFocus = activeTimer === task.id;
  const hasMeta = isNext || inFocus || showQuadrant || tags.length > 0 || !!due || hasTime;

  return (
    <div
      className={`matrix-task-card task-row group rounded-none ${inFocus ? 'is-focus' : ''}`}
      role="group"
      aria-label={task.title}
      tabIndex={0}
      aria-keyshortcuts="Enter"
      onKeyDown={(e) => {
        // Enter no cartão focado abre a edição (nos botões e campos de dentro, Enter segue o seu papel).
        if (e.key === 'Enter' && e.target === e.currentTarget && inlineEditingTaskId !== task.id) {
          e.preventDefault();
          handleEditTask(task);
        }
      }}
    >
      <div className="matrix-card-row task-row-main">
        {grip}

        <button
          onClick={() => toggleTaskCompletion(task.id)}
          className="task-complete-btn"
          aria-label={task.completed ? "Marcar como não concluída" : "Marcar como concluída"}
        >
          {task.completed ? (
            <CheckCircle className="h-4.5 w-4.5 text-industrial-accent" />
          ) : (
            <div className="task-complete-circle"></div>
          )}
        </button>

        <div className="task-row-body">
          {inlineEditingTaskId === task.id ? (
            <div className="flex flex-col gap-2 w-full py-1">
              <input
                type="text"
                value={inlineEditTitle}
                maxLength={TITLE_MAX}
                aria-label="Título da tarefa"
                onChange={(e) => setInlineEditTitle(e.target.value)}
                className="w-full matrix-input text-sm px-2 py-1"
                placeholder="Título da tarefa"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveInlineEdit(task.id);
                  if (e.key === 'Escape') cancelInlineEdit();
                }}
              />
              <textarea
                value={inlineEditDescription}
                maxLength={500}
                aria-label="Descrição da tarefa"
                onChange={(e) => setInlineEditDescription(e.target.value)}
                className="w-full matrix-textarea text-xs px-2 py-1 min-h-[60px]"
                placeholder="Descrição (opcional)"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelInlineEdit();
                }}
              />
              <div className="flex justify-end gap-2 mt-1">
                <button
                  onClick={cancelInlineEdit}
                  className="px-2 py-1 text-xs text-[var(--industrial-text-muted)] hover:text-[var(--industrial-text)]"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => saveInlineEdit(task.id)}
                  className="px-2 py-1 text-xs matrix-btn-accent"
                >
                  Salvar
                </button>
              </div>
            </div>
          ) : (
            <>
              <h3
                className={`task-row-title ${task.completed ? 'is-done' : ''}`}
                title={task.title}
                onDoubleClick={() => startInlineEdit(task)}
              >
                {task.title}
              </h3>
              {task.description && (
                <p className="task-row-desc" onDoubleClick={() => startInlineEdit(task)}>
                  {task.description}
                </p>
              )}
              {hasMeta && (
                <div className="task-row-meta">
                  {inFocus && (
                    <span className="task-focus-tag" data-testid={`focus-tag-${task.id}`}>
                      <Timer className="w-3 h-3" aria-hidden="true" />
                      Em foco
                    </span>
                  )}
                  {isNext && <span className="task-next">Próxima tarefa</span>}
                  {showQuadrant && (
                    <span
                      className="task-chip task-row-quadrant"
                      style={{
                        background: `var(--quadrant-${qName}-surface)`,
                        color: `color-mix(in oklab, var(--quadrant-${qName}) 70%, #0f172a)`,
                        borderColor: `var(--quadrant-${qName}-border)`,
                      }}
                    >
                      {QUADRANT_LABELS[task.quadrant]}
                    </span>
                  )}
                  {tags.map(tag => (
                    <span
                      key={tag.id}
                      className="task-chip"
                      style={{ backgroundColor: tagTint(tag.color), color: tagInk(tag.color), borderColor: tagEdge(tag.color) }}
                    >
                      {tag.name}
                    </span>
                  ))}
                  {due && (
                    <span className={`task-due is-${dueState}`} title={task.completed ? undefined : due.full}>
                      {dueState === 'overdue'
                        ? <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        : dueState === 'today'
                          ? <CalendarClock className="w-3 h-3" aria-hidden="true" />
                          : <CalendarIcon className="w-3 h-3" aria-hidden="true" />}
                      <span className="sr-only">Prazo: </span>
                      {task.completed ? due.short : due.label}
                    </span>
                  )}
                  {hasTime && (
                    <span>
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span className="sr-only">Tempo de foco: </span>
                      {Math.floor(spentSeconds / 60)}m
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {isMobile ? (
          // No celular, uma ação só mantém o cartão baixo; as demais ficam no menu.
          <div className="matrix-card-actions task-row-actions">
            <TaskMenu task={task} onSelectForTimer={onSelectForTimer} />
          </div>
        ) : (
          // No desktop, as ações aparecem ao passar o mouse ou focar o cartão; excluir fica só no menu "…".
          <div className="matrix-card-actions task-row-actions">
            <button
              type="button"
              onClick={() => handleEditTask(task)}
              className="task-icon-btn"
              title="Editar"
              aria-label={`Editar tarefa: ${task.title}`}
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
            {inFocus ? (
              <button
                type="button"
                onClick={stopTimer}
                className="task-icon-btn is-stop"
                title="Parar foco"
                aria-label={`Parar foco: ${task.title}`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectForTimer(task)}
                disabled={task.completed}
                className={`task-icon-btn ${isSelectedForTimer ? 'is-active' : ''}`}
                title="Iniciar foco"
                aria-label={`Iniciar foco: ${task.title}`}
                data-testid={`button-select-timer-${task.id}`}
              >
                <Play className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <TaskMenu task={task} onSelectForTimer={onSelectForTimer} />
          </div>
        )}
      </div>
    </div>
  );
};

type TaskCardProps = {
  task: Task;
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
  showQuadrant?: boolean;
  isNext?: boolean;
};

// Cartão da matriz: arrastável pela alça (mouse e teclado); no celular e nas listas, "Mover para…" no menu "…".
const SortableTaskCard = (props: TaskCardProps) => {
  const { task } = props;
  const isMobile = useIsMobile();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: task.id, attributes: { roleDescription: 'tarefa arrastável' } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // A alça é o único botão de arraste: o resto do cartão (texto, círculo, ações) não inicia arraste.
  const grip = isMobile ? undefined : (
    <button
      type="button"
      ref={setActivatorNodeRef}
      className="task-grip"
      aria-label={`Arrastar tarefa: ${task.title}`}
      title="Arrastar para outro quadrante"
      data-testid={`grip-${task.id}`}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`matrix-card matrix-card-draggable ${task.completed ? 'is-done' : ''} ${isDragging ? 'matrix-card-dragging' : ''}`}
      id={`task-${task.id}`}
    >
      <TaskCardBody {...props} grip={grip} />
    </div>
  );
};

// Cartão das abas Concluídas e Todas: mesmo corpo, em uma coluna, sem arrastar (e sem alça).
const ListTaskCard = (props: TaskCardProps) => (
  <div className={`matrix-card ${props.task.completed ? 'is-done' : ''}`} id={`task-${props.task.id}`}>
    <TaskCardBody {...props} showQuadrant />
  </div>
);


// Os rótulos de prazo ("Hoje", "Amanhã", "Atrasada há 1 d") dependem do dia de hoje: quem deixa a página
// aberta pela noite precisa vê-los mudar à meia-noite (e ao voltar à aba), sem recarregar.
const todayKey = () => { const n = new Date(); return `${n.getFullYear()}-${n.getMonth()}-${n.getDate()}`; };
const useDayRollover = () => {
  const [, setDay] = useState(todayKey);
  useEffect(() => {
    let timer: number;
    const arm = () => {
      const n = new Date();
      const midnight = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1).getTime();
      timer = window.setTimeout(() => { setDay(todayKey()); arm(); }, Math.max(1000, midnight - n.getTime()));
    };
    const sync = () => { if (document.visibilityState === 'visible') setDay(todayKey()); };
    arm();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', sync); window.removeEventListener('focus', sync); };
  }, []);
};

export const Matrix = () => {
  useDayRollover();
  const { getTagById } = useTags();
  const { toast, dismiss: toastDismiss } = useToast();
  const { user } = useAuth();
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('matriz');
  const [activeTimer, setActiveTimer] = useState<string | null>(null);
  const [selectedTimerTask, setSelectedTimerTask] = useState<Task | null>(null);
  const navigate = useNavigate();

  // Estado para drag-and-drop com @dnd-kit
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [overQuadrant, setOverQuadrant] = useState<number | null>(null);

  // Sensores para diferentes tipos de entrada
  const sensors = useSensors(
    // Mouse e toque separados: com PointerSensor o dedo iniciava o arraste ao rolar a página.
    useSensor(CardMouseSensor, {
      activationConstraint: {
        distance: 8, // Um clique com tremor não vira arraste
      },
    }),
    useSensor(CardTouchSensor, {
      activationConstraint: {
        delay: 200, // Segurar para arrastar; deslizar rola a página
        tolerance: 8, // Mais tolerância para não cancelar acidentalmente
      },
    }),
    useSensor(CardKeyboardSensor, { coordinateGetter: quadrantJump })
  );


  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const [tasks, setTasks] = useState<Task[]>([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addPreset, setAddPreset] = useState<number | null>(null);
  // Em "Nova tarefa" a pessoa precisa responder Urgente e Importante; os números 5/5 só ocupam o lugar.
  const [addAnswered, setAddAnswered] = useState({ urgent: false, important: false });
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [newTask, setNewTask] = useState<NewTask>({
    title: '',
    description: undefined,
    urgency: 5,
    importance: 5,
    tags: [],
    start_date: null
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [tagFilters, setTagFilters] = useState<{
    project: string | null;
    context: string | null;
    lifearea: string | null;
  }>({
    project: null,
    context: null,
    lifearea: null,
  });

  // Determinar modo escuro (para os modais)
  const [isDarkMode] = useState(true); // Fixado como dark mode

  const handleEditTask = (task: Task) => {
    rememberOpener(task.id);
    setSelectedTask(task);
    setIsEditModalOpen(true);
  };

  const handleSaveTask = async (editedTask: {
    id: string;
    title: string;
    description: string;
    urgency: number;
    importance: number;
    completed: boolean;
    start_date?: string | null;
    tags?: string[];
  }) => {
    // Parte da tarefa atual: o modal não conhece o tempo de foco, que não pode se perder.
    const before = tasks.find(t => t.id === editedTask.id);
    const updatedTask: Task = {
      ...before,
      ...editedTask,
      quadrant: calculateQuadrant(editedTask.urgency, editedTask.importance),
      createdAt: before?.createdAt || new Date(),
      completedAt: editedTask.completed ? (before?.completedAt || new Date()) : null,
      start_date: editedTask.start_date || null
    };

    // Atualizar estado local imediatamente
    const updatedTasks = tasks.map(task => task.id === updatedTask.id ? updatedTask : task);
    updateTasks(updatedTasks);

    const saved = await persist(() => dbUpdateTask(editedTask.id, {
        title: updatedTask.title,
        description: updatedTask.description,
        urgency: updatedTask.urgency,
        importance: updatedTask.importance,
        quadrant: updatedTask.quadrant,
        completed: updatedTask.completed,
        completed_at: updatedTask.completedAt?.toISOString(),
        tags: updatedTask.tags,
        start_date: updatedTask.start_date
      }), restoreTask(before), 'Não foi possível salvar a tarefa');

    if (saved && before) recordUndo({ what: 'Tarefa atualizada', from: before, to: updatedTask }, `"${updatedTask.title}".`);
  };

  // Desfazer/refazer: pilhas em memória (máx. UNDO_LIMIT), sem expirar por tempo; valem para mover,
  // concluir/reabrir, editar e excluir. Cada entrada guarda a tarefa antes (from) e depois (to) da ação;
  // excluir = to nulo, e desfazer recria a tarefa com o MESMO id (o servidor aceita id do cliente).
  // O botão do aviso só age se a entrada ainda for a do topo da pilha; qualquer ação nova, desfazer ou
  // refazer troca o aviso, então na prática ele sempre se refere à última ação (opção simples e segura).
  const undoStackRef = useRef<UndoEntry[]>([]);
  const redoStackRef = useRef<UndoEntry[]>([]);
  const historyToastRef = useRef<string | number | null>(null);
  const historyQueueRef = useRef<Promise<void>>(Promise.resolve());
  const historyVersionRef = useRef(0);

  const showHistoryToast = (props: Parameters<typeof toast>[0]) => {
    if (historyToastRef.current !== null) toastDismiss(historyToastRef.current);
    historyToastRef.current = toast({ ...props, duration: UNDO_MS });
  };

  // Aplica na tela e no servidor o estado `target` no lugar de `source` (null = tarefa inexistente).
  // Se o servidor recusar, a tela volta a `source` e devolve false.
  const setTaskState = async (source: Task | null, target: Task | null): Promise<boolean> => {
    const id = (source ?? target)!.id;
    const persisted = (t: Task) => ({
      title: t.title, description: t.description, urgency: t.urgency, importance: t.importance,
      quadrant: t.quadrant, completed: t.completed, completedAt: t.completedAt, tags: t.tags, start_date: t.start_date,
    });
    const writeLocal = (state: Task | null) => applyTasks(cur =>
      !state ? cur.filter(t => t.id !== id)
        : cur.some(t => t.id === id) ? cur.map(t => (t.id === id ? { ...t, ...persisted(state) } : t))
        : [...cur, { ...state, isTimerActive: false }]);
    writeLocal(target);
    const body = (t: Task) => ({
      title: t.title, description: t.description ?? '', urgency: t.urgency, importance: t.importance,
      quadrant: t.quadrant, completed: t.completed, tags: t.tags ?? [], start_date: t.start_date ?? null,
    });
    const { error } = !target ? await dbDeleteTask(id)
      : !source ? await dbCreateTask({ id, ...body(target), time_spent: target.timeSpent ?? 0 })
      : await dbUpdateTask(id, body(target));
    if (!error) return true;
    console.error('Falha ao desfazer/refazer', error);
    writeLocal(source);
    if (!(error instanceof ApiError && error.status === 401)) { // 401: o AuthContext já avisa
      showHistoryToast({ title: 'Não foi possível desfazer. Nada foi alterado.', variant: 'destructive' });
    }
    return false;
  };

  const runHistory = (dir: 'undo' | 'redo', only?: UndoEntry) => {
    historyQueueRef.current = historyQueueRef.current.then(async () => {
      const fromRef = dir === 'undo' ? undoStackRef : redoStackRef;
      const toRef = dir === 'undo' ? redoStackRef : undoStackRef;
      const entry = fromRef.current[fromRef.current.length - 1];
      if (!entry || (only && only !== entry)) return;
      const version = historyVersionRef.current;
      const ok = dir === 'undo' ? await setTaskState(entry.to, entry.from) : await setTaskState(entry.from, entry.to);
      if (!ok) {
        if (dir === 'redo') showHistoryToast({ title: 'Não foi possível refazer. Nada foi alterado.', variant: 'destructive' });
        return;
      }
      if (historyVersionRef.current !== version) return; // uma ação nova zerou a história no meio do caminho
      fromRef.current = fromRef.current.filter(e => e !== entry);
      toRef.current = [...toRef.current, entry].slice(-UNDO_LIMIT);
      const title = (entry.from ?? entry.to)!.title;
      showHistoryToast({
        title: dir === 'undo' ? 'Desfeito' : 'Refeito',
        description: `${entry.what}: "${title}".`,
        action: { label: dir === 'undo' ? 'Refazer' : 'Desfazer', onClick: () => runHistory(dir === 'undo' ? 'redo' : 'undo', entry) },
      });
    }).catch(err => console.error(err));
  };

  // Registra uma ação já gravada no servidor e oferece o botão Desfazer.
  const recordUndo = (entry: UndoEntry, description?: string) => {
    historyVersionRef.current += 1;
    undoStackRef.current = [...undoStackRef.current, entry].slice(-UNDO_LIMIT);
    redoStackRef.current = [];
    showHistoryToast({
      title: entry.what,
      description: description ? `${description} Ctrl+Z desfaz.` : 'Ctrl+Z desfaz.',
      action: { label: 'Desfazer', onClick: () => runHistory('undo', entry) },
    });
  };

  // Atalhos: N abre Nova tarefa, / vai para a busca. Ignorados com modificadores,
  // em campos de texto, com algum diálogo aberto ou durante um arraste.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'n' && e.key !== 'N' && e.key !== '/') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (isAddModalOpen || isEditModalOpen || isDeleteDialogOpen || activeId) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (e.key === '/') {
        const field = document.querySelector<HTMLInputElement>('[data-task-search] input');
        if (!field) return;
        e.preventDefault();
        field.focus();
        field.select();
        field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return;
      }
      e.preventDefault();
      openAddModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Ctrl/Cmd+Z desfaz; Ctrl/Cmd+Shift+Z ou Ctrl+Y refaz. Ignorado em campos de texto, com diálogo aberto ou arrastando.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      const redo = (k === 'z' && e.shiftKey) || (k === 'y' && !e.shiftKey);
      const undo = k === 'z' && !e.shiftKey;
      if (!redo && !undo) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (isAddModalOpen || isEditModalOpen || isDeleteDialogOpen || activeId) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      runHistory(redo ? 'redo' : 'undo');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Anúncios do leitor de tela em português, com o título da tarefa e o nome do quadrante (nunca o id).
  const taskTitleOf = (id: unknown) => tasks.find(t => t.id === String(id))?.title ?? 'tarefa';
  const quadrantNameOf = (id: unknown) => {
    const q = quadrantOf(String(id));
    return q === undefined ? undefined : `${QUADRANT_LABELS[q]}, ${QUADRANT_LEVELS[q]}`;
  };
  const announcements = {
    onDragStart: ({ active }) => `Você pegou a tarefa "${taskTitleOf(active.id)}".`,
    onDragOver: ({ active, over }) => {
      const name = over ? quadrantNameOf(over.id) : undefined;
      return name ? `"${taskTitleOf(active.id)}" está sobre o quadrante ${name}.` : `"${taskTitleOf(active.id)}" não está sobre nenhum quadrante.`;
    },
    onDragEnd: ({ active, over }) => {
      const name = over ? quadrantNameOf(over.id) : undefined;
      return name ? `Você soltou "${taskTitleOf(active.id)}" no quadrante ${name}.` : `Você soltou "${taskTitleOf(active.id)}" fora dos quadrantes. Nada mudou.`;
    },
    onDragCancel: ({ active }) => `Movimento cancelado. "${taskTitleOf(active.id)}" ficou onde estava.`,
  };
  const screenReaderInstructions = {
    draggable: 'Para mover esta tarefa de quadrante, pressione Espaço para pegá-la. Cada seta salta para o quadrante vizinho na direção da tela. Pressione Espaço para soltar ou Esc para cancelar. Outro jeito: abra o menu Mais ações da tarefa e escolha Mover para.',
  };

  // Handlers do @dnd-kit
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const taskId = active.id as string;
    const task = tasks.find(t => t.id === taskId);

    if (task) {
      setActiveId(taskId);
      setActiveTask(task);
    }
  };

  // O alvo pode ser o quadrante ou um cartão dentro dele. Nunca extrair número do id de uma
  // tarefa: parseInt lê os dígitos iniciais do UUID e inventa um quadrante.
  const quadrantOf = (overId: string): number | undefined =>
    overId.startsWith('quadrant-')
      ? Number(overId.slice('quadrant-'.length))
      : tasks.find(t => t.id === overId)?.quadrant;

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    if (over) {
      const quadrantNumber = quadrantOf(over.id as string);
      if (quadrantNumber !== undefined) {
        setOverQuadrant(quadrantNumber);
      }
    } else {
      setOverQuadrant(null);
    }
  };

  // Muda a tarefa de quadrante ajustando urgência e importância (arraste e menu "Mover para…").
  const moveTaskToQuadrant = async (before: Task, newQuadrant: number) => {
    if (before.quadrant === newQuadrant) return;
    let newUrgency = before.urgency;
    let newImportance = before.importance;
    switch (newQuadrant) {
      case 0: // Fazer - Urgente e Importante
        newUrgency = Math.max(6, before.urgency);
        newImportance = Math.max(6, before.importance);
        break;
      case 1: // Agendar - Importante mas não urgente
        newUrgency = Math.min(5, before.urgency);
        newImportance = Math.max(6, before.importance);
        break;
      case 2: // Delegar - Urgente mas não importante
        newUrgency = Math.max(6, before.urgency);
        newImportance = Math.min(5, before.importance);
        break;
      case 3: // Eliminar - Nem urgente nem importante
        newUrgency = Math.min(5, before.urgency);
        newImportance = Math.min(5, before.importance);
        break;
    }

    updateTasks(tasks.map(task =>
      task.id === before.id
        ? { ...task, quadrant: newQuadrant, urgency: newUrgency, importance: newImportance }
        : task
    ));

    const moved = { quadrant: newQuadrant, urgency: newUrgency, importance: newImportance };
    const saved = await persist(() => dbUpdateTask(before.id, moved), restoreTask(before), 'Não foi possível mover a tarefa');

    if (saved) {
      recordUndo(
        { what: `Tarefa movida para ${QUADRANT_LABELS[newQuadrant]}`, from: before, to: { ...before, ...moved } },
        `"${before.title}" agora: ${QUADRANT_LEVELS[newQuadrant]}.`,
      );
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { over } = event;
    const dragged = activeTask;
    const newQuadrant = over ? quadrantOf(over.id as string) : undefined;

    // Limpa o arraste antes de esperar o servidor, para o cartão não ficar "em arraste".
    setActiveId(null);
    setActiveTask(null);
    setOverQuadrant(null);

    if (dragged && newQuadrant !== undefined) await moveTaskToQuadrant(dragged, newQuadrant);
  };

  const handleDragCancel = () => {
    setActiveId(null);
    setActiveTask(null);
    setOverQuadrant(null);
  };

  // Função para gerar UUIDs válidos
  const generateUUID = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  // Função para adicionar tarefa - salva no banco e no estado local
  const handleAddTask = async () => {
    const newTaskQuadrant = calculateQuadrant(newTask.urgency, newTask.importance);
    const taskId = generateUUID();
    const createdTask: Task = {
      ...newTask,
      id: taskId,
      quadrant: newTaskQuadrant,
      completed: false,
      createdAt: new Date(),
      completedAt: null,
      start_date: newTask.start_date
    };

    // Atualizar estado local imediatamente para UX responsiva
    const draft = newTask;
    const updatedTasks = [...tasks, createdTask];
    setTasks(updatedTasks);
    saveTasksToLocalStorage(updatedTasks);
    setIsAddModalOpen(false);
    setNewTask({
      title: '',
      description: undefined,
      urgency: 5,
      importance: 5,
      tags: [],
      start_date: null
    });

    // Mesmo id da tela: sem ele o servidor inventa outro e as próximas atualizações,
    // conclusões e exclusões desta tarefa não a encontram.
    const saved = await persist(() => dbCreateTask({
      id: createdTask.id,
      title: createdTask.title,
      description: createdTask.description,
      urgency: createdTask.urgency,
      importance: createdTask.importance,
      quadrant: createdTask.quadrant,
      completed: createdTask.completed,
      tags: createdTask.tags,
      start_date: createdTask.start_date
    }), current => current.filter(t => t.id !== createdTask.id), 'Não foi possível criar a tarefa');

    if (saved) {
      toast({ title: 'Tarefa adicionada' });
    } else {
      // devolve o que foi digitado para o usuário tentar de novo
      setNewTask(draft);
      setAddAnswered({ urgent: true, important: true });
      setIsAddModalOpen(true);
    }
  };

  const calculateQuadrant = quadrantFor;

  // Abre "Nova tarefa". Vindo de um quadrante, ele já vem escolhido; pelo botão geral, volta ao padrão.
  const openAddModal = (quadrant?: number) => {
    rememberOpener();
    const base = quadrant === undefined ? { urgency: 5, importance: 5 } : QUADRANT_PRESETS[quadrant];
    setNewTask(prev => ({ ...prev, ...base }));
    setAddPreset(quadrant ?? null);
    setAddAnswered({ urgent: quadrant !== undefined, important: quadrant !== undefined });
    setIsAddModalOpen(true);
  };

  const toggleTaskCompletion = async (taskId: string) => {
    const taskToUpdate = tasks.find(t => t.id === taskId);
    if (!taskToUpdate) return;

    // Pelo teclado, o cartão concluído sai da matriz com o foco: passa para o vizinho.
    const byKeyboard = !!document.activeElement?.closest('.matrix-card') && document.activeElement.matches(':focus-visible');
    if (byKeyboard) {
      rememberOpener(taskId);
      window.setTimeout(() => {
        if (document.activeElement !== document.body) return;
        (cardMenuButton(taskId) ?? cardMenuButton(openerRef.current.neighborId) ?? newTaskButtonRef.current)?.focus({ preventScroll: true });
      }, 50);
    }

    const newCompleted = !taskToUpdate.completed;
    const completedAt = newCompleted ? new Date() : null;

    // Atualizar estado local imediatamente
    const updatedTasks = tasks.map(task => {
      if (task.id === taskId) {
        const newTask = { ...task, completed: newCompleted, completedAt };
        return newTask;
      }
      return task;
    });

    setTasks(updatedTasks);

    saveTasksToLocalStorage(updatedTasks);

    const saved = await persist(() => dbToggleTask(taskId, newCompleted), restoreTask(taskToUpdate), 'Não foi possível atualizar a tarefa');
    if (saved) {
      recordUndo(
        { what: newCompleted ? 'Tarefa concluída' : 'Tarefa reaberta', from: taskToUpdate, to: { ...taskToUpdate, completed: newCompleted, completedAt } },
        `"${taskToUpdate.title}".`,
      );
    }
  };

  const deleteTask = async (taskId: string) => {
    const before = tasks.find(t => t.id === taskId);
    updateTasks(tasks.filter(task => task.id !== taskId));

    const saved = await persist(() => dbDeleteTask(taskId), restoreTask(before), 'Não foi possível excluir a tarefa');
    if (saved && before) recordUndo({ what: 'Tarefa excluída', from: before, to: null }, `"${before.title}".`);
  };

  // Estado para o diálogo de confirmação de exclusão
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);

  // Os diálogos abrem sem gatilho próprio (e o título já nasce com foco), então o Radix não sabe para onde
  // devolver o foco ao fechar. Guardamos quem abriu; se ele sumiu (item do menu "…"), vai para o "…" do cartão.
  // Se a tarefa foi excluída, vai para o cartão vizinho ou, sem nenhum, para "Nova tarefa".
  const openerRef = useRef<{ el: HTMLElement | null; taskId: string | null; neighborId: string | null }>({ el: null, taskId: null, neighborId: null });
  const newTaskButtonRef = useRef<HTMLButtonElement>(null);
  const cardMenuButton = (taskId: string | null) =>
    taskId ? document.querySelector<HTMLElement>(`#task-${window.CSS.escape(taskId)} [data-testid^="button-more-"]`) : null;
  const rememberOpener = (taskId: string | null = null) => {
    const el = document.activeElement;
    const cards = Array.from(document.querySelectorAll('.matrix-card[id^="task-"]'), c => c.id.slice('task-'.length));
    const at = taskId ? cards.indexOf(taskId) : -1;
    const neighborId = at < 0 ? null : cards[at + 1] ?? cards[at - 1] ?? null;
    openerRef.current = { el: el instanceof HTMLElement && el !== document.body ? el : null, taskId, neighborId };
  };
  const dialogOpen = isAddModalOpen || isEditModalOpen || isDeleteDialogOpen;
  const dialogWasOpen = useRef(false);
  useEffect(() => {
    if (dialogOpen) { dialogWasOpen.current = true; return; }
    if (!dialogWasOpen.current) return;
    dialogWasOpen.current = false;
    // espera a animação de saída do diálogo terminar (o Radix ainda segura o foco nesse tempo)
    let tries = 0;
    const timer = window.setInterval(() => {
      const { el, taskId, neighborId } = openerRef.current;
      const closing = !!document.querySelector('[role="dialog"], [role="alertdialog"]');
      if (closing && ++tries < 20) return;
      window.clearInterval(timer);
      if (closing) return;
      const target = el?.isConnected ? el : cardMenuButton(taskId) ?? cardMenuButton(neighborId) ?? newTaskButtonRef.current;
      target?.focus({ preventScroll: true });
    }, 50);
    return () => window.clearInterval(timer);
  }, [dialogOpen]);

  // "Mover para…" remonta o cartão no outro quadrante, e o foco se perderia com o "…" antigo.
  const moveTaskFromMenu = (task: Task, quadrant: number) => {
    void moveTaskToQuadrant(task, quadrant);
    window.setTimeout(() => {
      // no toque a página não pula; no teclado o cartão focado precisa ficar à vista
      cardMenuButton(task.id)?.focus({ preventScroll: window.matchMedia('(pointer: coarse)').matches });
    }, 50);
  };

  // Função para confirmar a exclusão
  const confirmDeleteTask = (taskId: string) => {
    rememberOpener(taskId);
    setTaskToDelete(taskId);
    setIsDeleteDialogOpen(true);
  };

  // Função para realizar a exclusão após confirmação
  const handleConfirmDelete = () => {
    if (taskToDelete) {
      deleteTask(taskToDelete);
      setTaskToDelete(null);
    }
    setIsDeleteDialogOpen(false);
  };

  // Função para cancelar a exclusão
  const handleCancelDelete = () => {
    setTaskToDelete(null);
    setIsDeleteDialogOpen(false);
  };




  // Estado para edição inline rápida
  const [inlineEditingTaskId, setInlineEditingTaskId] = useState<string | null>(null);
  const [inlineEditTitle, setInlineEditTitle] = useState('');
  const [inlineEditDescription, setInlineEditDescription] = useState('');

  // Função para iniciar edição inline
  const startInlineEdit = (task: Task) => {
    setInlineEditingTaskId(task.id);
    setInlineEditTitle(task.title);
    setInlineEditDescription(task.description || '');
  };

  // Função para salvar edição inline
  const saveInlineEdit = (taskId: string) => {
    const before = tasks.find(t => t.id === taskId);
    const title = inlineEditTitle.trim();
    if (!title || !before) return;
    const description = inlineEditDescription;

    applyTasks(current => current.map(task => task.id === taskId ? { ...task, title, description } : task));
    cancelInlineEdit();
    void persist(() => dbUpdateTask(taskId, { title, description }), restoreTask(before), 'Não foi possível salvar a edição').then(saved => {
      if (saved) recordUndo({ what: 'Tarefa atualizada', from: before, to: { ...before, title, description } }, `"${title}".`);
    });
  };

  // Função para cancelar edição inline
  const cancelInlineEdit = () => {
    setInlineEditingTaskId(null);
    setInlineEditTitle('');
    setInlineEditDescription('');
  };


  // Função para filtrar tarefas por tags
  const handleTagFilter = (type: 'project' | 'context' | 'lifearea', value: string | null) => {
    setTagFilters(prev => ({
      ...prev,
      [type]: value
    }));
  };

  // Função para renderizar tarefas em cada quadrante
  const searchTerms = normalizeText(searchQuery).split(/\s+/).filter(Boolean);
  const searchActive = searchTerms.length > 0;
  const filterActive = searchActive || !!tagFilters.project || !!tagFilters.context || !!tagFilters.lifearea;

  // Busca: todas as palavras precisam aparecer no título, na descrição ou no nome de uma tag (sem acento, sem caixa).
  const matchesSearch = (task: Task) => {
    if (!searchActive) return true;
    const haystack = normalizeText([
      task.title,
      task.description || '',
      ...(task.tags || []).map(id => getTagById(id)?.name || ''),
    ].join(' \n '));
    return searchTerms.every(term => haystack.includes(term));
  };

  // Filtros de tag (a seleção por tipo e a lista de tags escolhidas); não olha quadrante nem conclusão.
  const matchesFilters = (task: Task) => {
    const matchesProjectFilter = !tagFilters.project ||
      (task.tags && task.tags.includes(tagFilters.project));
    const matchesContextFilter = !tagFilters.context ||
      (task.tags && task.tags.includes(tagFilters.context));
    const matchesLifeareaFilter = !tagFilters.lifearea ||
      (task.tags && task.tags.includes(tagFilters.lifearea));
    return !!(matchesProjectFilter && matchesContextFilter && matchesLifeareaFilter && matchesSearch(task));
  };

  // A faixa de filtros só aparece nas listas durante a busca; só então os filtros valem nelas.
  const matchesList = (task: Task) => (searchActive ? matchesFilters(task) : matchesSearch(task));
  const loadingEmpty = isLoadingTasks && tasks.length === 0;

  // Ordem do quadrante: prazo (atrasadas primeiro), depois urgência, importância e criação.
  const quadrantTasks = (quadrantNumber: number) =>
    tasks
      .filter(task => task.quadrant === quadrantNumber - 1 && !task.completed && matchesFilters(task))
      .sort(compareByDue);

  // Próxima tarefa: a primeira de Fazer agora; se vazio, a primeira de Agendar.
  const nextTaskId = (quadrantTasks(1)[0] ?? quadrantTasks(2)[0])?.id;

  const renderTasks = (quadrantNumber: number) => {
    const filteredTasks = quadrantTasks(quadrantNumber);

    return (
      <div className="space-y-2">
        <SortableContext
          items={filteredTasks.map(t => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {filteredTasks.length === 0 ? (
            <p className="empty-note">{loadingEmpty ? 'Carregando tarefas...' : filterActive ? 'Nenhuma tarefa com este filtro.' : QUADRANT_EMPTY[quadrantNumber]}</p>
          ) : (
            filteredTasks.map(task => (
              <SortableTaskCard
                key={task.id}
                task={task}
                onSelectForTimer={handleSelectTaskForTimer}
                isSelectedForTimer={selectedTimerTask?.id === task.id}
                isNext={task.id === nextTaskId}
              />
            ))
          )}
        </SortableContext>
      </div>
    );
  };

  // O servidor é a fonte da verdade; o localStorage guarda só uma cópia para uso offline.
  // Função auxiliar para salvar essa cópia
  const saveTasksToLocalStorage = (tasks) => {
    try {
      writeTaskCache(apiUserId, tasks);
    } catch (error) {
      console.error('Erro ao salvar tarefas no localStorage:', error);
    }
  };

  // Função para atualizar o estado de tarefas e salvá-las no localStorage
  const updateTasks = (newTasks) => {
    setTasks(newTasks);
    saveTasksToLocalStorage(newTasks);
  };

  const applyTasks = (change: (current: Task[]) => Task[]) => {
    setTasks(current => {
      const next = change(current);
      saveTasksToLocalStorage(next);
      return next;
    });
  };

  // Devolve uma tarefa ao estado anterior (ou a recoloca, se tinha sido excluída).
  const restoreTask = (before: Task | undefined) => (current: Task[]) => {
    if (!before) return current;
    return current.some(t => t.id === before.id)
      ? current.map(t => (t.id === before.id ? before : t))
      : [...current, before];
  };

  // O servidor é a fonte da verdade e não há fila de reenvio: se a gravação falhar,
  // desfaz a mudança e avisa, em vez de mostrar algo que sumiria no próximo carregamento.
  const persist = async (
    save: () => Promise<{ error: Error | null }>,
    undo: (current: Task[]) => Task[],
    failTitle: string,
  ): Promise<boolean> => {
    const { error } = await save();
    if (!error) return true;
    console.error(failTitle, error);
    applyTasks(undo);
    if (error instanceof ApiError && error.status === 401) return false; // o AuthContext já avisa
    toast({ title: failTitle, description: `${asSentence(error.message)} A alteração foi desfeita.`, variant: 'destructive' });
    return false;
  };

  // Timer Widget handlers
  const handleTimerWidgetStart = useCallback((taskId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
      setActiveTimer(taskId);
      setTasks((prevTasks) =>
        prevTasks.map((t) =>
          t.id === taskId ? { ...t, isTimerActive: true } : t
        )
      );
    }
  }, [tasks]);

  const handleTimerWidgetComplete = useCallback(async (taskId: string, timeSpent: number) => {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
      const currentTimeSpent = task.timeSpent || 0;
      const newTimeSpent = currentTimeSpent + timeSpent;

      const updatedTasks = tasks.map((t) =>
        t.id === taskId ? { ...t, timeSpent: newTimeSpent, isTimerActive: false } : t
      );

      setTasks(updatedTasks);
      saveTasksToLocalStorage(updatedTasks);

      if (!await persist(() => dbUpdateTask(taskId, { time_spent: newTimeSpent }), restoreTask(task), 'Não foi possível registrar o tempo')) return;

      toast({
        title: 'Foco concluído!',
        description: `+${Math.floor(timeSpent / 60)} min de foco registrados em "${task.title}"`,
      });
    }
  }, [tasks, toast]);

  const handleTimerWidgetStop = useCallback(() => {
    setActiveTimer(null);
    setTasks((prevTasks) =>
      prevTasks.map((t) =>
        t.isTimerActive ? { ...t, isTimerActive: false } : t
      )
    );
  }, []);

  // O relógio do cartão inicia o timer direto (1 clique); o chip fica fora da área de conteúdo.
  const [timerStartSignal, setTimerStartSignal] = useState(0);
  const [timerStopSignal, setTimerStopSignal] = useState(0);
  const [timerHost, setTimerHost] = useState<HTMLElement | null>(null);
  const handleSelectTaskForTimer = useCallback((task: Task) => {
    setSelectedTimerTask(task);
    setTimerStartSignal((n) => n + 1);
  }, []);
  const requestTimerStop = useCallback(() => setTimerStopSignal((n) => n + 1), []);

  // Modo API: o servidor é a fonte da verdade e o localStorage fica só como cache offline.
  // Tarefas que existem apenas no localStorage não são enviadas automaticamente (evita
  // subir tarefas de demonstração); a importação é uma decisão da fase 5.
  const apiUserId = user?.uid ?? (user as unknown as { id?: string } | null)?.id;
  // Trocar de conta ou sair zera a história de desfazer (e o aviso dela).
  useEffect(() => {
    historyVersionRef.current += 1;
    undoStackRef.current = [];
    redoStackRef.current = [];
    if (historyToastRef.current !== null) toastDismiss(historyToastRef.current);
    historyToastRef.current = null;
  }, [apiUserId]);

  useEffect(() => {
    if (!USE_API || !apiUserId) return;
    let cancelled = false;
    setIsLoadingTasks(true);
    setLoadError(null);
    (async () => {
      try {
        const { data, error } = await dbGetTasks(apiUserId);
        if (cancelled) return;
        if (error || !data) {
          console.warn('Não foi possível carregar as tarefas do servidor; mantendo o cache local.', error);
          setLoadError(error?.message ?? 'Erro desconhecido');
          return;
        }
        const loaded: Task[] = data.map(t => ({
          id: t.id as string,
          title: t.title,
          description: t.description ?? undefined,
          urgency: t.urgency,
          importance: t.importance,
          quadrant: t.quadrant,
          completed: t.completed,
          createdAt: t.created_at ? new Date(t.created_at) : new Date(),
          completedAt: t.completed_at ? new Date(t.completed_at) : null,
          timeSpent: t.time_spent ?? 0,
          tags: t.tags ?? [],
          start_date: t.start_date ?? null
        }));
        setTasks(loaded);
        saveTasksToLocalStorage(loaded);
      } finally {
        if (!cancelled) setIsLoadingTasks(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiUserId, reloadKey]);

  // Carregar tarefas do localStorage ao inicializar
  useEffect(() => {
    try {
      const savedTasks = readTaskCache(apiUserId);
      if (!savedTasks) setTasks([]);
      if (savedTasks) {
        const parsedTasks = JSON.parse(savedTasks);
        // Converter strings de data para objetos Date
        const formattedTasks = parsedTasks.map(task => ({
          ...task,
          createdAt: task.createdAt ? new Date(task.createdAt) : new Date(),
          completedAt: task.completedAt ? new Date(task.completedAt) : null,
          // Prazo fica como texto, como veio; a leitura do dia é de lib/taskDue
          start_date: task.start_date || null
        }));
        setTasks(formattedTasks);
      }
    } catch (error) {
      console.error('Erro ao carregar tarefas do localStorage:', error);
    }
  }, [apiUserId]);

  const matrixCtx: MatrixCtxValue = {
    tasks, openAddModal, overQuadrant, activeId,
    tagFilters, handleTagFilter, matchesFilters, matchesSearch, filterActive, searchQuery, setSearchQuery, toggleTaskCompletion,
    inlineEditingTaskId, inlineEditTitle, inlineEditDescription,
    setInlineEditTitle, setInlineEditDescription,
    startInlineEdit, saveInlineEdit, cancelInlineEdit,
    handleEditTask, confirmDeleteTask, moveTask: moveTaskFromMenu, activeTimer, stopTimer: requestTimerStop, formatTime,
  };

  return (
    <MatrixCtx.Provider value={matrixCtx}>
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{ announcements, screenReaderInstructions }}
    >
      <div className="w-full mx-auto relative">
        <div className={isDeleteDialogOpen ? 'pointer-events-none' : ''}>
          <PageHeader
            title="Matriz"
            actions={
              <>
              <span ref={setTimerHost} className="relative flex items-center" />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      ref={newTaskButtonRef}
                      onClick={() => openAddModal()}
                      aria-keyshortcuts="N"
                      className="min-h-[44px] px-4 py-2 bg-primary text-primary-foreground rounded-lg transition-all duration-300 hover:bg-primary/90 hover:shadow-md shadow-sm flex items-center gap-1.5 justify-center"
                      title="Adicionar nova tarefa (atalho: N)"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="text-sm font-medium">Nova tarefa</span>
                      <kbd className="hidden md:inline-block ml-1 rounded border border-white/40 px-1.5 text-xs font-medium leading-5" aria-hidden="true">N</kbd>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>Nova tarefa (tecla N)</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              </>
            }
          />

          {loadError && (
            <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
              <p>Não foi possível carregar suas tarefas. {asSentence(loadError)} O que aparece abaixo pode estar desatualizado.</p>
              <button
                type="button"
                onClick={() => setReloadKey(k => k + 1)}
                disabled={isLoadingTasks}
                className="rounded-lg border border-[#991b1b] px-4 py-2 font-medium disabled:opacity-50"
              >
                {isLoadingTasks ? 'Carregando...' : 'Tentar novamente'}
              </button>
            </div>
          )}

          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <div className="flex flex-col md:flex-row md:items-center gap-3 mb-3">
            <TabsList aria-label="Visões das tarefas" className="grid grid-cols-3 w-full md:w-80 flex-shrink-0 border rounded-lg p-1 bg-muted/20 shadow-sm">
              <TabsTrigger value="matriz" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px]">
                <div className="flex items-center gap-1.5">
                  <LayoutGrid className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Matriz</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="concluidas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Concluídas</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="todas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px]">
                <div className="flex items-center gap-1.5">
                  <List className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Todas</span>
                </div>
              </TabsTrigger>
            </TabsList>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <TaskSearch />
              <QuickTagSelector visible={tab === 'matriz'} />
            </div>
            </div>

            {(tab === 'matriz' || searchActive) && <FilterStrip />}

            <TabsContent value="matriz" className="space-y-4">
              {/* Layout único: 1 coluna no celular, grid 2x2 a partir de md.
                  Cada quadrante é montado uma só vez (ids do dnd-kit únicos). */}
              {searchActive && !tasks.some(t => !t.completed && matchesFilters(t)) && <SearchEmpty />}
              {!searchActive && !loadingEmpty && tasks.length > 0 && tasks.every(t => t.completed) && (
                <section className="all-done" aria-labelledby="all-done-title" data-testid="all-done">
                  <CheckCircle className="all-done-icon" aria-hidden="true" />
                  <div className="all-done-body">
                    <h2 id="all-done-title" className="all-done-title">Tudo feito</h2>
                    <p className="all-done-text">Todas as tarefas da matriz foram concluídas. Adicione uma nova ou veja o que você já fez.</p>
                  </div>
                  <div className="all-done-actions">
                    <button type="button" className="all-done-btn all-done-btn-primary" onClick={() => openAddModal()}>Nova tarefa</button>
                    <button type="button" className="all-done-btn" onClick={() => navigate('/productivity')}>Ver produtividade</button>
                  </div>
                </section>
              )}
              {/* Em telas de toque não há alça de arraste: diz onde está a ação de mover. */}
              {tasks.some(t => !t.completed) && (
                <p className="touch-move-hint">
                  Para mover uma tarefa, toque em <MoreHorizontal className="inline h-4 w-4 align-text-bottom" role="img" aria-label="Mais ações" /> e escolha o quadrante.
                </p>
              )}
              <div className="matrix-grid grid grid-cols-1 md:grid-cols-[1.75rem_1fr_1fr] items-start gap-4 md:gap-x-5 md:gap-y-3">
                {/* Eixos (só no desktop; no celular cada quadrante traz a sua regra) */}
                <div className="hidden md:block" aria-hidden="true" />
                <div className="matrix-axis matrix-axis-col hidden md:block" aria-hidden="true">Urgente</div>
                <div className="matrix-axis matrix-axis-col hidden md:block" aria-hidden="true">Não urgente</div>
                {QUADRANT_PANELS.map(({ taskQuadrant, urgentLabel: _u, importantLabel, ...panel }, i) => (
                  <React.Fragment key={panel.quadrantIndex}>
                    {i % 2 === 0 && (
                      <div className="matrix-axis matrix-axis-row hidden md:flex self-stretch" aria-hidden="true">{importantLabel}</div>
                    )}
                    <QuadrantContainer {...panel}>
                      {renderTasks(taskQuadrant)}
                    </QuadrantContainer>
                  </React.Fragment>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="concluidas">
              <div className="space-y-2 max-w-3xl">
                <h2 className="sr-only">Tarefas concluídas</h2>
                {tasks
                  .filter(task => task.completed && matchesList(task))
                  .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
                  .map(task => (
                    <ListTaskCard
                      key={task.id}
                      task={task}
                      onSelectForTimer={handleSelectTaskForTimer}
                      isSelectedForTimer={selectedTimerTask?.id === task.id}
                    />
                  ))}
                {tasks.filter(task => task.completed && matchesList(task)).length === 0 && (
                  searchActive ? <SearchEmpty /> : <p className="empty-note">{loadingEmpty ? 'Carregando tarefas...' : 'Nenhuma tarefa concluída ainda.'}</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="todas">
              <div className="space-y-2 max-w-3xl">
                <h2 className="sr-only">Todas as tarefas</h2>
                {tasks
                  .filter(matchesList)
                  .sort((a, b) => (b.createdAt.getTime() || 0) - (a.createdAt.getTime() || 0))
                  .map(task => (
                    <ListTaskCard
                      key={task.id}
                      task={task}
                      onSelectForTimer={handleSelectTaskForTimer}
                      isSelectedForTimer={selectedTimerTask?.id === task.id}
                    />
                  ))}
                {tasks.filter(matchesList).length === 0 && (
                  searchActive ? <SearchEmpty /> : <p className="empty-note">{loadingEmpty ? 'Carregando tarefas...' : 'Nenhuma tarefa ainda. Use “Nova tarefa” para começar.'}</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {isAddModalOpen && (
          <AddTaskModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            presetQuadrant={addPreset}
            onAddTask={handleAddTask}
            newTask={newTask}
            setNewTask={setNewTask}
            answered={addAnswered}
            setAnswered={setAddAnswered}
            isDarkMode={isDarkMode}
          />
        )}

        {isEditModalOpen && selectedTask && (
          <EditTaskModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSave={handleSaveTask}
            onDelete={deleteTask}
            task={{
              id: selectedTask.id,
              title: selectedTask.title,
              description: selectedTask.description || '',
              urgency: selectedTask.urgency,
              importance: selectedTask.importance,
              completed: selectedTask.completed,
              tags: selectedTask.tags,
              start_date: selectedTask.start_date
            }}
            isDarkMode={isDarkMode}
          />
        )}

        {/* Botão de ação flutuante para dispositivos móveis */}


        {/* Modal de confirmação de exclusão personalizado */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={(open) => !open && handleCancelDelete()}>
          <AlertDialogContent className="op-light max-w-md rounded-2xl border-[#e5e7eb] bg-white text-[#0f172a]">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir esta tarefa?</AlertDialogTitle>
              <AlertDialogDescription className="break-words text-[#475569]">
                “{tasks.find(t => t.id === taskToDelete)?.title || 'Tarefa'}” será excluída. Você poderá desfazer pelo aviso ou com Ctrl+Z.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction className="bg-[#dc2626] text-white hover:bg-[#b91c1c]" onClick={handleConfirmDelete}>Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Overlay de arrasto - mostra a tarefa sendo arrastada */}
        <DragOverlay dropAnimation={{
          duration: 250,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}>
          {activeTask ? (
            <div className="op-light matrix-drag-overlay p-3 max-w-xs">
              <div className="flex items-center gap-2">
                <Move className="h-4 w-4 text-[var(--industrial-accent)]" />
                <h4 className="font-bold text-sm truncate text-[var(--industrial-text)]">{activeTask.title}</h4>
              </div>
              {activeTask.description && (
                <p className="text-xs mt-1 text-[var(--industrial-text-muted)] truncate">{activeTask.description}</p>
              )}
              {activeTask.tags && activeTask.tags.length > 0 && (
                <div className="flex gap-1 mt-2">
                  {activeTask.tags.slice(0, 3).map(tagId => {
                    const tag = getTagById(tagId);
                    return tag ? (
                      <span key={tagId} className="text-xs px-1.5 py-0.5 rounded-sm" style={{ backgroundColor: tagTint(tag.color), color: tagInk(tag.color) }}>
                        {tag.name}
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          ) : null}
        </DragOverlay>

        {/* Timer Widget Flutuante */}
        <TimerWidget
          activeTask={selectedTimerTask}
          onTimerComplete={handleTimerWidgetComplete}
          onTimerStart={handleTimerWidgetStart}
          onTimerStop={handleTimerWidgetStop}
          tasks={tasks.filter((t) => !t.completed)}
          onPickTask={(id) => setSelectedTimerTask(id ? tasks.find((t) => t.id === id) ?? null : null)}
          startSignal={timerStartSignal}
          stopSignal={timerStopSignal}
          chipHost={timerHost}
        />
      </div>
    </DndContext>
    </MatrixCtx.Provider>
  );
};
