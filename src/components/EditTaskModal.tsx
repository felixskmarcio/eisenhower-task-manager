import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2, X, Save, AlertTriangle, Calendar as CalendarIcon,
  Zap, Star, Target, Clock, FileText, Tag as TagIcon,
  CheckCircle2, AlertCircle, Loader2, ChevronDown, Info
} from 'lucide-react';
import TagSelector from './TagSelector';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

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
    start_date?: string | Date | null;
    tags?: string[];
  };
  onSave: (task: {
    id: string;
    title: string;
    description: string;
    urgency: number;
    importance: number;
    completed: boolean;
    start_date?: string | Date | null;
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

  useEffect(() => {
    setEditedTask(task);
    setErrors({});
    setTouched({});
    setShowDeleteConfirm(false);
  }, [task, isOpen]);

  useEffect(() => {
    if (isOpen && titleInputRef.current) {
      setTimeout(() => titleInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const validateTitle = useCallback((value: string): string | undefined => {
    if (!value.trim()) return 'O título é obrigatório';
    if (value.trim().length < 3) return 'O título deve ter pelo menos 3 caracteres';
    if (value.trim().length > 100) return 'O título deve ter no máximo 100 caracteres';
    return undefined;
  }, []);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEditedTask(prev => ({ ...prev, title: value }));
    if (touched.title) {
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleSubmit();
    }
    if (e.key === 'Escape') {
      if (showDeleteConfirm) {
        setShowDeleteConfirm(false);
      } else {
        onClose();
      }
    }
  };

  const getQuadrantInfo = () => {
    const isUrgent = editedTask.urgency > 5;
    const isImportant = editedTask.importance > 5;

    if (isUrgent && isImportant) return {
      name: 'Fazer Agora',
      description: 'Urgente e importante - prioridade máxima',
      color: 'text-red-400',
      bg: 'bg-red-500/10 border-red-500/30',
      icon: Zap
    };
    if (!isUrgent && isImportant) return {
      name: 'Agendar',
      description: 'Importante mas não urgente - planeje',
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/30',
      icon: Clock
    };
    if (isUrgent && !isImportant) return {
      name: 'Delegar',
      description: 'Urgente mas não importante - delegue',
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/30',
      icon: Target
    };
    return {
      name: 'Eliminar',
      description: 'Nem urgente nem importante - elimine',
      color: 'text-gray-400',
      bg: 'bg-gray-500/10 border-gray-500/30',
      icon: X
    };
  };

  const quadrant = getQuadrantInfo();
  const QuadrantIcon = quadrant.icon;

  const getUrgencyColor = (value: number) => {
    if (value > 7) return { text: 'text-red-400', bg: 'bg-red-500/20', bar: '#ef4444' };
    if (value > 4) return { text: 'text-amber-400', bg: 'bg-amber-500/20', bar: '#f59e0b' };
    return { text: 'text-emerald-400', bg: 'bg-emerald-500/20', bar: '#10b981' };
  };

  const getImportanceColor = (value: number) => {
    if (value > 7) return { text: 'text-violet-400', bg: 'bg-violet-500/20', bar: '#8b5cf6' };
    if (value > 4) return { text: 'text-blue-400', bg: 'bg-blue-500/20', bar: '#3b82f6' };
    return { text: 'text-indigo-400', bg: 'bg-indigo-500/20', bar: '#6366f1' };
  };

  const urgencyColors = getUrgencyColor(editedTask.urgency);
  const importanceColors = getImportanceColor(editedTask.importance);

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="op-light sm:max-w-[540px] max-h-[90vh] overflow-y-auto p-0 gap-0 border-[1px] rounded-2xl shadow-xl bg-white text-[#0f172a] border-[#e5e7eb]"
        onKeyDown={handleKeyDown}
        aria-labelledby="edit-task-title"
        aria-describedby="edit-task-description"
      >
        <div className="sticky top-0 z-10 px-6 py-4 border-b flex items-center justify-between bg-[#f8fafc] border-[#e5e7eb]">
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
                    maxLength={100}
                    aria-invalid={!!errors.title}
                    aria-describedby={errors.title ? "title-error" : "title-hint"}
                    className={cn(
                      "w-full h-12 bg-white border rounded-lg text-sm transition-all pr-12",
                      "border-[#e5e7eb] text-[#0f172a] focus:border-[#4f46e5] focus:ring-0 focus:shadow-[0_0_0_3px_rgba(79,70,229,0.1)]",
                      errors.title && touched.title && "border-[#ef4444] focus:border-[#ef4444] focus:shadow-[0_0_0_3px_rgba(239,68,68,0.1)]"
                    )}
                  />
                  <span className={cn(
                    "absolute right-3 top-1/2 -translate-y-1/2 text-[10px] tabular-nums",
                    editedTask.title.length > 90 ? "text-[#b45309]" : "text-[#556478]"
                  )}>
                    {editedTask.title.length}/100
                  </span>
                </div>
                {errors.title && touched.title ? (
                  <motion.p
                    id="title-error"
                    role="alert"
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-[#b91c1c] text-[10px] flex items-center gap-1"
                  >
                    <AlertCircle className="h-3 w-3" />
                    {errors.title}
                  </motion.p>
                ) : null}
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
                Data de início
              </h3>
              <div className="flex flex-col gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      aria-label={editedTask.start_date ? `Data selecionada: ${format(new Date(editedTask.start_date), "PPP", { locale: ptBR })}` : "Selecionar data"}
                      className={cn(
                        "w-full justify-start text-left h-9 text-xs rounded-lg border bg-white border-[#e5e7eb] hover:bg-[#f1f5f9] hover:text-[#4f46e5]",
                        !editedTask.start_date && "text-[#556478]"
                      )}
                    >
                      <span className="truncate">
                        {editedTask.start_date
                          ? format(new Date(editedTask.start_date), "dd/MM/yyyy", { locale: ptBR })
                          : "Definir data"
                        }
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-[#e5e7eb] bg-white rounded-lg" align="start">
                    <Calendar
                      mode="single"
                      selected={editedTask.start_date ? new Date(editedTask.start_date) : undefined}
                      onSelect={(date) => setEditedTask(prev => ({ ...prev, start_date: date?.toISOString() || null }))}
                      initialFocus
                      className="p-3 bg-white text-[#0f172a] border-[#e5e7eb]"
                    />
                  </PopoverContent>
                </Popover>
                {editedTask.start_date && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[10px] h-6 px-2 text-[#b91c1c] hover:text-[#ef4444] hover:bg-[#ef4444]/10 border border-[#e5e7eb] rounded-lg w-full"
                    onClick={() => setEditedTask(prev => ({ ...prev, start_date: null }))}
                  >
                    Limpar
                  </Button>
                )}
              </div>
            </section>

            <section
              aria-labelledby="status-heading"
              className="p-4 border bg-[#f8fafc] border-[#e5e7eb] rounded-xl"
            >
              <h3 id="status-heading" className="text-xs font-medium text-[#556478] mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3" />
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
            <div className="flex items-center justify-between mb-4">
              <h3 id="priority-heading" className="text-xs font-medium text-[#556478] flex items-center gap-2">
                <Target className="h-3 w-3" />
                Prioridade
              </h3>
              <motion.div
                key={quadrant.name}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={cn(
                  "px-2 py-1 text-[10px] font-semibold border rounded-full flex items-center gap-1.5",
                  quadrant.name === 'Fazer Agora' ? 'text-[#b91c1c] border-[#dc2626]/30 bg-[#dc2626]/10' :
                    quadrant.name === 'Agendar' ? 'text-[#1d4ed8] border-[#2563eb]/30 bg-[#2563eb]/10' :
                      quadrant.name === 'Delegar' ? 'text-[#92400e] border-[#d97706]/30 bg-[#d97706]/10' :
                        'text-[#556478] border-[#64748b]/30 bg-[#64748b]/10'
                )}
              >
                {quadrant.name}
              </motion.div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div role="group" aria-labelledby="urgency-label">
                <div className="flex items-center justify-between mb-2">
                  <label id="urgency-label" className="flex items-center gap-2 text-xs font-medium text-[#556478]">
                    Urgência
                  </label>
                  <span className={cn(
                    "px-2 py-0.5 text-[10px] font-semibold border rounded-full",
                    editedTask.urgency > 7 ? 'text-[#b91c1c] border-[#dc2626]/30 bg-[#dc2626]/10' :
                      editedTask.urgency > 4 ? 'text-[#92400e] border-[#d97706]/30 bg-[#d97706]/10' :
                        'text-[#166534] border-[#16a34a]/30 bg-[#16a34a]/10'
                  )}>
                    {editedTask.urgency}
                  </span>
                </div>
                <div className="relative pt-1">
                  <Slider
                    min={1}
                    max={10}
                    step={1}
                    value={[editedTask.urgency]}
                    aria-label="Nível de urgência"
                    onValueChange={(value) => setEditedTask(prev => ({ ...prev, urgency: value[0] }))}
                    className="relative z-10 cursor-pointer"
                  />
                </div>
              </div>

              <div role="group" aria-labelledby="importance-label">
                <div className="flex items-center justify-between mb-2">
                  <label id="importance-label" className="flex items-center gap-2 text-xs font-medium text-[#556478]">
                    Importância
                  </label>
                  <span className={cn(
                    "px-2 py-0.5 text-[10px] font-semibold border rounded-full",
                    editedTask.importance > 7 ? 'text-[#1d4ed8] border-[#2563eb]/30 bg-[#2563eb]/10' :
                      editedTask.importance > 4 ? 'text-[#4f46e5] border-[#4f46e5]/30 bg-[#4f46e5]/10' :
                        'text-[#7c3aed] border-[#7c3aed]/30 bg-[#7c3aed]/10'
                  )}>
                    {editedTask.importance}
                  </span>
                </div>
                <div className="relative pt-1">
                  <Slider
                    min={1}
                    max={10}
                    step={1}
                    value={[editedTask.importance]}
                    aria-label="Nível de importância"
                    onValueChange={(value) => setEditedTask(prev => ({ ...prev, importance: value[0] }))}
                    className="relative z-10 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 p-2 border text-[10px] bg-white border-[#e5e7eb] text-[#556478] rounded-lg">
              <Info className="h-3 w-3 flex-shrink-0 mt-0.5" />
              <p>
                {quadrant.description}
              </p>
            </div>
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
                <div className="flex items-center gap-2 p-3 border bg-[#ef4444]/10 border-[#ef4444]/30 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-[#b91c1c] flex-shrink-0" />
                  <p className="text-xs text-[#dc2626]">
                    Confirmar exclusão? Essa ação não pode ser desfeita.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-xs"
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    className="rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-xs"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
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
                  onClick={() => setShowDeleteConfirm(true)}
                  className="rounded-lg text-[#b91c1c] hover:text-[#ef4444] hover:bg-[#ef4444]/10 text-xs"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Excluir
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={onClose}
                    className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-xs px-4"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={!!errors.title || isSubmitting}
                    className={cn(
                      "min-w-[100px] rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-medium text-xs px-6",
                      "disabled:opacity-50 disabled:cursor-not-allowed",
                      "transition-all duration-200"
                    )}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <Save className="h-3 w-3 mr-2" />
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
