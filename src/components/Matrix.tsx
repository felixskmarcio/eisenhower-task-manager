import { useTags } from '@/contexts/TagContext';
import { onTag, tagEdge, tagInk, tagTint } from '@/lib/tagColor';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useNavigate } from 'react-router-dom';
import { Clock, CheckCircle, Plus, Trash2, List, Pencil, ChevronLeft, ChevronRight, Volume2, Headphones, X, LayoutGrid, AlertTriangle, Calendar as LucideCalendar, CalendarIcon, GripVertical, MoreHorizontal, Move, Flame, Users, Inbox, PartyPopper, Trophy, ArrowRight } from 'lucide-react';
import { Check, Search } from 'lucide-react';
import AddTaskModal from './AddTaskModal';
import { QUADRANT_LABELS, QUADRANT_LEVELS, QUADRANT_PRESETS, quadrantFor } from '@/lib/quadrants';
import EditTaskModal from './EditTaskModal';
import { TimerWidget } from './TimerWidget';
import { PageHeader } from './PageHeader';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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
    title: 'Urgente e Importante',
    description: 'Faça primeiro: Crises, problemas urgentes, tarefas com prazo',
    urgentLabel: 'Urgente',
    importantLabel: 'Importante',
    colorClass: 'bg-gradient-to-br from-red-50 to-orange-50 border-red-200/30',
  },
  {
    quadrantIndex: 1,
    taskQuadrant: 2,
    title: 'Importante, Não Urgente',
    description: 'Planeje: Preparação, prevenção, planejamento e relacionamentos',
    urgentLabel: 'Não urgente',
    importantLabel: 'Importante',
    colorClass: 'bg-gradient-to-br from-blue-50 to-purple-50 border-blue-200/30',
  },
  {
    quadrantIndex: 2,
    taskQuadrant: 3,
    title: 'Urgente, Não Importante',
    description: 'Delegue: Interrupções, reuniões, e-mails, chamadas',
    urgentLabel: 'Urgente',
    importantLabel: 'Não importante',
    colorClass: 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200/30',
  },
  {
    quadrantIndex: 3,
    taskQuadrant: 4,
    title: 'Não Urgente, Não Importante',
    description: 'Elimine: Distrações, tarefas triviais, tempo perdido',
    urgentLabel: 'Não urgente',
    importantLabel: 'Não importante',
    colorClass: 'bg-gradient-to-br from-green-50 to-teal-50 border-green-200/30',
  },
] as const;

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

