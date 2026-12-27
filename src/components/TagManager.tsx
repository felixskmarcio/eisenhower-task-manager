import { onTag } from '@/lib/tagColor';
import React, { useState, useMemo } from 'react';
import { useTags } from '@/contexts/TagContext';
import { Pencil, Trash2, Plus, X, Check, Search, Tag, Palette, Folder, MapPin, Target } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// Cores prontas para escolher
const COLOR_PRESETS = [
  { hex: '#ccff00', name: 'Verde neon' },
  { hex: '#ff5555', name: 'Vermelho' },
  { hex: '#8be9fd', name: 'Ciano' },
  { hex: '#f1fa8c', name: 'Amarelo' },
  { hex: '#bd93f9', name: 'Lavanda' },
  { hex: '#ff79c6', name: 'Rosa' },
  { hex: '#50fa7b', name: 'Esmeralda' },
  { hex: '#ffb86c', name: 'Pêssego' },
  { hex: '#0EA5E9', name: 'Oceano' },
  { hex: '#D946EF', name: 'Magenta' },
  { hex: '#F97316', name: 'Laranja' },
  { hex: '#6366F1', name: 'Índigo' },
];

type TagType = 'project' | 'context' | 'lifearea';
const TAG_TYPES: TagType[] = ['project', 'context', 'lifearea'];

const TYPE_CONFIG: Record<
  TagType,
  { label: string; singular: string; newLabel: string; emptyHint: string; Icon: LucideIcon; accent: string }
> = {
  project: {
    label: 'Projetos',
    singular: 'projeto',
    newLabel: 'Novo projeto',
    emptyHint: 'Agrupe tarefas que levam a um resultado, como “Lançar o site”.',
    Icon: Folder,
    accent: '#4f46e5',
  },
  context: {
    label: 'Contextos',
    singular: 'contexto',
    newLabel: 'Novo contexto',
    emptyHint: 'Diga onde ou com o que a tarefa acontece, como “Computador” ou “Rua”.',
    Icon: MapPin,
    accent: '#0e7490',
  },
  lifearea: {
    label: 'Áreas da vida',
    singular: 'área da vida',
    newLabel: 'Nova área da vida',
    emptyHint: 'Reúna o que é permanente na sua vida, como “Saúde” ou “Estudos”.',
    Icon: Target,
    accent: '#92400e',
  },
};

const FIELD_CLASS =
  'w-full h-11 rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] placeholder:text-[#64748b] focus:outline-none focus-visible:border-[#4f46e5] focus-visible:ring-2 focus-visible:ring-[#4f46e5]/30';
const BTN_BASE =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const BTN_OUTLINE = `${BTN_BASE} border border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f1f5f9]`;
const BTN_PRIMARY = `${BTN_BASE} bg-[#4f46e5] text-white hover:bg-[#4338ca]`;
const ICON_BTN =
  'inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#556478] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5]';

interface ColorChoiceProps {
  value: string;
  onChange: (hex: string) => void;
}

/** Cores prontas mais seletor livre; a cor escolhida leva um check, não só um contorno. */
const ColorChoice = ({ value, onChange }: ColorChoiceProps) => (
  <div className="flex flex-wrap items-center -ml-1.5" role="group" aria-label="Cor da tag">
    {COLOR_PRESETS.map((preset) => {
      const selected = value.toLowerCase() === preset.hex.toLowerCase();
      return (
        <button
          key={preset.hex}
          type="button"
          onClick={() => onChange(preset.hex)}
          aria-label={preset.name}
          aria-pressed={selected}
          title={preset.name}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5]"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md border border-black/15"
            style={{ backgroundColor: preset.hex, color: onTag(preset.hex) }}
          >
            {selected && <Check className="h-4 w-4" aria-hidden="true" />}
          </span>
        </button>
      );
    })}
    <label className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg focus-within:ring-2 focus-within:ring-[#4f46e5]">
      <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#cbd5e1] bg-white text-[#556478]">
        <Palette className="h-4 w-4" aria-hidden="true" />
      </span>
      <input
        type="color"
        aria-label="Cor personalizada"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  </div>
);

const TagPreview = ({ name, color }: { name: string; color: string }) => (
  <div className="flex items-center gap-2 text-sm text-[#556478]">
    <span>Prévia:</span>
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium"
      style={{ backgroundColor: color, color: onTag(color) }}
    >
      <Tag className="h-3 w-3" aria-hidden="true" />
      {name || 'Nome da tag'}
    </span>
  </div>
);

