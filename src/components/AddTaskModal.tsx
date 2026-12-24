import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Tag, AlertTriangle, Calendar as CalendarIcon } from 'lucide-react';
import TagSelector from './TagSelector';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  newTask: {
    title: string;
    description?: string;
    urgency: number;
    importance: number;
    tags?: string[];
    start_date?: string | Date | null;
  };
  setNewTask: React.Dispatch<React.SetStateAction<{
    title: string;
    description?: string;
    urgency: number;
    importance: number;
    tags?: string[];
    start_date?: string | Date | null;
  }>>;
  onAddTask: () => void;
  isDarkMode: boolean;
}

const AddTaskModal = ({
  isOpen,
  onClose,
  newTask,
  setNewTask,
  onAddTask,
  isDarkMode
}: AddTaskModalProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!newTask.title.trim()) return;

    setIsSubmitting(true);

    setTimeout(() => {
      onAddTask();
      setIsSubmitting(false);
    }, 300);
  };

  const handleDateSelect = (date: Date | undefined) => {
    setNewTask({
      ...newTask,
      start_date: date ? date.toISOString() : null
    });
    setTimeout(() => setCalendarOpen(false), 100);
  };

  const getUrgencyColor = (value: number) => {
    if (value > 7) return 'from-red-500 to-red-600';
    if (value > 4) return 'from-yellow-400 to-yellow-500';
    return 'from-green-500 to-green-600';
  };

  const getImportanceColor = (value: number) => {
    if (value > 7) return 'from-blue-500 to-blue-600';
    if (value > 4) return 'from-indigo-400 to-indigo-500';
    return 'from-purple-500 to-purple-600';
  };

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
          <div className="p-6 border-b border-[#e5e7eb] bg-[#f8fafc] flex items-center justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-xl font-semibold flex items-center gap-2">
                Nova tarefa
              </DialogTitle>
              <DialogDescription className="text-xs text-[#556478]">
                Adicione os detalhes e classifique por urgência e importância.
              </DialogDescription>
            </div>
          </div>

          <div className="p-6 space-y-6 bg-white">
            {/* Title Input */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="title" className="text-xs font-medium text-[#556478]">
                  Título <span className="text-[#b91c1c]">*</span>
                </Label>
              </div>
              <div className="relative group">
                <Input
                  id="title"
                  type="text"
                  maxLength={100}
                  placeholder="Ex: Revisar proposta do cliente"
                  value={newTask.title}
                  onChange={e => setNewTask({
                    ...newTask,
                    title: e.target.value
                  })}
                  onFocus={() => setIsTitleFocused(true)}
                  onBlur={() => setIsTitleFocused(false)}
                  className={`
                    w-full h-12 bg-white border rounded-lg text-sm transition-all
                    ${isTitleFocused
                      ? 'border-[#4f46e5] text-[#0f172a] shadow-[0_0_0_3px_rgba(79,70,229,0.1)]'
                      : 'border-[#e5e7eb] text-[#0f172a] hover:border-[#cbd5e1]'
                    } focus:ring-0 focus:ring-offset-0 placeholder:text-[#64748b]
                  `}
                />
              </div>
              {!newTask.title.trim() && (
                <p className="text-[#b91c1c] text-[10px] flex items-center gap-1">
                  <AlertTriangle size={10} />
                  Título obrigatório
                </p>
              )}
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
                Data de início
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
                      {newTask.start_date ? (
                        format(new Date(newTask.start_date), "PPP", { locale: ptBR })
                      ) : (
                        <span>Selecionar data</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-[#e5e7eb] bg-white rounded-lg" align="start">
                    <Calendar
                      mode="single"
                      selected={newTask.start_date ? new Date(newTask.start_date) : undefined}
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
                    aria-label="Limpar data de início"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Sliders Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border border-[#e5e7eb] bg-[#f8fafc] rounded-xl">
              {/* Urgency */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="urgency" className="text-xs font-medium text-[#556478]">
                    Nível de urgência
                  </Label>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold border rounded-full ${newTask.urgency > 7 ? 'text-[#991b1b] border-[#ef4444]/30 bg-[#ef4444]/10' :
                      newTask.urgency > 4 ? 'text-[#92400e] border-[#d97706]/30 bg-[#d97706]/10' :
                        'text-[#166534] border-[#16a34a]/30 bg-[#16a34a]/10'
                    }`}>
                    {newTask.urgency}
                  </span>
                </div>
                <Slider
                  id="urgency"
                  aria-label="Nível de urgência"
                  min={1}
                  max={10}
                  step={1}
                  value={[newTask.urgency]}
                  onValueChange={(value) => setNewTask({ ...newTask, urgency: value[0] })}
                  className="py-1 cursor-pointer"
                />
              </div>

              {/* Importance */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="importance" className="text-xs font-medium text-[#556478]">
                    Nível de importância
                  </Label>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold border rounded-full ${newTask.importance > 7 ? 'text-[#1d4ed8] border-[#2563eb]/30 bg-[#2563eb]/10' :
                      newTask.importance > 4 ? 'text-[#4f46e5] border-[#4f46e5]/30 bg-[#4f46e5]/10' :
                        'text-[#7c3aed] border-[#7c3aed]/30 bg-[#7c3aed]/10'
                    }`}>
                    {newTask.importance}
                  </span>
                </div>
                <Slider
                  id="importance"
                  aria-label="Nível de importância"
                  min={1}
                  max={10}
                  step={1}
                  value={[newTask.importance]}
                  onValueChange={(value) => setNewTask({ ...newTask, importance: value[0] })}
                  className="py-1 cursor-pointer"
                />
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

          <div className="p-4 border-t border-[#e5e7eb] bg-[#f8fafc] flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              className="rounded-lg border-[#e5e7eb] text-[#556478] hover:bg-[#e5e7eb] hover:text-[#0f172a] text-xs h-10 px-6"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!newTask.title.trim() || isSubmitting}
              className={`
                rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca] font-medium text-xs h-10 px-6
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
