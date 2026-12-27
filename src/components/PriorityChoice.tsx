import React, { useRef } from 'react';
import { Check } from 'lucide-react';
import { QUADRANT_LABELS, QUADRANT_LEVELS, isUrgent, isImportant, quadrantFor, withUrgent, withImportant } from '@/lib/quadrants';

interface PriorityChoiceProps {
  urgency: number;
  importance: number;
  onChange: (next: { urgency: number; importance: number }) => void;
  idPrefix: string;
  // Só em "Nova tarefa": enquanto a pessoa não responde, nenhum Sim/Não aparece marcado.
  answered?: { urgent: boolean; important: boolean };
  onAnswer?: (next: { urgent: boolean; important: boolean }) => void;
}

// Duas perguntas de Sim/Não no lugar dos controles 1-10. Os números continuam salvos;
// a escolha só os move para o outro lado de 5 quando a resposta muda.
const YesNo = ({ label, hint, value, onChange, id }: {
  label: string;
  hint: string;
  value: boolean | null;
  onChange: (v: boolean) => void;
  id: string;
}) => {
  const options: Array<{ v: boolean; text: string }> = [{ v: true, text: 'Sim' }, { v: false, text: 'Não' }];
  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}>
      <div id={`${id}-label`} className="text-sm font-medium text-[#0f172a]">{label}</div>
      <p id={`${id}-hint`} className="mb-2 text-xs text-[#556478]">{hint}</p>
      <div className="grid grid-cols-2 gap-2">
        {options.map(o => {
          const selected = value === o.v;
          return (
            <button
              key={o.text}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={`${id}-${o.v ? 'sim' : 'nao'}`}
              onClick={() => onChange(o.v)}
              className={
                'min-h-[44px] rounded-lg border px-4 text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f46e5] ' +
                (selected
                  ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                  : 'bg-white border-[#cbd5e1] text-[#334155] hover:bg-[#f1f5f9]')
              }
            >
              {selected && <Check className="h-4 w-4" aria-hidden="true" />}
              {o.text}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const PriorityChoice = ({ urgency, importance, onChange, idPrefix, answered, onAnswer }: PriorityChoiceProps) => {
  const original = useRef({ urgency, importance });
  const q = quadrantFor(urgency, importance);
  const a = answered ?? { urgent: true, important: true };
  const complete = a.urgent && a.important;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <YesNo
          id={`${idPrefix}-urgente`}
          label="Urgente?"
          hint="Tem prazo curto ou precisa de ação já."
          value={a.urgent ? isUrgent(urgency) : null}
          onChange={v => { onAnswer?.({ ...a, urgent: true }); onChange({ urgency: withUrgent(urgency, v, original.current.urgency), importance }); }}
        />
        <YesNo
          id={`${idPrefix}-importante`}
          label="Importante?"
          hint="Ajuda nos seus objetivos."
          value={a.important ? isImportant(importance) : null}
          onChange={v => { onAnswer?.({ ...a, important: true }); onChange({ urgency, importance: withImportant(importance, v, original.current.importance) }); }}
        />
      </div>
      <p
        role="status"
        aria-live="polite"
        data-testid={`${idPrefix}-destino`}
        className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-sm text-[#0f172a]"
      >
        {complete ? (
          <>
            Vai para: <strong>{QUADRANT_LABELS[q]}</strong>
            <span className="text-[#556478]"> ({QUADRANT_LEVELS[q]})</span>
          </>
        ) : (
          <>
            Vai para: <span className="text-[#556478]">Escolha para ver o quadrante</span>
          </>
        )}
      </p>
    </div>
  );
};

export default PriorityChoice;
