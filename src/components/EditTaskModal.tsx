import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2, X, Save, AlertTriangle, Calendar as CalendarIcon,
  Zap, Star, Target, Clock, FileText, Tag as TagIcon,
  CheckCircle, Loader2, ChevronDown, Info
} from 'lucide-react';
import TagSelector from './TagSelector';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import PriorityChoice from './PriorityChoice';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { TITLE_MAX } from '@/lib/quadrants';
import { parseDue, toDueDay } from '@/lib/taskDue';

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: {
    id: string;
    title: string;
    description: string;
    urgency: number;
    importance: number;
    completed: boolean;
    start_date?: string | null;
    tags?: string[];
  };
  onSave: (task: {
    id: string;
    title: string;
    description: string;
    urgency: number;
    importance: number;
    completed: boolean;
    start_date?: string | null;
    tags?: string[];
  }) => void;
  onDelete?: (taskId: string) => void;
  isDarkMode: boolean;
}

const EditTaskModal = ({
  isOpen,
  onClose,
  task,
  onSave,
  onDelete,
  isDarkMode
}: EditTaskModalProps) => {
  const [editedTask, setEditedTask] = useState(task);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [errors, setErrors] = useState<{ title?: string }>({});
  const [touched, setTouched] = useState<{ title?: boolean; description?: boolean }>({});
  const titleInputRef = useRef<HTMLInputElement>(null);
  // Ao cancelar a exclusão, o foco volta ao botão Excluir (que é montado de novo).
  const returnToDelete = useRef(false);

  useEffect(() => {
    setEditedTask(task);
    setErrors({});
    setTouched({});
    setShowDeleteConfirm(false);
    // Só reinicia ao abrir ou trocar de tarefa: o objeto `task` muda a cada render do pai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id, isOpen]);

  useEffect(() => {
    if (isOpen && titleInputRef.current) {
      setTimeout(() => titleInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const validateTitle = useCallback((value: string): string | undefined => {
    if (!value.trim()) return 'O título é obrigatório';
    if (value.trim().length > TITLE_MAX) return `O título pode ter no máximo ${TITLE_MAX} caracteres. Tire ${value.trim().length - TITLE_MAX} para continuar.`;
    return undefined;
  }, []);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEditedTask(prev => ({ ...prev, title: value }));
    if (touched.title || value.trim().length > TITLE_MAX) {
      setTouched(prev => ({ ...prev, title: true }));
      setErrors(prev => ({ ...prev, title: validateTitle(value) }));
    }
  };

  const handleTitleBlur = () => {
    setTouched(prev => ({ ...prev, title: true }));
    setErrors(prev => ({ ...prev, title: validateTitle(editedTask.title) }));
  };

  const handleSubmit = () => {
    const titleError = validateTitle(editedTask.title);
    if (titleError) {
      setErrors({ title: titleError });
      setTouched({ title: true });
      titleInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      onSave(editedTask);
      setIsSubmitting(false);
      onClose();
    }, 300);
  };

  const handleDelete = () => {
    if (onDelete) {
      onDelete(task.id);
    }
    onClose();
  };

  const cancelDelete = () => {
    returnToDelete.current = true;
    setShowDeleteConfirm(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleSubmit();
    }
  };

  if (!isOpen) return null;

  const due = parseDue(editedTask.start_date);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="op-light sm:max-w-[540px] max-h-[90vh] overflow-y-auto p-0 gap-0 border-[1px] rounded-2xl shadow-xl bg-white text-[#0f172a] border-[#e5e7eb]"
        onKeyDown={handleKeyDown}
        onEscapeKeyDown={(e) => {
          // Esc na confirmação desiste só da exclusão; o diálogo continua aberto.
          if (showDeleteConfirm) {
            e.preventDefault();
            cancelDelete();
          }
        }}
        aria-labelledby="edit-task-title"
        aria-describedby="edit-task-description"
      >
        <div className="sticky top-0 z-10 px-6 py-4 pr-14 border-b flex items-center justify-between bg-[#f8fafc] border-[#e5e7eb]">
          <div className="space-y-1">
            <DialogTitle
              id="edit-task-title"
              className="text-xl font-semibold flex items-center gap-2"
            >
              Editar tarefa
            </DialogTitle>
            <DialogDescription
              id="edit-task-description"
              className="text-xs text-[#556478]"
            >
              Ajuste os detalhes e a prioridade da tarefa.
            </DialogDescription>
          </div>
        </div>

        <div className="px-6 py-5 space-y-6 bg-white">
          <section aria-labelledby="basic-info-heading">
            <h3 id="basic-info-heading" className="sr-only">Informações básicas</h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="edit-title"
                  className="text-xs font-medium text-[#556478] flex items-center gap-1"
                >
                  Título <span className="text-[#b91c1c]">*</span>
                </Label>
                <div className="relative">
                  <Input
                    ref={titleInputRef}
                    id="edit-title"
                    type="text"
                    placeholder="Ex: Revisar relatório trimestral"
                    value={editedTask.title}
                    onChange={handleTitleChange}
                    onBlur={handleTitleBlur}
                    aria-invalid={!!errors.title}
                    aria-describedby={[errors.title && touched.title ? 'title-error' : null, editedTask.title.trim().length >= TITLE_MAX * 0.8 ? 'title-count' : null].filter(Boolean).join(' ') || undefined}
                    className={cn(
                      "w-full h-12 bg-white border rounded-lg text-sm transition-all",
                      "border-[#e5e7eb] text-[#0f172a] focus:border-[#4f46e5] focus:ring-0 focus:shadow-[0_0_0_3px_rgba(79,70,229,0.1)]",
                      errors.title && touched.title && "border-[#ef4444] focus:border-[#ef4444] focus:shadow-[0_0_0_3px_rgba(239,68,68,0.1)]"
                    )}
                  />
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {errors.title && touched.title ? (
                      <p id="title-error" role="alert" className="text-[#b91c1c] text-xs flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {errors.title}
                      </p>
                    ) : null}
                  </div>
                  {editedTask.title.trim().length >= TITLE_MAX * 0.8 && (
                    <span id="title-count" className={cn(
                      "text-xs tabular-nums shrink-0",
                      editedTask.title.trim().length > TITLE_MAX ? "text-[#b91c1c] font-medium" : "text-[#556478]"
                    )}>
                      {editedTask.title.trim().length}/{TITLE_MAX}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-description" className="text-xs font-medium text-[#556478]">
                  Descrição
                </Label>
                <Textarea
                  id="edit-description"
                  placeholder="Adicione detalhes, notas ou contexto adicional..."
                  value={editedTask.description}
                  onChange={(e) => setEditedTask(prev => ({ ...prev, description: e.target.value }))}
                  maxLength={500}
                  aria-describedby="description-hint"
                  className="w-full resize-none min-h-[100px] transition-all bg-white border rounded-lg text-sm border-[#e5e7eb] text-[#0f172a] focus:border-[#4f46e5] focus:ring-0 placeholder:text-[#64748b]"
                />
                <div className="flex justify-between items-center">
                  <span className={cn(
                    "text-[10px] tabular-nums",
                    (editedTask.description?.length || 0) > 450 ? "text-[#b45309]" : "text-[#556478]"
                  )}>
                    {editedTask.description?.length || 0}/500
                  </span>
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
            <section
              aria-labelledby="date-heading"
              className="p-4 border bg-[#f8fafc] border-[#e5e7eb] rounded-xl"
            >
              <h3 id="date-heading" className="text-xs font-medium text-[#556478] mb-3 flex items-center gap-2">
                <CalendarIcon className="h-3 w-3" />
                Prazo
              </h3>
              <div className="flex flex-col gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      aria-label={due ? `Prazo selecionado: ${format(due, "PPP", { locale: ptBR })}` : "Definir prazo"}
                      className={cn(
                        "w-full justify-start text-left h-9 text-xs rounded-lg border bg-white border-[#e5e7eb] hover:bg-[#f1f5f9] hover:text-[#4f46e5]",
                        !editedTask.start_date && "text-[#556478]"
                      )}
                    >
                      <span className="truncate">
                        {due
                          ? format(due, "dd/MM/yyyy", { locale: ptBR })
                          : "Definir prazo"
                        }
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-[#e5e7eb] bg-white rounded-lg" align="start">
                    <Calendar
                      mode="single"
                      selected={due ?? undefined}
                      defaultMonth={due ?? undefined}
                      onSelect={(date) => setEditedTask(prev => ({ ...prev, start_date: date ? toDueDay(date) : null }))}
                      initialFocus
                      className="p-3 bg-white text-[#0f172a] border-[#e5e7eb]"
                    />
                  </PopoverContent>
                </Popover>
                {editedTask.start_date && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[10px] h-6 px-2 text-[#b91c1c] hover:text-[#991b1b] hover:bg-[#ef4444]/10 border border-[#e5e7eb] rounded-lg w-full"
                    onClick={() => setEditedTask(prev => ({ ...prev, start_date: null }))}
                  >
                    Limpar prazo
                  </Button>
                )}
              </div>
            </section>

            <section
              aria-labelledby="status-heading"
              className="p-4 border bg-[#f8fafc] border-[#e5e7eb] rounded-xl"
            >
              <h3 id="status-heading" className="text-xs font-medium text-[#556478] mb-3 flex items-center gap-2">
                <CheckCircle className="h-3 w-3" />
                Status
              </h3>
              <div className="flex items-center justify-between p-2 border bg-white border-[#e5e7eb] rounded-lg">
                <div className="flex flex-col">
                  <span className={cn(
                    "text-xs font-medium",
                    editedTask.completed ? "text-[#15803d]" : "text-[#556478]"
                  )}>
                    {editedTask.completed ? "Concluído" : "Pendente"}
                  </span>
                </div>
                <Switch
                  id="edit-completed"
                  checked={editedTask.completed}
                  onCheckedChange={(checked) => setEditedTask(prev => ({ ...prev, completed: checked }))}
                  aria-label={editedTask.completed ? "Marcar como pendente" : "Marcar como concluída"}
                  className="data-[state=checked]:bg-[#4f46e5] data-[state=unchecked]:bg-[#e5e7eb]"
                />
              </div>
            </section>
          </div>

          <section
            aria-labelledby="priority-heading"
            className="p-4 border bg-[#f8fafc] border-[#e5e7eb] rounded-xl"
          >
            <h3 id="priority-heading" className="text-xs font-medium text-[#556478] mb-4 flex items-center gap-2">
              <Target className="h-3 w-3" />
              Prioridade
            </h3>
            <PriorityChoice
              idPrefix="edit"
              urgency={editedTask.urgency}
              importance={editedTask.importance}
              onChange={v => setEditedTask(prev => ({ ...prev, ...v }))}
            />
          </section>

          <section
            aria-labelledby="tags-heading"
            className="p-4 border bg-[#f8fafc] border-[#e5e7eb] rounded-xl"
          >
            <h3 id="tags-heading" className="text-xs font-medium text-[#556478] mb-3 flex items-center gap-2">
              <TagIcon className="h-3 w-3" />
              Tags
            </h3>
            <TagSelector
              selectedTags={editedTask.tags || []}
              onTagsChange={(tags) => setEditedTask(prev => ({ ...prev, tags }))}
              isDarkMode={false}
            />
          </section>
        </div>

        <div className="sticky bottom-0 px-6 py-4 border-t bg-[#f8fafc] border-[#e5e7eb]">
          <AnimatePresence mode="wait">
            {showDeleteConfirm ? (
              <motion.div
                key="delete-confirm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex flex-col gap-3"
              >
                <div role="alert" className="flex items-center gap-2 p-3 border bg-[#ef4444]/10 border-[#ef4444]/30 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-[#b91c1c] flex-shrink-0" />
                  <p className="text-xs text-[#991b1b]">
                    Confirmar exclusão? Você poderá desfazer pelo aviso ou com Ctrl+Z.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    autoFocus
                    onClick={cancelDelete}
                    className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-xs"
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    className="rounded-lg bg-[#dc2626] text-white hover:bg-[#b91c1c] text-xs"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Excluir
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="actions"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex justify-between items-center gap-3"
              >
                <Button
                  variant="ghost"
                  ref={(el) => {
                    if (el && returnToDelete.current) {
                      returnToDelete.current = false;
                      el.focus();
                    }
                  }}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="rounded-lg text-[#b91c1c] hover:text-[#991b1b] hover:bg-[#ef4444]/10 text-xs"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Excluir
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={onClose}
                    className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-sm h-11 px-4"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={!!errors.title || isSubmitting}
                    className={cn(
                      "min-w-[100px] rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-medium text-sm h-11 px-6",
                      "disabled:opacity-50 disabled:cursor-not-allowed",
                      "transition-all duration-200"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Salvar
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EditTaskModal;
