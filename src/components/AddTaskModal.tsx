import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Tag, AlertTriangle, Calendar as CalendarIcon } from 'lucide-react';
import PriorityChoice from './PriorityChoice';
import { QUADRANT_LABELS, TITLE_MAX } from '@/lib/quadrants';
import TagSelector from './TagSelector';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { parseDue, toDueDay } from '@/lib/taskDue';

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  newTask: {
    title: string;
    description?: string;
    urgency: number;
    importance: number;
    tags?: string[];
    start_date?: string | null;
  };
  setNewTask: React.Dispatch<React.SetStateAction<{
    title: string;
    description?: string;
    urgency: number;
    importance: number;
    tags?: string[];
    start_date?: string | null;
  }>>;
  onAddTask: () => void;
  // Respostas de Urgente/Importante: a tarefa só é criada depois das duas.
  answered: { urgent: boolean; important: boolean };
  setAnswered: (next: { urgent: boolean; important: boolean }) => void;
  isDarkMode: boolean;
  presetQuadrant?: number | null;
}

const AddTaskModal = ({
  isOpen,
  onClose,
  newTask,
  setNewTask,
  onAddTask,
  answered,
  setAnswered,
  isDarkMode,
  presetQuadrant = null
}: AddTaskModalProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [submitTried, setSubmitTried] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const due = parseDue(newTask.start_date);
  const titleLength = newTask.title.trim().length;
  const titleTooLong = titleLength > TITLE_MAX;
  const missingAnswers = !(answered.urgent && answered.important);

  const handleSubmit = () => {
    if (isSubmitting) return;
    if (!newTask.title.trim() || titleTooLong) {
      setSubmitTried(true);
      titleRef.current?.focus();
      return;
    }
    if (missingAnswers) {
      setSubmitTried(true);
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      onAddTask();
      setIsSubmitting(false);
    }, 300);
  };

  const handleDateSelect = (date: Date | undefined) => {
    setNewTask({
      ...newTask,
      start_date: date ? toDueDay(date) : null
    });
    setTimeout(() => setCalendarOpen(false), 100);
  };

  const showTitleError = ((submitTried || titleTouched) && !newTask.title.trim()) || titleTooLong;
  const titleErrorText = titleTooLong
    ? `O título pode ter no máximo ${TITLE_MAX} caracteres. Tire ${titleLength - TITLE_MAX} para continuar.`
    : 'Escreva um título para adicionar a tarefa.';
  const showCounter = titleLength >= TITLE_MAX * 0.8;
  const titleDescribedBy = [showTitleError ? 'title-error' : null, showCounter ? 'title-count' : null].filter(Boolean).join(' ') || undefined;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="op-light sm:max-w-[95%] md:max-w-[600px] lg:max-w-[700px] h-auto max-h-[90vh] overflow-y-auto p-0 gap-0 border-[1px] bg-white text-[#0f172a] border-[#e5e7eb] rounded-2xl shadow-xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col h-full"
        >
          <div className="p-4 pr-14 sm:p-6 sm:pr-14 border-b border-[#e5e7eb] bg-[#f8fafc] flex items-center justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-xl font-semibold flex items-center gap-2">
                {presetQuadrant !== null && presetQuadrant !== undefined ? `Nova tarefa em ${QUADRANT_LABELS[presetQuadrant]}` : 'Nova tarefa'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#556478]">
                Escreva o que precisa fazer e responda duas perguntas. Assim ela vai para o quadrante certo.
              </DialogDescription>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 bg-white">
            {/* Title Input */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="title" className="text-xs font-medium text-[#556478]">
                  Título <span className="text-[#b91c1c]">*</span>
                </Label>
              </div>
              <div className="relative group">
                <Input
                  ref={titleRef}
                  id="title"
                  type="text"
                  autoFocus
                  required
                  aria-invalid={showTitleError}
                  aria-describedby={titleDescribedBy}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleSubmit(); } }}
                  placeholder="Ex: Revisar proposta do cliente"
                  value={newTask.title}
                  onChange={e => setNewTask({
                    ...newTask,
                    title: e.target.value
                  })}
                  onFocus={() => setIsTitleFocused(true)}
                  onBlur={() => { setIsTitleFocused(false); setTitleTouched(true); }}
                  className={`
                    w-full h-12 bg-white border rounded-lg text-sm transition-all
                    ${isTitleFocused
                      ? 'border-[#4f46e5] text-[#0f172a] shadow-[0_0_0_3px_rgba(79,70,229,0.1)]'
                      : 'border-[#e5e7eb] text-[#0f172a] hover:border-[#cbd5e1]'
                    } focus:ring-0 focus:ring-offset-0 placeholder:text-[#64748b]
                  `}
                />
              </div>
              <div className="flex items-start justify-between gap-3">
                {/* altura de uma linha sempre reservada: a mensagem aparece ao sair do campo sem empurrar os botões (o clique em "Adicionar Tag" não pode perder o alvo entre mousedown e mouseup) */}
                <div className="min-w-0 flex-1 min-h-4">
                  {showTitleError && (
                    <p id="title-error" role="alert" className="text-[#b91c1c] text-xs flex items-center gap-1">
                      <AlertTriangle size={12} aria-hidden="true" />
                      {titleErrorText}
                    </p>
                  )}
                </div>
                {showCounter && (
                  <span id="title-count" className={cn('text-xs tabular-nums shrink-0', titleTooLong ? 'text-[#b91c1c] font-medium' : 'text-[#556478]')}>
                    {titleLength}/{TITLE_MAX}
                  </span>
                )}
              </div>
            </div>

            {/* Prioridade: duas perguntas de Sim/Não, logo depois do título */}
            <div className="p-4 border border-[#e5e7eb] bg-[#f8fafc] rounded-xl">
              <PriorityChoice
                idPrefix="add"
                urgency={newTask.urgency}
                importance={newTask.importance}
                onChange={v => setNewTask({ ...newTask, ...v })}
                answered={answered}
                onAnswer={setAnswered}
              />
            </div>

            {/* Description Input */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-xs font-medium text-[#556478]">
                Descrição
              </Label>
              <Textarea
                id="description"
                maxLength={500}
                placeholder="Detalhes adicionais (opcional)..."
                value={newTask.description || ''}
                onChange={e => setNewTask({
                  ...newTask,
                  description: e.target.value
                })}
                className="w-full min-h-[100px] bg-white border border-[#e5e7eb] rounded-lg text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#4f46e5] focus:ring-0 resize-none"
              />
            </div>

            {/* Date Input */}
            <div className="space-y-2">
              <Label htmlFor="start-date" className="text-xs font-medium text-[#556478]">
                Prazo
              </Label>
              <div className="flex gap-2">
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="start-date"
                      variant="outline"
                      className={`
                        w-full justify-start text-left text-sm h-10 rounded-lg border-[#e5e7eb] bg-white hover:bg-[#f1f5f9] hover:text-[#4f46e5]
                        ${!newTask.start_date && "text-[#556478]"}
                        `}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {due ? (
                        format(due, "PPP", { locale: ptBR })
                      ) : (
                        <span>Definir prazo (opcional)</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-[#e5e7eb] bg-white rounded-lg" align="start">
                    <Calendar
                      mode="single"
                      selected={due ?? undefined}
                      defaultMonth={due ?? undefined}
                      onSelect={handleDateSelect}
                      initialFocus
                      className="p-3 bg-white text-[#0f172a] border-[#e5e7eb]"
                    />
                  </PopoverContent>
                </Popover>
                {newTask.start_date && (
                  <Button
                    variant="ghost"
                    className="h-10 px-3 rounded-lg text-[#b91c1c] hover:bg-[#ef4444]/10 hover:text-[#ef4444] text-xs border border-[#e5e7eb]"
                    onClick={() => setNewTask({ ...newTask, start_date: null })}
                    aria-label="Limpar prazo"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-[#556478] flex items-center gap-2">
                <Tag size={12} />
                Tags
              </Label>
              <TagSelector
                selectedTags={newTask.tags || []}
                onTagsChange={(tags) => setNewTask({ ...newTask, tags })}
                isDarkMode={false}
              />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 p-4 border-t border-[#e5e7eb] bg-[#f8fafc] flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {missingAnswers && (
              <p id="add-hint" className={cn('mr-auto text-xs sm:text-sm', submitTried ? 'text-[#b91c1c] font-medium' : 'text-[#556478]')}>
                Responda Urgente e Importante para adicionar.
              </p>
            )}
            <Button
              variant="outline"
              onClick={onClose}
              className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-sm h-11 px-6"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || missingAnswers}
              aria-describedby={missingAnswers ? 'add-hint' : undefined}
              className={`
                rounded-lg bg-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed text-white hover:bg-[#4338ca] font-medium text-sm h-11 px-6
                ${isSubmitting ? 'opacity-50 cursor-wait' : ''}
              `}
            >
              {isSubmitting ? 'Adicionando...' : 'Adicionar tarefa'}
            </Button>
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
};

export default AddTaskModal;