const TagManager: React.FC = () => {
  const { tags, addTag, updateTag, deleteTag } = useTags();

  const [searchQuery, setSearchQuery] = useState('');

  // Adição, uma seção por vez
  const [addingInType, setAddingInType] = useState<TagType | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#6366F1');

  // Edição
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editTagName, setEditTagName] = useState('');
  const [editTagColor, setEditTagColor] = useState('');
  const [editTagType, setEditTagType] = useState<TagType>('project');

  // Exclusão
  const [tagToDelete, setTagToDelete] = useState<{ id: string; name: string } | null>(null);

  const filteredTagsByType = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const result: Record<TagType, typeof tags> = { project: [], context: [], lifearea: [] };
    tags.forEach((tag) => {
      if (!query || tag.name.toLowerCase().includes(query)) {
        result[tag.type].push(tag);
      }
    });
    return result;
  }, [tags, searchQuery]);

  // Mesmo nome (sem diferenciar maiúsculas) em qualquer tipo é duplicata; ao editar, a própria tag não conta.
  const findDuplicate = (name: string, ignoreId?: string) => {
    const n = name.trim().toLowerCase();
    return n ? tags.find(t => t.id !== ignoreId && t.name.trim().toLowerCase() === n) : undefined;
  };
  const dupNew = findDuplicate(newTagName);
  const dupEdit = findDuplicate(editTagName, editingTagId ?? undefined);
  const TYPE_LABEL: Record<TagType, string> = { project: 'Projeto', context: 'Contexto', lifearea: 'Área da vida' };

  const handleStartAdd = (type: TagType) => {
    setAddingInType(type);
    setNewTagName('');
    setNewTagColor(COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)].hex);
  };

  const handleCancelAdd = () => {
    setAddingInType(null);
    setNewTagName('');
  };

  const handleAddTag = (type: TagType) => {
    if (newTagName.trim() && !dupNew) {
      addTag({ name: newTagName.trim(), color: newTagColor, type });
      setNewTagName('');
      setAddingInType(null);
    }
  };

  const handleEditClick = (tag: { id: string; name: string; color: string; type: TagType }) => {
    setEditingTagId(tag.id);
    setEditTagName(tag.name);
    setEditTagColor(tag.color);
    setEditTagType(tag.type);
  };

  const handleSaveEdit = () => {
    if (editingTagId && editTagName.trim() && !dupEdit) {
      updateTag({ id: editingTagId, name: editTagName.trim(), color: editTagColor, type: editTagType });
      setEditingTagId(null);
    }
  };

  const handleCancelEdit = () => setEditingTagId(null);

  const confirmDelete = () => {
    if (tagToDelete) deleteTag(tagToDelete.id);
    setTagToDelete(null);
  };

  return (
    <div className="space-y-4">
      {/* Busca */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556478]"
          aria-hidden="true"
        />
        <input
          type="text"
          aria-label="Buscar tags"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar tag"
          className={`${FIELD_CLASS} pl-10 pr-11`}
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => setSearchQuery('')}
            className={`${ICON_BTN} absolute right-0 top-1/2 -translate-y-1/2`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Seções por tipo */}
      {TAG_TYPES.map((type) => {
        const config = TYPE_CONFIG[type];
        const typeTags = filteredTagsByType[type];
        const totalCount = tags.filter((t) => t.type === type).length;
        const isAdding = addingInType === type;
        const headingId = `tags-${type}`;

        return (
          <section
            key={type}
            aria-labelledby={headingId}
            className="rounded-lg border border-[#e5e7eb] bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <config.Icon className="h-4 w-4 flex-shrink-0" style={{ color: config.accent }} aria-hidden="true" />
                <h2 id={headingId} className="text-base font-semibold text-[#0f172a]">
                  {config.label}
                </h2>
                <span className="text-sm text-[#556478]">
                  {searchQuery && typeTags.length !== totalCount
                    ? `${typeTags.length} de ${totalCount}`
                    : totalCount}
                </span>
              </div>
              {!isAdding && (
                <button type="button" onClick={() => handleStartAdd(type)} className={BTN_OUTLINE}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Nova tag
                </button>
              )}
            </div>

            <div className="p-4">
              {typeTags.length > 0 ? (
                <ul className="grid grid-cols-1 items-start gap-2 md:grid-cols-2 lg:grid-cols-3">
                  {typeTags.map((tag) => (
                    <li
                      key={tag.id}
                      className="flex items-center justify-between rounded-lg border border-[#e5e7eb] bg-white py-1 pl-3 pr-1"
                    >
                      {editingTagId === tag.id ? (
                        <div className="flex w-full flex-col gap-3 py-2 pr-2">
                          <input
                            type="text"
                            aria-label="Nome da tag"
                            maxLength={40}
                            value={editTagName}
                            onChange={(e) => setEditTagName(e.target.value)}
                            className={FIELD_CLASS}
                            placeholder="Nome da tag"
                            autoFocus
                            aria-invalid={!!dupEdit}
                            aria-describedby={dupEdit ? 'edit-tag-dup' : undefined}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit();
                              if (e.key === 'Escape') handleCancelEdit();
                            }}
                          />
                          {dupEdit && (
                            <p id="edit-tag-dup" role="alert" className="text-sm text-[#b91c1c]">
                              Já existe uma tag chamada “{dupEdit.name}” em {TYPE_LABEL[dupEdit.type]}. Use outro nome.
                            </p>
                          )}
                          <ColorChoice value={editTagColor} onChange={setEditTagColor} />
                          <select
                            aria-label="Tipo da tag"
                            value={editTagType}
                            onChange={(e) => setEditTagType(e.target.value as TagType)}
                            className={FIELD_CLASS}
                          >
                            <option value="project">Projeto</option>
                            <option value="context">Contexto</option>
                            <option value="lifearea">Área da vida</option>
                          </select>
                          <TagPreview name={editTagName} color={editTagColor} />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={handleCancelEdit} className={BTN_OUTLINE}>
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              disabled={!editTagName.trim() || !!dupEdit}
                              className={BTN_PRIMARY}
                            >
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span
                              className="h-3 w-3 flex-shrink-0 rounded-sm border border-black/15"
                              style={{ backgroundColor: tag.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm text-[#0f172a]">{tag.name}</span>
                          </div>
                          <div className="ml-2 flex flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditClick(tag)}
                              className={ICON_BTN}
                              aria-label={`Editar tag ${tag.name}`}
                              title="Editar"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTagToDelete({ id: tag.id, name: tag.name })}
                              className={`${ICON_BTN} hover:bg-red-50 hover:text-red-700`}
                              aria-label={`Excluir tag ${tag.name}`}
                              title="Excluir"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-lg border border-dashed border-[#cbd5e1] px-4 py-6 text-center">
                  {searchQuery ? (
                    <p className="text-sm text-[#556478]">
                      Nenhuma tag com “{searchQuery}” em {config.label.toLowerCase()}.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-[#0f172a]">Nenhum {config.singular} ainda</p>
                      <p className="mx-auto mt-1 max-w-[60ch] text-sm text-[#556478]">{config.emptyHint}</p>
                    </>
                  )}
                </div>
              )}

              {isAdding && (
                <div className="mt-4 space-y-4 rounded-lg border border-[#e5e7eb] bg-[#f8fafc] p-4">
                  <h3 className="text-sm font-semibold text-[#0f172a]">{config.newLabel}</h3>

                  <div>
                    <label htmlFor={`new-tag-${type}`} className="mb-1.5 block text-sm font-medium text-[#0f172a]">
                      Nome
                    </label>
                    <input
                      id={`new-tag-${type}`}
                      type="text"
                      maxLength={40}
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      className={FIELD_CLASS}
                      placeholder={`Nome do ${config.singular}`}
                      autoFocus
                      aria-invalid={!!dupNew}
                      aria-describedby={dupNew ? `new-tag-dup-${type}` : undefined}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTagName.trim()) handleAddTag(type);
                        if (e.key === 'Escape') handleCancelAdd();
                      }}
                    />
                    {dupNew && (
                      <p id={`new-tag-dup-${type}`} role="alert" className="mt-1.5 text-sm text-[#b91c1c]">
                        Já existe uma tag chamada “{dupNew.name}” em {TYPE_LABEL[dupNew.type]}. Use outro nome.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="mb-0.5 text-sm font-medium text-[#0f172a]">Cor</p>
                    <ColorChoice value={newTagColor} onChange={setNewTagColor} />
                  </div>

                  {newTagName.trim() && <TagPreview name={newTagName.trim()} color={newTagColor} />}

                  <div className="flex justify-end gap-2 border-t border-[#e5e7eb] pt-4">
                    <button type="button" onClick={handleCancelAdd} className={BTN_OUTLINE}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddTag(type)}
                      disabled={!newTagName.trim() || !!dupNew}
                      className={BTN_PRIMARY}
                    >
                      Criar tag
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })}

      <AlertDialog open={!!tagToDelete} onOpenChange={(open) => !open && setTagToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a tag “{tagToDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-700 text-white hover:bg-red-800">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default TagManager;
