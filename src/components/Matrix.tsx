import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useNavigate } from 'react-router-dom';
import { Clock, CheckCircle, Plus, Trash2, BarChart2, Activity, ChevronLeft, ChevronRight, Volume2, Headphones, X, LayoutGrid, AlertTriangle, Calendar as LucideCalendar, CalendarIcon, GripVertical, Move, Flame, Users, Inbox, PartyPopper, Trophy, ArrowRight } from 'lucide-react';
import AddTaskModal from './AddTaskModal';
import EditTaskModal from './EditTaskModal';
import { TimerWidget } from './TimerWidget';
import { formatDate } from '@/utils/dateUtils';
import TagFilterSelect from './TagFilterSelect';
import { useToast } from '@/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { USE_API } from '@/services/apiClient';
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
  PointerSensor,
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

// Lista de tags disponíveis
const availableTags = [
  { id: '1', name: 'Trabalho', color: '#7c3aed' }, // Roxo violeta moderno
  { id: '2', name: 'Pessoal', color: '#0ea5e9' }, // Azul vibrante
  { id: '3', name: 'Saúde', color: '#10b981' }, // Verde esmeralda
  { id: '4', name: 'Escritório', color: '#8b5cf6' }, // Roxo lavanda
  { id: '5', name: 'Casa', color: '#f59e0b' } // Âmbar
];

// Contexto com o estado e as ações que os cards/quadrantes precisam. Eles ficam em
// nível de módulo (identidade estável) em vez de serem redefinidos a cada render da
// Matrix, o que desmontava e remontava a árvore a cada tick do timer.
interface MatrixCtxValue {
  tasks: Task[];
  newTask: NewTask;
  setNewTask: React.Dispatch<React.SetStateAction<NewTask>>;
  setIsAddModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  overQuadrant: number | null;
  activeId: string | null;
  tagFilters: { project: string | null; context: string | null; lifearea: string | null };
  handleTagFilter: (type: 'project' | 'context' | 'lifearea', value: string | null) => void;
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
  const { tasks, newTask, setNewTask, setIsAddModalOpen, overQuadrant, activeId } = useMatrixCtx();
  const { isOver, setNodeRef } = useDroppable({
    id: `quadrant-${quadrantIndex}`,
  });

  const isDragOver = isOver || overQuadrant === quadrantIndex;

  // Contagem de tarefas no quadrante
  const taskCount = tasks.filter(t => t.quadrant === quadrantIndex && !t.completed).length;

  return (
    <motion.div
      ref={setNodeRef}
      className={`quadrant-card q${quadrantIndex + 1} h-full flex flex-col ${isDragOver ? 'ring-industrial-accent border-industrial-accent' : ''}`}
      animate={isDragOver ? {
        scale: 1.02,
        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)"
      } : {
        scale: 1,
      }}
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
          {taskCount > 0 && (
            <span className="quadrant-badge">{taskCount}</span>
          )}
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
              <p className="text-xs text-industrial-accent font-mono uppercase">Solte para mover</p>
            </motion.div>
          )}
        </AnimatePresence>
        {children}
      </div>

      {/* Footer com botão Adicionar */}
      <div className="quadrant-footer">
        <button
          onClick={() => {
            let urgency = 5;
            let importance = 5;

            if (quadrantIndex === 0) { urgency = 8; importance = 8; }
            else if (quadrantIndex === 1) { urgency = 3; importance = 8; }
            else if (quadrantIndex === 2) { urgency = 8; importance = 3; }
            else { urgency = 3; importance = 3; }

            setNewTask({
              ...newTask,
              urgency,
              importance
            });
            setIsAddModalOpen(true);
          }}
          className="quadrant-add-btn"
        >
          <Plus className="w-3 h-3 quadrant-add-icon" />
          <span>ADICIONAR</span>
        </button>
      </div>
    </motion.div>
  );
};