// Componente de quadrante responsivo com useDroppable — Redesign Premium
const QuadrantContainer = ({ title, description, children, urgentLabel, importantLabel, colorClass, quadrantIndex }: {
  title: string;
  description: string;
  children: React.ReactNode;
  urgentLabel: string;
  importantLabel: string;
  colorClass: string;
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

  return (
    <motion.div
      ref={setNodeRef}
      className={`quadrant-card q${quadrantIndex + 1} h-full flex flex-col ${isDropTarget ? 'is-drop-target' : ''}`}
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
            <p>{description}</p>
          </div>
        </div>
        <div className="quadrant-header-right">
          <span
            className="quadrant-badge"
            aria-label={filterActive ? `${shownCount} de ${taskCount} tarefas` : `${taskCount} ${taskCount === 1 ? 'tarefa' : 'tarefas'}`}
          >
            {filterActive ? `${shownCount} de ${taskCount}` : taskCount}
          </span>
          <div className="quadrant-indicator" />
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
      </div>

      {/* Footer com botão Adicionar */}
      <div className="quadrant-footer">
        <button
          onClick={() => openAddModal(quadrantIndex)}
          className="quadrant-add-btn"
        >
          <Plus className="w-3 h-3 quadrant-add-icon" />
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
    <div className="task-search relative w-full md:w-64 flex-shrink-0" role="search" data-task-search="">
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
        className="task-search-input h-11 md:h-9 w-full rounded-lg border border-[#cbd5e1] bg-white pl-9 pr-20 text-sm text-[#0f172a] placeholder:text-[#556478] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4f46e5]"
      />
      {searchQuery ? (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => { setSearchQuery(''); inputRef.current?.focus(); }}
          className="absolute right-1 top-1/2 flex h-11 w-11 md:h-8 md:w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#556478] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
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

// Filtro por tag: chips em uma linha (rolagem horizontal no celular, quebra de linha no desktop)
const QuickTagSelector = () => {
  const { tagFilters, handleTagFilter } = useMatrixCtx();
  const { tags } = useTags();
  if (tags.length === 0) return null;
  return (
    <div className="tag-selector flex items-center gap-2 min-w-0" role="group" aria-label="Filtrar por tag" data-tag-filter="">
      <span className="text-xs font-medium text-[#556478] whitespace-nowrap">Tags:</span>
      <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible min-w-0 py-0.5">
        {tags.map(tag => (
          <button
            key={tag.id}
            type="button"
            aria-pressed={tagFilters.project === tag.id}
            onClick={() => handleTagFilter('project', tagFilters.project === tag.id ? null : tag.id)}
            className="px-3 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap flex-shrink-0"
            style={tagFilters.project === tag.id
              ? { background: tag.color, color: onTag(tag.color), borderColor: tagEdge(tag.color) }
              : { background: tagTint(tag.color), color: tagInk(tag.color), borderColor: 'transparent' }}
          >
            {tagFilters.project === tag.id
              ? <Check className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
              : <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: tagEdge(tag.color) }} />}
            <span>{tag.name}</span>
          </button>
        ))}
      </div>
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
const TaskCardBody = ({ task, timeLeft, taskTimeSpent, onSelectForTimer, isSelectedForTimer, showQuadrant }: {
  task: Task;
  timeLeft: number;
  taskTimeSpent: { [key: string]: number };
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
  showQuadrant?: boolean;
}) => {
  const { getTagById } = useTags();
  const isMobile = useIsMobile();
  const { toggleTaskCompletion, inlineEditingTaskId, inlineEditTitle, inlineEditDescription, setInlineEditTitle, setInlineEditDescription, startInlineEdit, saveInlineEdit, cancelInlineEdit, handleEditTask, confirmDeleteTask, activeTimer, stopTimer, formatTime } = useMatrixCtx();

  const tags = (task.tags ?? []).map(id => getTagById(id)).filter((t): t is NonNullable<typeof t> => !!t);
  const spentSeconds = activeTimer === task.id ? (taskTimeSpent[task.id] || 0) : (task.timeSpent || 0);
  const hasTime = spentSeconds > 0 || activeTimer === task.id;
  const qName = QUADRANT_NAMES[task.quadrant];
  const hasMeta = showQuadrant || tags.length > 0 || !!task.start_date || hasTime;

  return (
    <div className="matrix-task-card task-row group rounded-none">
      <div className="matrix-card-row task-row-main">
        <span className="task-grip" aria-hidden="true"><GripVertical className="h-4 w-4" /></span>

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
                maxLength={100}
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
                className={`task-row-title cursor-pointer ${task.completed ? 'is-done' : ''}`}
                title={task.title}
                onDoubleClick={() => startInlineEdit(task)}
              >
                {task.title}
              </h3>
              {task.description && (
                <p className="task-row-desc cursor-pointer" onDoubleClick={() => startInlineEdit(task)}>
                  {task.description}
                </p>
              )}
              {hasMeta && (
                <div className="task-row-meta">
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
                  {task.start_date && (
                    <span>
                      <CalendarIcon className="w-3 h-3" aria-hidden="true" />
                      {new Date(task.start_date).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                  {hasTime && (
                    <span>
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {Math.floor(spentSeconds / 60)}m
                      {activeTimer === task.id && <span className="animate-pulse ml-1">em andamento</span>}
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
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
                    <Clock className="w-4 h-4 mr-2" aria-hidden="true" />
                    Iniciar foco
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="task-menu-item is-danger" onSelect={() => confirmDeleteTask(task.id)}>
                  <Trash2 className="w-4 h-4 mr-2" aria-hidden="true" />
                  Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <div className="matrix-card-actions task-row-actions">
            <button
              onClick={() => handleEditTask(task)}
              className="task-icon-btn"
              title="Editar"
              aria-label={`Editar tarefa: ${task.title}`}
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => confirmDeleteTask(task.id)}
              className="task-icon-btn is-danger"
              title="Excluir"
              aria-label={`Excluir tarefa: ${task.title}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            {activeTimer === task.id ? (
              <button
                onClick={stopTimer}
                className="task-icon-btn is-stop"
                title="Parar Timer"
                aria-label={`Parar timer: ${task.title}`}
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => onSelectForTimer(task)}
                disabled={task.completed}
                className={`task-icon-btn ${isSelectedForTimer ? 'is-active' : ''}`}
                title="Iniciar Timer"
                aria-label={`Iniciar timer: ${task.title}`}
                data-testid={`button-select-timer-${task.id}`}
              >
                <Clock className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

type TaskCardProps = {
  task: Task;
  timeLeft: number;
  taskTimeSpent: { [key: string]: number };
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
  showQuadrant?: boolean;
};

// Cartão da matriz: arrastável entre quadrantes (mouse, toque e teclado).
const SortableTaskCard = (props: TaskCardProps) => {
  const { task } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`matrix-card matrix-card-draggable ${task.completed ? 'is-done' : ''} ${isDragging ? 'matrix-card-dragging' : ''}`}
      id={`task-${task.id}`}
      {...attributes}
      {...listeners}
    >
      <TaskCardBody {...props} />
    </div>
  );
};

// Cartão das abas Concluídas e Todas: mesmo corpo, em uma coluna, sem arrastar.
const ListTaskCard = (props: TaskCardProps) => (
  <div className={`matrix-card ${props.task.completed ? 'is-done' : ''}`} id={`task-${props.task.id}`}>
    <TaskCardBody {...props} showQuadrant />
  </div>
);


export const Matrix = () => {
  const { getTagById } = useTags();
  const { toast, dismiss: toastDismiss } = useToast();
  const { user } = useAuth();
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState('matriz');
  const [activeTimer, setActiveTimer] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60); // 25 minutes in seconds
  const [isBreak, setIsBreak] = useState(false);
  const [intervalId, setIntervalId] = useState<NodeJS.Timeout | null>(null);
  const [timerElapsed, setTimerElapsed] = useState<number>(0);
  const [taskTimeSpent, setTaskTimeSpent] = useState<{ [key: string]: number }>({});
  const [selectedTimerTask, setSelectedTimerTask] = useState<Task | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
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
        distance: 4, // Reduzido para facilitar o início do drag
      },
    }),
    useSensor(CardTouchSensor, {
      activationConstraint: {
        delay: 200, // Segurar para arrastar; deslizar rola a página
        tolerance: 8, // Mais tolerância para não cancelar acidentalmente
      },
    }),
    useSensor(CardKeyboardSensor)
  );


  // Limpar o intervalo quando o componente for desmontado
  useEffect(() => {
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [intervalId]);

  const startTimer = (taskId: string) => {
    if (activeTimer && activeTimer !== taskId) {
      stopTimer();
    }

    setActiveTimer(taskId);
    setIsBreak(false);
    setTimeLeft(25 * 60);
    setTimerElapsed(0);

    // Inicializar ou recuperar o tempo já gasto na tarefa
    const currentTask = tasks.find(t => t.id === taskId);
    setTaskTimeSpent(prev => ({
      ...prev,
      [taskId]: currentTask?.timeSpent || 0
    }));

    const newInterval = setInterval(() => {
      setTimeLeft((prevTime) => {
        if (prevTime <= 1) {
          if (!isBreak) {
            setIsBreak(true);
            return 5 * 60; // 5 minutes break
          } else {
            stopTimer();
            return 25 * 60;
          }
        }
        return prevTime - 1;
      });

      // Atualizar apenas o tempo decorrido sem modificar o estado das tarefas a cada segundo
      setTimerElapsed(prev => prev + 1);

      // Atualiza o tempo gasto na tarefa atual em um objeto separado
      setTaskTimeSpent(prev => ({
        ...prev,
        [taskId]: (prev[taskId] || 0) + 1
      }));
    }, 1000);

    setIntervalId(newInterval);
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId ? { ...task, isTimerActive: true } : task
      )
    );
    toast({
      title: 'Timer iniciado',
      description: `Timer iniciado para a tarefa: ${tasks.find(t => t.id === taskId)?.title}`,
    });
  };

  const stopTimer = () => {
    if (intervalId) {
      clearInterval(intervalId);
      setIntervalId(null);
    }

    if (activeTimer && timerElapsed > 0) {
      // Atualizar o tempo total gasto na tarefa quando o timer parar
      const totalTimeSpent = taskTimeSpent[activeTimer] || 0;

      const updatedTasks = tasks.map((task) =>
        task.id === activeTimer
          ? { ...task, timeSpent: totalTimeSpent, isTimerActive: false }
          : task.isTimerActive ? { ...task, isTimerActive: false } : task
      );

      setTasks(updatedTasks);
      // Salvar as tarefas atualizadas no localStorage
      saveTasksToLocalStorage(updatedTasks);
    } else {
      const updatedTasks = tasks.map((task) =>
        task.isTimerActive ? { ...task, isTimerActive: false } : task
      );

      setTasks(updatedTasks);
      // Salvar as tarefas atualizadas no localStorage
      saveTasksToLocalStorage(updatedTasks);
    }

    setActiveTimer(null);
    setTimerElapsed(0);

    toast({
      title: 'Timer parado',
      description: 'Tempo registrado com sucesso!',
    });
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const [tasks, setTasks] = useState<Task[]>([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addPreset, setAddPreset] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [activeView, setActiveView] = useState<'matrix' | 'tasks' | 'completed'>('matrix');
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
    start_date?: string | Date | null;
    tags?: string[];
  }) => {
    // Converter para o tipo Task
    const updatedTask: Task = {
      ...editedTask,
      quadrant: calculateQuadrant(editedTask.urgency, editedTask.importance),
      createdAt: tasks.find(t => t.id === editedTask.id)?.createdAt || new Date(),
      completedAt: editedTask.completed ? (tasks.find(t => t.id === editedTask.id)?.completedAt || new Date()) : null,
      start_date: editedTask.start_date ?
        (typeof editedTask.start_date === 'string' ?
          editedTask.start_date :
          editedTask.start_date.toISOString()) :
        null
    };

    // Atualizar estado local imediatamente
    const updatedTasks = tasks.map(task => task.id === updatedTask.id ? updatedTask : task);
    const before = tasks.find(t => t.id === updatedTask.id);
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

  const [selectedDate, setSelectedDate] = useState<number>(14); // Default to day 14
  const [salesData, setSalesData] = useState<number[]>([4, 6, 8, 10, 5, 7, 9, 12, 14, 16, 13, 15, 18, 20, 17, 19]);
  const [pageScore, setPageScore] = useState<number>(91);
  const [recentOrders, setRecentOrders] = useState([
    { name: 'Charlie Chapman', status: 'send' },
    { name: 'Howard Hudson', status: 'failed' },
    { name: 'Fiona Fisher', status: 'in progress' },
    { name: 'Nick Nelson', status: 'completed' },
    { name: 'Amanda Anderson', status: 'completed' },
  ]);

  const quadrants = [
    {
      title: 'FAZER_AGORA',
      description: 'URGENTE + IMPORTANTE',
      color: 'bg-[#1d1916]/80 backdrop-blur-sm',
      borderColor: 'border-[#ff79c6]',
      textColor: 'text-[#ff79c6]'
    },
    {
      title: 'AGENDAR',
      description: '!URGENTE + IMPORTANTE',
      color: 'bg-[#1d1916]/80 backdrop-blur-sm',
      borderColor: 'border-[#8be9fd]',
      textColor: 'text-[#8be9fd]'
    },
    {
      title: 'DELEGAR',
      description: 'URGENTE + !IMPORTANTE',
      color: 'bg-[#1d1916]/80 backdrop-blur-sm',
      borderColor: 'border-[#f1fa8c]',
      textColor: 'text-[#f1fa8c]'
    },
    {
      title: 'ELIMINAR',
      description: '!URGENTE + !IMPORTANTE',
      color: 'bg-[#1d1916]/80 backdrop-blur-sm',
      borderColor: 'border-[#bd93f9]',
      textColor: 'text-[#bd93f9]'
    }
  ];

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
    draggable: 'Para mover esta tarefa de quadrante, pressione Espaço ou Enter para pegá-la, use as setas para escolher o quadrante, Espaço ou Enter para soltar, ou Esc para cancelar.',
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

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && activeTask) {
      const newQuadrant = quadrantOf(over.id as string);

      if (newQuadrant !== undefined && activeTask.quadrant !== newQuadrant) {
        // Calcular novos valores de urgência/importância baseado no quadrante
        let newUrgency = activeTask.urgency;
        let newImportance = activeTask.importance;

        // Ajustar urgência e importância baseado no novo quadrante
        switch (newQuadrant) {
          case 0: // Fazer - Urgente e Importante
            newUrgency = Math.max(6, activeTask.urgency);
            newImportance = Math.max(6, activeTask.importance);
            break;
          case 1: // Agendar - Importante mas não urgente
            newUrgency = Math.min(5, activeTask.urgency);
            newImportance = Math.max(6, activeTask.importance);
            break;
          case 2: // Delegar - Urgente mas não importante
            newUrgency = Math.max(6, activeTask.urgency);
            newImportance = Math.min(5, activeTask.importance);
            break;
          case 3: // Eliminar - Nem urgente nem importante
            newUrgency = Math.min(5, activeTask.urgency);
            newImportance = Math.min(5, activeTask.importance);
            break;
        }

        const updatedTasks = tasks.map(task =>
          task.id === activeTask.id
            ? { ...task, quadrant: newQuadrant, urgency: newUrgency, importance: newImportance }
            : task
        );

        const before = activeTask;
        updateTasks(updatedTasks);

        // Limpa o arraste antes de esperar o servidor, para o cartão não ficar "em arraste".
        setActiveId(null);
        setActiveTask(null);
        setOverQuadrant(null);

        const moved = { quadrant: newQuadrant, urgency: newUrgency, importance: newImportance };
        const saved = await persist(() => dbUpdateTask(before.id, moved), restoreTask(before), 'Não foi possível mover a tarefa');

        if (saved) {
          recordUndo(
            { what: `Tarefa movida para ${QUADRANT_LABELS[newQuadrant]}`, from: before, to: { ...before, ...moved } },
            `"${before.title}" agora: ${QUADRANT_LEVELS[newQuadrant]}.`,
          );
        }
        return;
      }
    }

    setActiveId(null);
    setActiveTask(null);
    setOverQuadrant(null);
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
      setIsAddModalOpen(true);
    }
  };

  const calculateQuadrant = quadrantFor;

  // Abre "Nova tarefa". Vindo de um quadrante, ele já vem escolhido; pelo botão geral, volta ao padrão.
  const openAddModal = (quadrant?: number) => {
    const base = quadrant === undefined ? { urgency: 5, importance: 5 } : QUADRANT_PRESETS[quadrant];
    setNewTask(prev => ({ ...prev, ...base }));
    setAddPreset(quadrant ?? null);
    setIsAddModalOpen(true);
  };

  const toggleTaskCompletion = async (taskId: string) => {
    const taskToUpdate = tasks.find(t => t.id === taskId);
    if (!taskToUpdate) return;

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

    // Verificar se todas as tarefas foram concluídas
    const uncompletedTasks = updatedTasks.filter(t => !t.completed);
    if (newCompleted && uncompletedTasks.length === 0 && updatedTasks.length > 0) {
      setTimeout(() => {
        setShowCelebration(true);
      }, 500);
    }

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

  // Função para confirmar a exclusão
  const confirmDeleteTask = (taskId: string) => {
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

  // Prevenir que o diálogo feche ao clicar fora dele
  const preventDialogClose = (e: React.MouseEvent) => {
    e.stopPropagation();
  };



  const BarChart = () => {
    const maxValue = Math.max(...salesData);

    return (
      <div className="flex items-end h-24 gap-1">
        {salesData.map((value, index) => (
          <div
            key={index}
            className="bg-white w-3 rounded-t-sm"
            style={{ height: `${(value / maxValue) * 100}%` }}
          />
        ))}
      </div>
    );
  };

  const DaySelector = () => {
    const days = [12, 13, 14, 15, 16, 17, 18];
    const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    return (
      <div className="flex justify-between">
        {days.map((day, index) => (
          <div
            key={index}
            onClick={() => setSelectedDate(day)}
            className={`flex flex-col items-center cursor-pointer ${selectedDate === day ? 'matrix-calendar-selected rounded-md' : ''} p-2`}
          >
            <span className="text-xs">{weekdays[index]}</span>
            <span className="font-medium">{day}</span>
          </div>
        ))}
      </div>
    );
  };

  const OrderStatus = ({ status }: { status: string }) => {
    const getStatusStyles = () => {
      switch (status) {
        case 'send':
          return 'bg-blue-500 text-white';
        case 'failed':
          return 'bg-red-500 text-white';
        case 'in progress':
          return 'bg-yellow-500 text-black';
        case 'completed':
          return 'bg-green-500 text-white';
        default:
          return 'bg-gray-500 text-white';
      }
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs ${getStatusStyles()}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };




  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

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

  // Função para adicionar nova tarefa
  const handleNewTaskAdded = (task: Omit<Task, 'id' | 'quadrant' | 'completed' | 'createdAt' | 'completedAt'>) => {
    const newTaskQuadrant = calculateQuadrant(task.urgency, task.importance);
    const createdTask: Task = {
      ...task,
      id: Date.now().toString(),
      quadrant: newTaskQuadrant,
      completed: false,
      createdAt: new Date(),
      completedAt: null
    };
    setTasks([...tasks, createdTask]);
    toast({
      title: 'Tarefa adicionada',
      description: 'Nova tarefa criada com sucesso!'
    });
  };

  // Função para renderizar tarefas em cada quadrante
  const searchTerms = normalizeText(searchQuery).split(/\s+/).filter(Boolean);
  const searchActive = searchTerms.length > 0;
  const filterActive = searchActive || selectedTags.length > 0 || !!tagFilters.project || !!tagFilters.context || !!tagFilters.lifearea;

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
    const matchesTags = selectedTags.length === 0 ||
      (task.tags && task.tags.some(tag => selectedTags.includes(tag)));
    const matchesProjectFilter = !tagFilters.project ||
      (task.tags && task.tags.includes(tagFilters.project));
    const matchesContextFilter = !tagFilters.context ||
      (task.tags && task.tags.includes(tagFilters.context));
    const matchesLifeareaFilter = !tagFilters.lifearea ||
      (task.tags && task.tags.includes(tagFilters.lifearea));
    return !!(matchesTags && matchesProjectFilter && matchesContextFilter && matchesLifeareaFilter && matchesSearch(task));
  };

  const renderTasks = (quadrantNumber: number) => {
    const filteredTasks = tasks.filter(task =>
      task.quadrant === quadrantNumber - 1 && !task.completed && matchesFilters(task));

    return (
      <div className="space-y-2">
        <SortableContext
          items={filteredTasks.map(t => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {filteredTasks.length === 0 ? (
            <p className="empty-note">{filterActive ? 'Nenhuma tarefa com este filtro.' : 'Nenhuma tarefa aqui.'}</p>
          ) : (
            filteredTasks.map(task => (
              <SortableTaskCard
                key={task.id}
                task={task}
                timeLeft={timeLeft}
                taskTimeSpent={taskTimeSpent}
                onSelectForTimer={handleSelectTaskForTimer}
                isSelectedForTimer={selectedTimerTask?.id === task.id}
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
      localStorage.setItem('tasks', JSON.stringify(tasks));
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
        title: 'Sessão concluída!',
        description: `+${Math.floor(timeSpent / 60)} minutos registrados para "${task.title}"`,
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
      const savedTasks = localStorage.getItem('tasks');
      if (savedTasks) {
        const parsedTasks = JSON.parse(savedTasks);
        // Converter strings de data para objetos Date
        const formattedTasks = parsedTasks.map(task => ({
          ...task,
          createdAt: task.createdAt ? new Date(task.createdAt) : new Date(),
          completedAt: task.completedAt ? new Date(task.completedAt) : null,
          // Manter start_date como string ISO para compatibilidade com o restante do código
          start_date: task.start_date || null
        }));
        setTasks(formattedTasks);
      }
    } catch (error) {
      console.error('Erro ao carregar tarefas do localStorage:', error);
    }
  }, []);

  const matrixCtx: MatrixCtxValue = {
    tasks, openAddModal, overQuadrant, activeId,
    tagFilters, handleTagFilter, matchesFilters, matchesSearch, filterActive, searchQuery, setSearchQuery, toggleTaskCompletion,
    inlineEditingTaskId, inlineEditTitle, inlineEditDescription,
    setInlineEditTitle, setInlineEditDescription,
    startInlineEdit, saveInlineEdit, cancelInlineEdit,
    handleEditTask, confirmDeleteTask, activeTimer, stopTimer: requestTimerStop, formatTime,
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
        {/* Wrapper para aplicar o efeito de blur quando o modal estiver aberto */}
        <div className={isDeleteDialogOpen ? 'blur-sm pointer-events-none transition-all duration-300' : ''}>
          <PageHeader
            title="Matriz"
            actions={
              <>
              <span ref={setTimerHost} className="relative flex items-center" />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => openAddModal()}
                      aria-keyshortcuts="N"
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-lg transition-all duration-300 hover:bg-primary/90 hover:shadow-md shadow-sm flex items-center gap-1.5 justify-center"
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
              <TabsTrigger value="matriz" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px] md:min-h-0">
                <div className="flex items-center gap-1.5">
                  <LayoutGrid className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Matriz</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="concluidas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px] md:min-h-0">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Concluídas</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="todas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md px-2 min-h-[44px] md:min-h-0">
                <div className="flex items-center gap-1.5">
                  <List className="h-4 w-4 hidden sm:block" aria-hidden="true" />
                  <span>Todas</span>
                </div>
              </TabsTrigger>
            </TabsList>
            <TaskSearch />
            {tab === 'matriz' && <QuickTagSelector />}
            </div>

            {(tab === 'matriz' || searchActive) && <FilterStrip />}

            <TabsContent value="matriz" className="space-y-4">
              {/* Layout único: 1 coluna no celular, grid 2x2 a partir de md.
                  Cada quadrante é montado uma só vez (ids do dnd-kit únicos). */}
              {searchActive && !tasks.some(t => !t.completed && matchesFilters(t)) && <SearchEmpty />}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                {QUADRANT_PANELS.map(({ taskQuadrant, ...panel }) => (
                  <QuadrantContainer key={panel.quadrantIndex} {...panel}>
                    {renderTasks(taskQuadrant)}
                  </QuadrantContainer>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="concluidas">
              <div className="space-y-2 max-w-3xl">
                <h2 className="sr-only">Tarefas concluídas</h2>
                {tasks
                  .filter(task => task.completed && matchesSearch(task))
                  .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
                  .map(task => (
                    <ListTaskCard
                      key={task.id}
                      task={task}
                      timeLeft={timeLeft}
                      taskTimeSpent={taskTimeSpent}
                      onSelectForTimer={handleSelectTaskForTimer}
                      isSelectedForTimer={selectedTimerTask?.id === task.id}
                    />
                  ))}
                {tasks.filter(task => task.completed && matchesSearch(task)).length === 0 && (
                  searchActive ? <SearchEmpty /> : <p className="empty-note">Nenhuma tarefa concluída ainda.</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="todas">
              <div className="space-y-2 max-w-3xl">
                <h2 className="sr-only">Todas as tarefas</h2>
                {tasks
                  .filter(matchesSearch)
                  .sort((a, b) => (b.createdAt.getTime() || 0) - (a.createdAt.getTime() || 0))
                  .map(task => (
                    <ListTaskCard
                      key={task.id}
                      task={task}
                      timeLeft={timeLeft}
                      taskTimeSpent={taskTimeSpent}
                      onSelectForTimer={handleSelectTaskForTimer}
                      isSelectedForTimer={selectedTimerTask?.id === task.id}
                    />
                  ))}
                {tasks.filter(matchesSearch).length === 0 && (
                  searchActive ? <SearchEmpty /> : <p className="empty-note">Nenhuma tarefa ainda. Use “Nova tarefa” para começar.</p>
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
            isDarkMode={isDarkMode}
          />
        )}

        {isEditModalOpen && selectedTask && (
          <EditTaskModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSave={handleSaveTask}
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
                “{tasks.find(t => t.id === taskToDelete)?.title || 'Tarefa'}” será excluída. Esta ação não poderá ser desfeita.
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
          easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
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

        {/* Celebration Overlay */}
        <AnimatePresence>
          {showCelebration && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="op-light fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4"
              onClick={() => setShowCelebration(false)}
            >
              <motion.div
                initial={{ scale: 0.8, y: 20, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.8, y: 20, opacity: 0 }}
                transition={{ type: "spring", damping: 15 }}
                className="max-w-md w-full bg-white border border-[#e5e7eb] p-8 text-center relative overflow-hidden group shadow-xl rounded-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-6 relative">
                  <div className="w-20 h-20 bg-[#eef2ff] rounded-full flex items-center justify-center mx-auto mb-4 border border-[#e0e7ff]">
                    <Trophy className="h-10 w-10 text-[#4f46e5]" />
                  </div>
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 2, delay: 1 }}
                    className="absolute -top-1 -right-1"
                  >
                    <PartyPopper className="h-6 w-6 text-[#4f46e5]" />
                  </motion.div>
                </div>

                <h2 className="text-2xl font-semibold text-[#0f172a] mb-2">
                  Tudo feito por hoje!
                </h2>
                <p className="text-[#556478] mb-8 text-sm leading-relaxed max-w-[280px] mx-auto">
                  Todas as tarefas de hoje foram concluídas. Ótimo trabalho mantendo o foco.
                </p>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => {
                      setShowCelebration(false);
                      navigate('/productivity');
                    }}
                    className="w-full bg-[#4f46e5] text-white hover:bg-[#4338ca] rounded-lg py-3 px-6 font-medium text-sm flex items-center justify-center transition-all duration-200 border-0 outline-none"
                  >
                    Analisar produtividade
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    onClick={() => setShowCelebration(false)}
                    className="w-full text-[#556478] hover:text-[#0f172a] hover:bg-slate-50 bg-transparent border-0 rounded-lg py-2 text-sm transition-colors outline-none"
                  >
                    Continuar na matriz
                  </button>
                </div>

                <div className="mt-8 flex justify-center gap-4 border-t border-[#e5e7eb] pt-6">
                  <div className="text-center">
                    <p className="text-xs text-[#556478] mb-1">Status</p>
                    <p className="text-xs text-[#4f46e5] font-semibold">100% concluído</p>
                  </div>
                  <div className="w-px h-8 bg-[#e5e7eb]"></div>
                  <div className="text-center">
                    <p className="text-xs text-[#556478] mb-1">Impacto</p>
                    <p className="text-xs text-[#0f172a] font-semibold">Alto</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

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