// Seletor de tags rápidas como chips
const QuickTagSelector = () => {
  const { tagFilters, handleTagFilter } = useMatrixCtx();
  return (
    <div className="flex flex-col sm:flex-row justify-center items-center gap-3 mt-1 tag-selector w-full">
      <div className="flex items-center justify-center">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap bg-gray-100/50 dark:bg-gray-800/50 px-3 py-1.5 rounded-full">Projeto:</span>
      </div>
      <div className="flex flex-wrap justify-center gap-2 flex-1">
        {availableTags.map(tag => (
          <button
            key={tag.id}
            onClick={() => handleTagFilter('project', tagFilters.project === tag.id ? null : tag.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 transition-all duration-200
              ${tagFilters.project === tag.id
                ? 'ring-2 ring-offset-2 dark:ring-offset-gray-900 shadow-lg scale-105'
                : 'opacity-90 hover:opacity-100 hover:shadow-md hover:scale-103'}`}
            style={{
              background: tagFilters.project === tag.id
                ? `linear-gradient(135deg, ${tag.color}30, ${tag.color}60)`
                : `linear-gradient(135deg, ${tag.color}15, ${tag.color}30)`,
              color: tagFilters.project === tag.id ? `${tag.color}` : `${tag.color}`,
              boxShadow: tagFilters.project === tag.id
                ? `0 4px 12px ${tag.color}30`
                : `0 2px 6px ${tag.color}20`,
              borderWidth: '0',
              backdropFilter: 'blur(8px)'
            }}
          >
            <span
              className="w-3 h-3 rounded-full flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${tag.color}, ${tag.color}cc)`,
                boxShadow: `0 2px 4px ${tag.color}40`
              }}
            />
            <span style={{ fontWeight: 500 }}>{tag.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// Componente de tarefa arrastável com useDraggable
const DraggableTaskCard = React.memo(({ task, isTimerActive, timeLeft, taskTimeSpent, onSelectForTimer, isSelectedForTimer }: {
  task: Task;
  isTimerActive: boolean;
  timeLeft?: number;
  taskTimeSpent: { [key: string]: number };
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
}) => {
  const { toggleTaskCompletion, inlineEditingTaskId, inlineEditTitle, inlineEditDescription, setInlineEditTitle, setInlineEditDescription, startInlineEdit, saveInlineEdit, cancelInlineEdit, handleEditTask, confirmDeleteTask, activeTimer, stopTimer, formatTime } = useMatrixCtx();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: task.id,
  });

  const style = transform ? {
    transform: CSS.Translate.toString(transform),
    zIndex: isDragging ? 1000 : undefined,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`matrix-card matrix-card-draggable mb-2 ${task.completed ? 'opacity-60' : ''} ${isDragging ? 'matrix-card-dragging' : ''}`}
      id={`task-${task.id}`}
    >
      <div className="p-3 matrix-task-card hover:border-industrial-accent/50 transition-all duration-300 group rounded-none">
        {/* Cabeçalho da tarefa */}
        <div className="flex items-start justify-between">
          {/* Handle de arrastar - sempre visível */}
          <div
            className="matrix-grip-handle flex-shrink-0 mr-1.5 mt-0.5 opacity-50 group-hover:opacity-100 transition-all p-1 rounded hover:bg-[var(--industrial-accent)]/10"
            aria-label="Arrastar tarefa"
          >
            <Move className="h-4 w-4" />
          </div>

          <div className="flex items-start flex-1 min-w-0">
            {/* Botão de completar */}
            <div className="flex-shrink-0 mt-0.5">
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
            </div>

            {/* Conteúdo principal */}
            <div className="flex-1 min-w-0">
              {inlineEditingTaskId === task.id ? (
                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={inlineEditTitle}
                    onChange={(e) => setInlineEditTitle(e.target.value)}
                    className="w-full px-2 py-1 text-sm font-bold bg-base-100 border border-primary/50 rounded focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveInlineEdit(task.id);
                      if (e.key === 'Escape') cancelInlineEdit();
                    }}
                  />
                  <textarea
                    value={inlineEditDescription}
                    onChange={(e) => setInlineEditDescription(e.target.value)}
                    className="w-full px-2 py-1 text-xs bg-base-100 border border-base-content/20 rounded resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                    rows={2}
                    placeholder="Descrição (opcional)"
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') cancelInlineEdit();
                    }}
                  />
                  <div className="flex gap-1">
                    <button
                      onClick={() => saveInlineEdit(task.id)}
                      className="btn btn-xs btn-primary"
                    >
                      Salvar
                    </button>
                    <button
                      onClick={cancelInlineEdit}
                      className="btn btn-xs btn-ghost"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h4
                    className={`font-bold text-md tracking-tight truncate cursor-pointer hover:underline ${task.completed
                      ? 'line-through text-gray-400'
                      : ''
                      }`}
                    style={{
                      color: task.completed ? undefined :
                        task.urgency > 7 ? 'var(--color-high-priority)' :
                          task.urgency > 4 ? 'var(--color-medium-priority)' :
                            'var(--color-low-priority)'
                    }}
                    onDoubleClick={() => startInlineEdit(task)}
                    title="Duplo clique para edição rápida"
                  >
                    {task.title}
                  </h4>

                  {task.description && (
                    <p
                      className="text-xs mt-1 text-base-content/70 line-clamp-2 leading-snug cursor-pointer"
                      onDoubleClick={() => startInlineEdit(task)}
                    >
                      {task.description}
                    </p>
                  )}
                </>
              )}

              {task.start_date && (
                <div className="flex items-center mt-1.5 text-xs text-base-content/60">
                  <CalendarIcon className="w-3 h-3 mr-1" />
                  <span>
                    {new Date(task.start_date).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ações e timer */}
        <div className="card-actions flex items-center justify-between mt-2 pt-2 border-t border-base-content border-opacity-10">
          {/* Botões de ação */}
          <div className="flex items-center space-x-1">
            <button
              onClick={() => handleEditTask(task)}
              className="btn btn-ghost btn-xs hover:bg-opacity-30"
              aria-label="Editar tarefa"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
            </button>
            <button
              onClick={() => confirmDeleteTask(task.id)}
              className="btn btn-ghost btn-xs hover:bg-opacity-30"
              aria-label="Excluir tarefa"
            >
              <Trash2 className="h-3.5 w-3.5 text-error" />
            </button>
          </div>

          {/* Timer */}
          <div className="flex items-center">
            {(task.timeSpent || (activeTimer === task.id && taskTimeSpent[task.id])) && (
              <span className="text-xs mr-2 flex items-center">
                <Clock className="h-3 w-3 mr-1" />
                {Math.floor((activeTimer === task.id ? taskTimeSpent[task.id] : task.timeSpent) / 60)}m
              </span>
            )}

            {activeTimer === task.id ? (
              <div className="flex items-center">
                <span className="text-xs mr-1 font-mono">{formatTime(timeLeft)}</span>
                <button
                  onClick={stopTimer}
                  className="btn btn-xs btn-error btn-circle"
                  aria-label="Parar timer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => onSelectForTimer(task)}
                disabled={task.completed}
                className={`btn btn-ghost btn-xs rounded-full ${isSelectedForTimer ? 'bg-primary/20 ring-1 ring-primary' : ''} ${task.completed ? 'opacity-50' : 'hover:bg-opacity-30'}`}
                aria-label="Selecionar para timer"
                data-testid={`button-select-timer-${task.id}`}
              >
                <Clock className={`h-3.5 w-3.5 ${isSelectedForTimer ? 'text-primary' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

DraggableTaskCard.displayName = 'DraggableTaskCard';

const SortableTaskCard = ({
  task,
  isTimerActive,
  timeLeft,
  taskTimeSpent,
  onSelectForTimer,
  isSelectedForTimer
}: {
  task: Task;
  isTimerActive: boolean;
  timeLeft: number;
  taskTimeSpent: { [key: string]: number };
  onSelectForTimer: (task: Task) => void;
  isSelectedForTimer: boolean;
}) => {
  const { toggleTaskCompletion, inlineEditingTaskId, inlineEditTitle, inlineEditDescription, setInlineEditTitle, setInlineEditDescription, startInlineEdit, saveInlineEdit, cancelInlineEdit, handleEditTask, confirmDeleteTask, activeTimer, stopTimer, formatTime } = useMatrixCtx();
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
      className={`matrix-card matrix-card-draggable mb-2 ${task.completed ? 'opacity-60' : ''} ${isDragging ? 'matrix-card-dragging' : ''}`}
      id={`task-${task.id}`}
      {...attributes}
      {...listeners}
    >
      <div className="p-3 matrix-task-card hover:border-industrial-accent/50 transition-all duration-300 group rounded-none">
        {/* Cabeçalho da tarefa */}
        <div className="flex items-start justify-between">
          {/* Handle de arrastar - sempre visível */}
          <div
            className="matrix-grip-handle flex-shrink-0 mr-1.5 mt-0.5 opacity-50 group-hover:opacity-100 transition-all p-1 rounded hover:bg-[var(--industrial-accent)]/10"
            aria-label="Arrastar tarefa"
          >
            <Move className="h-4 w-4" />
          </div>

          <div className="flex items-start flex-1 min-w-0">
            {/* Botão de completar */}
            <div className="flex-shrink-0 mr-2 mt-0.5">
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
            </div>

            <div className="flex-1 min-w-0 flex flex-col gap-1">
              {/* 1. Tags Row */}
              {task.tags && task.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-0.5">
                  {task.tags.map(tagId => {
                    const tag = availableTags.find(t => t.id === tagId);
                    if (!tag) return null;
                    return (
                      <span
                        key={tag.id}
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border"
                        style={{
                          backgroundColor: `${tag.color}10`,
                          color: tag.color,
                          borderColor: `${tag.color}20`
                        }}
                      >
                        {tag.name}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Inline Editing Form */}
              {inlineEditingTaskId === task.id ? (
                <div className="flex flex-col gap-2 w-full animate-in fade-in zoom-in-95 duration-200">
                  <input
                    type="text"
                    value={inlineEditTitle}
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
                      className="px-2 py-1 text-xs text-gray-400 hover:text-white"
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
                  {/* 2. Title Row */}
                  <div
                    onDoubleClick={() => startInlineEdit(task)}
                  >
                    <h4
                      className={`text-sm font-medium text-gray-200 break-words cursor-pointer ${task.completed ? 'line-through text-gray-500' : ''}`}
                      title={task.title}
                    >
                      {task.title}
                    </h4>
                  </div>

                  {/* 3. Description Row */}
                  {task.description && (
                    <p
                      className="text-xs text-gray-500 line-clamp-2 cursor-pointer"
                      onDoubleClick={() => startInlineEdit(task)}
                    >
                      {task.description}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={() => handleEditTask(task)}
              className="text-gray-500 hover:text-white transition-colors p-1"
              title="Editar"
            >
              <Activity className="w-3 h-3" />
            </button>
            <button
              onClick={() => confirmDeleteTask(task.id)}
              className="text-gray-500 hover:text-red-400 transition-colors p-1"
              title="Excluir"
            >
              <Trash2 className="w-3 h-3" />
            </button>

            {/* Timer Button */}
            {activeTimer === task.id ? (
              <button
                onClick={stopTimer}
                className="ml-1 w-6 h-6 rounded-none bg-red-500/20 text-red-500 flex items-center justify-center border border-red-500 hover:bg-red-500 hover:text-white transition-all"
                title="Parar Timer"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <button
                onClick={() => onSelectForTimer(task)}
                disabled={task.completed}
                className={`ml-1 w-6 h-6 rounded-none flex items-center justify-center border transition-all
                     ${isSelectedForTimer
                    ? 'matrix-tag-active'
                    : 'matrix-tag-inactive'
                  } ${task.completed ? 'opacity-30 cursor-not-allowed' : ''}`}
                title="Iniciar Timer"
              >
                <Clock className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Footer: Date and Timer Status */}
        <div className="flex items-center justify-between mt-2 pt-2 matrix-divider">
          <div className="flex items-center gap-2 matrix-text-xs matrix-text-gray">
            {task.start_date && (
              <div className="flex items-center gap-1">
                <CalendarIcon className="w-3 h-3" />
                <span>{new Date(task.start_date).toLocaleDateString('pt-BR')}</span>
              </div>
            )}
          </div>

          {(task.timeSpent || (activeTimer === task.id && taskTimeSpent[task.id])) ? (
            <div className="flex items-center gap-1 matrix-timer-text">
              <Clock className="w-3 h-3" />
              <span>
                {Math.floor((activeTimer === task.id ? taskTimeSpent[task.id] : (task.timeSpent || 0)) / 60)}m
              </span>
              {activeTimer === task.id && (
                <span className="animate-pulse ml-1">
                  {formatTime(timeLeft)}
                </span>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export const Matrix = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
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
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 4, // Reduzido para facilitar o início do drag
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150, // Menos delay para resposta mais rápida no touch
        tolerance: 8, // Mais tolerância para não cancelar acidentalmente
      },
    }),
    useSensor(KeyboardSensor)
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

  const [tasks, setTasks] = useState<Task[]>([
    {
      id: '1',
      title: 'Reunião de Equipe',
      description: 'Alinhamento do projeto',
      urgency: 8,
      importance: 9,
      quadrant: 0,
      completed: false,
      createdAt: new Date(Date.now() - 86400000), // 1 dia atrás
      completedAt: null,
      tags: ['1', '4'] // Work, Office
    },
    {
      id: '2',
      title: 'Planejamento Estratégico',
      description: 'Definir metas para o próximo trimestre',
      urgency: 6,
      importance: 9,
      quadrant: 1,
      completed: false,
      createdAt: new Date(Date.now() - 172800000), // 2 dias atrás
      completedAt: null,
      tags: ['1'] // Work
    },
    {
      id: '3',
      title: 'Responder E-mails',
      description: 'Caixa de entrada',
      urgency: 7,
      importance: 4,
      quadrant: 2,
      completed: false,
      createdAt: new Date(Date.now() - 43200000), // 12 horas atrás
      completedAt: null,
      tags: ['1', '4'] // Work, Office
    },
    {
      id: '4',
      title: 'Assistir Netflix',
      description: 'Série favorita',
      urgency: 2,
      importance: 2,
      quadrant: 3,
      completed: false,
      createdAt: new Date(Date.now() - 21600000), // 6 horas atrás
      completedAt: null,
      tags: ['2'] // Personal
    }
  ]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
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
    updateTasks(updatedTasks);

    // Sincronizar com banco de dados
    const userId = user?.uid || (user as any)?.id || 'anonymous-user';
    try {
      const { error } = await dbUpdateTask(editedTask.id, {
        title: updatedTask.title,
        description: updatedTask.description,
        urgency: updatedTask.urgency,
        importance: updatedTask.importance,
        quadrant: updatedTask.quadrant,
        completed: updatedTask.completed,
        completed_at: updatedTask.completedAt?.toISOString(),
        tags: updatedTask.tags,
        start_date: updatedTask.start_date
      }, userId);

      if (error) {
        console.error('Erro ao atualizar tarefa no banco:', error);
        toast({
          title: 'Tarefa atualizada',
          description: 'Alterações salvas localmente. Sincronização pendente.',
        });
      } else {
        console.log('Tarefa atualizada no banco de dados');
        toast({
          title: 'Tarefa atualizada',
          description: 'As alterações foram salvas e sincronizadas!',
        });
      }
    } catch (err) {
      console.error('Erro ao sincronizar tarefa:', err);
      toast({
        title: 'Tarefa atualizada',
        description: 'Alterações salvas localmente.',
      });
    }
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
      color: 'bg-[#18181b]/80 backdrop-blur-sm',
      borderColor: 'border-[#ff79c6]',
      textColor: 'text-[#ff79c6]'
    },
    {
      title: 'AGENDAR',
      description: '!URGENTE + IMPORTANTE',
      color: 'bg-[#18181b]/80 backdrop-blur-sm',
      borderColor: 'border-[#8be9fd]',
      textColor: 'text-[#8be9fd]'
    },
    {
      title: 'DELEGAR',
      description: 'URGENTE + !IMPORTANTE',
      color: 'bg-[#18181b]/80 backdrop-blur-sm',
      borderColor: 'border-[#f1fa8c]',
      textColor: 'text-[#f1fa8c]'
    },
    {
      title: 'ELIMINAR',
      description: '!URGENTE + !IMPORTANTE',
      color: 'bg-[#18181b]/80 backdrop-blur-sm',
      borderColor: 'border-[#bd93f9]',
      textColor: 'text-[#bd93f9]'
    }
  ];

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

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    if (over) {
      const quadrantId = over.id as string;
      const quadrantNumber = parseInt(quadrantId.replace('quadrant-', ''));
      if (!isNaN(quadrantNumber)) {
        setOverQuadrant(quadrantNumber);
      }
    } else {
      setOverQuadrant(null);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && activeTask) {
      const quadrantId = over.id as string;
      const newQuadrant = parseInt(quadrantId.replace('quadrant-', ''));

      if (!isNaN(newQuadrant) && activeTask.quadrant !== newQuadrant) {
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

        updateTasks(updatedTasks);

        const quadrantNames = [
          'Fazer (Urgente e Importante)',
          'Agendar (Importante)',
          'Delegar (Urgente)',
          'Eliminar'
        ];

        // Sincronizar com banco de dados
        const userId = user?.uid || (user as any)?.id || 'anonymous-user';
        try {
          const { error } = await dbUpdateTask(activeTask.id, {
            quadrant: newQuadrant,
            urgency: newUrgency,
            importance: newImportance
          }, userId);

          if (error) {
            console.error('Erro ao sincronizar movimento:', error);
          } else {
            console.log('Movimento sincronizado com o banco');
          }
        } catch (err) {
          console.error('Erro ao sincronizar:', err);
        }

        toast({
          title: 'Tarefa movida',
          description: `"${activeTask.title}" movida para ${quadrantNames[newQuadrant]}`,
        });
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

    // Salvar no banco de dados em background
    const userId = user?.uid || (user as any)?.id || 'anonymous-user';
    try {
      const { error } = await dbCreateTask({
        // Mesmo id da tela: sem ele o servidor inventa outro e as próximas atualizações,
        // conclusões e exclusões desta tarefa não a encontram.
        id: createdTask.id,
        title: createdTask.title,
        description: createdTask.description,
        urgency: createdTask.urgency,
        importance: createdTask.importance,
        quadrant: createdTask.quadrant,
        completed: createdTask.completed,
        tags: createdTask.tags,
        start_date: createdTask.start_date
      }, userId);

      if (error) {
        console.error('Erro ao salvar tarefa no banco:', error);
        toast({
          title: 'Aviso',
          description: 'Tarefa criada localmente. Sincronização pendente.',
          variant: 'destructive'
        });
      } else {
        console.log('Tarefa salva no banco de dados com sucesso');
        toast({
          title: 'Tarefa adicionada',
          description: 'Nova tarefa criada e sincronizada!'
        });
      }
    } catch (err) {
      console.error('Erro ao criar tarefa:', err);
      toast({
        title: 'Tarefa adicionada',
        description: 'Nova tarefa criada localmente!'
      });
    }
  };

  const calculateQuadrant = (urgency: number, importance: number): number => {
    if (urgency > 5 && importance > 5) return 0;
    if (urgency <= 5 && importance > 5) return 1;
    if (urgency > 5 && importance <= 5) return 2;
    return 3;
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

    // Sincronizar com banco de dados
    const userId = user?.uid || (user as any)?.id || 'anonymous-user';
    try {
      const { error } = await dbToggleTask(taskId, newCompleted, userId);
      if (error) {
        console.error('Erro ao atualizar status no banco:', error);
      } else {
        console.log('Status da tarefa sincronizado com o banco');
      }
    } catch (err) {
      console.error('Erro ao sincronizar status:', err);
    }
  };

  const deleteTask = async (taskId: string) => {
    // Atualizar estado local imediatamente
    const updatedTasks = tasks.filter(task => task.id !== taskId);
    setTasks(updatedTasks);
    saveTasksToLocalStorage(updatedTasks);

    // Sincronizar com banco de dados
    const userId = user?.uid || (user as any)?.id || 'anonymous-user';
    try {
      const { error } = await dbDeleteTask(taskId, userId);
      if (error) {
        console.error('Erro ao excluir do banco:', error);
        toast({
          title: 'Tarefa excluída',
          description: 'Removida localmente. Sincronização pendente.'
        });
      } else {
        console.log('Tarefa excluída do banco de dados');
        toast({
          title: 'Tarefa excluída',
          description: 'A tarefa foi removida permanentemente.'
        });
      }
    } catch (err) {
      console.error('Erro ao excluir tarefa:', err);
      toast({
        title: 'Tarefa excluída',
        description: 'Removida localmente.'
      });
    }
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
    if (!inlineEditTitle.trim()) return;

    setTasks(prev => prev.map(task =>
      task.id === taskId
        ? { ...task, title: inlineEditTitle, description: inlineEditDescription }
        : task
    ));
    setInlineEditingTaskId(null);
    setInlineEditTitle('');
    setInlineEditDescription('');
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
  const renderTasks = (quadrantNumber: number) => {
    const filteredTasks = tasks.filter(task => {
      // Filtrar por quadrante e se não está concluída
      const matchesQuadrant = task.quadrant === quadrantNumber - 1;
      const matchesCompletion = !task.completed;

      // Filtrar por tags se houver tags selecionadas
      const matchesTags = selectedTags.length === 0 ||
        (task.tags && task.tags.some(tag => selectedTags.includes(tag)));

      // Filtrar por tipo de tag (projeto, contexto, área de vida)
      const matchesProjectFilter = !tagFilters.project ||
        (task.tags && task.tags.includes(tagFilters.project));
      const matchesContextFilter = !tagFilters.context ||
        (task.tags && task.tags.includes(tagFilters.context));
      const matchesLifeareaFilter = !tagFilters.lifearea ||
        (task.tags && task.tags.includes(tagFilters.lifearea));

      return matchesQuadrant && matchesCompletion && matchesTags &&
        matchesProjectFilter && matchesContextFilter && matchesLifeareaFilter;
    });

    return (
      <div className="space-y-2">
        <SortableContext
          items={filteredTasks.map(t => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {filteredTasks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center matrix-empty-state p-8 m-2">
              <p className="text-xs font-mono uppercase">Sem operações</p>
            </div>
          ) : (
            filteredTasks.map(task => (
              <SortableTaskCard
                key={task.id}
                task={task}
                isTimerActive={activeTimer === task.id}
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

  // Função auxiliar para salvar tarefas no localStorage
  const saveTasksToLocalStorage = (tasks) => {
    try {
      localStorage.setItem('tasks', JSON.stringify(tasks));
      console.log(`${tasks.length} tarefas salvas no localStorage`);
    } catch (error) {
      console.error('Erro ao salvar tarefas no localStorage:', error);
    }
  };

  // Função para atualizar o estado de tarefas e salvá-las no localStorage
  const updateTasks = (newTasks) => {
    setTasks(newTasks);
    saveTasksToLocalStorage(newTasks);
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

      // Sincronizar com banco de dados
      const userId = user?.uid || (user as any)?.id || 'anonymous-user';
      try {
        await dbUpdateTask(taskId, { time_spent: newTimeSpent }, userId);
      } catch (err) {
        console.error('Erro ao sincronizar tempo:', err);
      }

      toast({
        title: 'Sessão concluída!',
        description: `+${Math.floor(timeSpent / 60)} minutos registrados para "${task.title}"`,
      });
    }
  }, [tasks, user, toast]);

  const handleTimerWidgetStop = useCallback(() => {
    setActiveTimer(null);
    setTasks((prevTasks) =>
      prevTasks.map((t) =>
        t.isTimerActive ? { ...t, isTimerActive: false } : t
      )
    );
  }, []);

  const handleSelectTaskForTimer = useCallback((task: Task) => {
    setSelectedTimerTask(task);
  }, []);

  // Modo API: o servidor é a fonte da verdade e o localStorage fica só como cache offline.
  // Tarefas que existem apenas no localStorage não são enviadas automaticamente (evita
  // subir tarefas de demonstração); a importação é uma decisão da fase 5.
  const apiUserId = user?.uid ?? (user as unknown as { id?: string } | null)?.id;
  useEffect(() => {
    if (!USE_API || !apiUserId) return;
    let cancelled = false;
    setIsLoadingTasks(true);
    (async () => {
      try {
        const { data, error } = await dbGetTasks(apiUserId);
        if (cancelled) return;
        if (error || !data) {
          console.warn('Não foi possível carregar as tarefas do servidor; mantendo o cache local.', error);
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
  }, [apiUserId]);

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
        console.log(`${formattedTasks.length} tarefas carregadas do localStorage`);
      }
    } catch (error) {
      console.error('Erro ao carregar tarefas do localStorage:', error);
    }
  }, []);

  const matrixCtx: MatrixCtxValue = {
    tasks, newTask, setNewTask, setIsAddModalOpen, overQuadrant, activeId,
    tagFilters, handleTagFilter, toggleTaskCompletion,
    inlineEditingTaskId, inlineEditTitle, inlineEditDescription,
    setInlineEditTitle, setInlineEditDescription,
    startInlineEdit, saveInlineEdit, cancelInlineEdit,
    handleEditTask, confirmDeleteTask, activeTimer, stopTimer, formatTime,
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
    >
      <div className="w-full mx-auto relative">
        {/* Wrapper para aplicar o efeito de blur quando o modal estiver aberto */}
        <div className={isDeleteDialogOpen ? 'blur-sm pointer-events-none transition-all duration-300' : ''}>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-2 text-center md:text-left">
                Matriz de Eisenhower
              </h2>
              <p className="text-muted-foreground text-sm md:text-base text-center md:text-left max-w-xl mb-2">
                Organize suas tarefas baseado em importância e urgência para maximizar sua produtividade
              </p>

              {/* Quick Tag Selector */}
              <div className="text-gray-700 dark:text-gray-300 backdrop-blur-md bg-white/50 dark:bg-gray-800/30 hover:bg-white/60 dark:hover:bg-gray-800/40 border border-gray-200/50 dark:border-gray-700/50 rounded-xl p-4 shadow-lg transition-all duration-200 w-full max-w-3xl mx-auto mb-4">
                <QuickTagSelector />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row w-full md:w-auto gap-2 md:gap-3 justify-center sm:justify-end">
              <div className="flex justify-center gap-2 w-full sm:w-auto">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="p-2.5 bg-primary text-white rounded-lg transition-all duration-300 hover:bg-primary/90 hover:shadow-md shadow-sm flex items-center gap-1.5 w-full sm:w-auto justify-center"
                        title="Adicionar nova tarefa"
                      >
                        <Plus className="h-4 w-4" />
                        <span className="text-sm font-medium">Nova Tarefa</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      <p>Nova Tarefa</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          </div>

          <Tabs defaultValue="matriz" className="w-full">
            <TabsList className="grid grid-cols-3 w-full max-w-md mx-auto mb-8 border rounded-lg p-1 bg-muted/20 backdrop-blur-sm shadow-sm">
              <TabsTrigger value="matriz" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md">
                <div className="flex items-center gap-1.5">
                  <LayoutGrid className="h-4 w-4" />
                  <span className="hidden sm:inline">Matriz</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="concluidas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">Concluídas</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="todas" className="data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md">
                <div className="flex items-center gap-1.5">
                  <BarChart2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Todas</span>
                </div>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="matriz" className="space-y-4">
              {/* Layout único: 1 coluna no celular, grid 2x2 a partir de md.
                  Cada quadrante é montado uma só vez (ids do dnd-kit únicos). */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
                {QUADRANT_PANELS.map(({ taskQuadrant, ...panel }) => (
                  <QuadrantContainer key={panel.quadrantIndex} {...panel}>
                    {renderTasks(taskQuadrant)}
                  </QuadrantContainer>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="concluidas">
              <div className="space-y-4">
                <h2 className="text-2xl font-bold drop-shadow-sm" style={{ color: 'var(--color-accent)' }}>Tarefas Concluídas</h2>
                <div className="flex-1 p-3 min-h-[300px] overflow-y-auto custom-scrollbar bg-industrial-bg/50">
                  <SortableContext
                    items={tasks.filter(task => task.completed).map(t => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2 min-h-[100px]">
                      {tasks
                        .filter(task => task.completed)
                        .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
                        .map(task => (
                          <DraggableTaskCard
                            key={task.id}
                            task={task}
                            isTimerActive={activeTimer === task.id}
                            timeLeft={timeLeft}
                            taskTimeSpent={taskTimeSpent}
                            onSelectForTimer={handleSelectTaskForTimer}
                            isSelectedForTimer={selectedTimerTask?.id === task.id}
                          />
                        ))}
                      {tasks.filter(task => task.completed).length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center matrix-empty-state p-8 m-2">
                          <p className="text-sm font-mono uppercase">Sem operações</p>
                        </div>
                      )}
                    </div>
                  </SortableContext>
                </div>

                <div className="p-3 border-t matrix-divider bg-industrial-surface">
                  <button
                    onClick={() => {
                      // Define default values based on quadrant
                      let urgency = 5;
                      let importance = 5;

                      // This logic might need adjustment if this button is not quadrant-specific
                      // For now, setting default values for a general "Add Task"
                      // If it's meant to be for a specific quadrant, `quadrantIndex` would be needed.
                      // Assuming default values for a general add task for now.

                      setNewTask({
                        ...newTask,
                        urgency,
                        importance
                      });
                      setIsAddModalOpen(true);
                    }}
                    className={`w-full py-2 btn-industrial btn-industrial-outline text-xs flex items-center justify-center gap-2`}
                  >
                    <Plus className="w-4 h-4" />
                    <span className="font-mono uppercase">ADICIONAR TAREFA</span>
                  </button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="todas">
              <div className="space-y-4">
                <h2 className="text-2xl font-bold drop-shadow-sm" style={{ color: 'var(--color-accent)' }}>Todas as Tarefas</h2>
                <div className="grid gap-3">
                  {tasks
                    .sort((a, b) => (b.createdAt.getTime() || 0) - (a.createdAt.getTime() || 0))
                    .map(task => (
                      <DraggableTaskCard
                        key={task.id}
                        task={task}
                        isTimerActive={activeTimer === task.id}
                        timeLeft={timeLeft}
                        taskTimeSpent={taskTimeSpent}
                        onSelectForTimer={handleSelectTaskForTimer}
                        isSelectedForTimer={selectedTimerTask?.id === task.id}
                      />
                    ))}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {isAddModalOpen && (
          <AddTaskModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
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
        {isDeleteDialogOpen && taskToDelete && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center"
            onClick={(e) => {
              // Fechar o modal quando clicar no backdrop (fora do modal)
              if (e.target === e.currentTarget) {
                handleCancelDelete();
              }
            }}
          >
            <div
              className="bg-background border border-gray-700 rounded-lg shadow-lg p-6 max-w-md mx-auto relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCancelDelete();
                }}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-100 rounded-full p-1 hover:bg-gray-800/50 transition-colors"
                title="Fechar"
                aria-label="Fechar diálogo"
              >
                <X size={18} />
              </button>

              <div className="mb-4">
                <h2 className="flex items-center gap-2 text-red-400 text-lg font-semibold">
                  <AlertTriangle size={18} />
                  Confirmar exclusão
                </h2>

                {/* Informações da tarefa que será excluída */}
                <div className="mt-4 mb-3 p-3 border border-gray-700/60 rounded-md bg-gray-800/20">
                  <p className="font-medium mb-1 text-base">
                    {tasks.find(t => t.id === taskToDelete)?.title || "Tarefa"}
                  </p>
                  {tasks.find(t => t.id === taskToDelete)?.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {tasks.find(t => t.id === taskToDelete)?.description}
                    </p>
                  )}
                </div>

                <p className="text-sm text-muted-foreground mt-2">
                  Tem certeza que deseja excluir esta tarefa? Esta ação não poderá ser desfeita.
                </p>
              </div>

              <div className="flex sm:justify-end gap-2 mt-6">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancelDelete();
                  }}
                  className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-white border-0 focus:ring-1 focus:ring-gray-400 text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleConfirmDelete();
                  }}
                  className="px-4 py-2 rounded-md bg-red-500 hover:bg-red-600 text-white border-0 text-sm font-medium"
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Overlay de arrasto - mostra a tarefa sendo arrastada */}
        <DragOverlay dropAnimation={{
          duration: 250,
          easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
        }}>
          {activeTask ? (
            <div className="matrix-drag-overlay p-3 max-w-xs">
              <div className="flex items-center gap-2">
                <Move className="h-4 w-4 text-[var(--industrial-accent)]" />
                <h4 className="font-bold text-sm truncate text-white">{activeTask.title}</h4>
              </div>
              {activeTask.description && (
                <p className="text-xs mt-1 text-[var(--industrial-text-muted)] truncate">{activeTask.description}</p>
              )}
              {activeTask.tags && activeTask.tags.length > 0 && (
                <div className="flex gap-1 mt-2">
                  {activeTask.tags.slice(0, 3).map(tagId => {
                    const tag = availableTags.find(t => t.id === tagId);
                    return tag ? (
                      <span key={tagId} className="text-[10px] px-1.5 py-0.5 rounded-sm" style={{ backgroundColor: `${tag.color}30`, color: tag.color }}>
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
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
              onClick={() => setShowCelebration(false)}
            >
              <motion.div
                initial={{ scale: 0.8, y: 20, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.8, y: 20, opacity: 0 }}
                transition={{ type: "spring", damping: 15 }}
                className="max-w-md w-full bg-[#18181b] border border-[#ccff00]/30 p-8 text-center relative overflow-hidden group shadow-[0_0_50px_rgba(204,255,0,0.1)] rounded-none"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Background effects */}
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#ccff00]/5 rounded-full blur-3xl group-hover:bg-[#ccff00]/10 transition-colors duration-700"></div>
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#ccff00]/5 rounded-full blur-3xl group-hover:bg-[#ccff00]/10 transition-colors duration-700"></div>

                <div className="mb-6 relative">
                  <div className="w-20 h-20 bg-[#ccff00]/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-[#ccff00]/20">
                    <Trophy className="h-10 w-10 text-[#ccff00]" />
                  </div>
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 2, delay: 1 }}
                    className="absolute -top-1 -right-1"
                  >
                    <PartyPopper className="h-6 w-6 text-[#ccff00]" />
                  </motion.div>
                </div>

                <h2 className="text-3xl font-display font-black text-white mb-2 uppercase tracking-tighter italic">
                  Missão Concluída!
                </h2>
                <p className="text-[#a1a1aa] mb-8 text-sm leading-relaxed max-w-[280px] mx-auto">
                  Todas as tarefas do seu radar foram neutralizadas. Sua eficiência operacional atingiu o nível máximo hoje.
                </p>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => {
                      setShowCelebration(false);
                      navigate('/productivity');
                    }}
                    className="w-full bg-[#ccff00] text-black hover:bg-[#d9ff33] rounded-none py-4 px-6 font-mono font-black uppercase tracking-widest text-xs flex items-center justify-center transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] border-0 outline-none"
                  >
                    Analisar Produtividade
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    onClick={() => setShowCelebration(false)}
                    className="w-full text-[#71717a] hover:text-white hover:bg-white/5 bg-transparent border-0 rounded-none py-2 font-mono uppercase tracking-widest text-[10px] transition-colors outline-none"
                  >
                    Continuar na Matriz
                  </button>
                </div>

                <div className="mt-8 flex justify-center gap-4 border-t border-white/5 pt-6">
                  <div className="text-center">
                    <p className="text-[10px] font-mono text-[#52525b] uppercase mb-1">Status</p>
                    <p className="text-xs font-mono text-[#ccff00] font-bold">100% CLEAR</p>
                  </div>
                  <div className="w-px h-8 bg-white/5"></div>
                  <div className="text-center">
                    <p className="text-[10px] font-mono text-[#52525b] uppercase mb-1">Impacto</p>
                    <p className="text-xs font-mono text-white font-bold">HIGH LEVEL</p>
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
          tasks={tasks}
        />
      </div>
    </DndContext>
    </MatrixCtx.Provider>
  );
};
