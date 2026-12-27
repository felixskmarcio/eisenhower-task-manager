import { onTag, tagEdge, tagInk, tagTint } from '@/lib/tagColor';

import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Check, Plus, X, Tag, ChevronDown } from 'lucide-react';
import { useTags } from '@/contexts/TagContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/utils/classNames';

interface TagSelectorProps {
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
  filterType?: 'project' | 'context' | 'lifearea' | 'all';
  isDarkMode?: boolean;
}

const TagSelector: React.FC<TagSelectorProps> = ({
  selectedTags,
  onTagsChange,
  filterType = 'all',
  isDarkMode = false,
}) => {
  const { tags, addTag } = useTags();
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#8B5CF6'); // Cor inicial melhorada para roxo vibrante
  const [newTagType, setNewTagType] = useState<'project' | 'context' | 'lifearea'>('project');

  // Filter tags based on the filterType prop
  const filteredTags = filterType === 'all' 
    ? tags 
    : tags.filter(tag => tag.type === filterType);

  const handleTagToggle = (tagId: string) => {
    if (selectedTags.includes(tagId)) {
      onTagsChange(selectedTags.filter(id => id !== tagId));
    } else {
      onTagsChange([...selectedTags, tagId]);
    }
  };

  const duplicate = newTagName.trim()
    ? tags.find(t => t.name.trim().toLowerCase() === newTagName.trim().toLowerCase())
    : undefined;

  const handleAddTag = () => {
    if (newTagName.trim() && !duplicate) {
      addTag({
        name: newTagName.trim(),
        color: newTagColor,
        type: newTagType,
      });
      setNewTagName('');
      setIsAddingTag(false);
    }
  };

  const getTagTypeLabel = (type: string) => {
    switch (type) {
      case 'project': return 'Projeto';
      case 'context': return 'Contexto';
      case 'lifearea': return 'Área da vida';
      default: return type;
    }
  };

  const groupedTags = (['project', 'context', 'lifearea'] as const)
    .map(type => ({ type, label: getTagTypeLabel(type), items: filteredTags.filter(t => t.type === type) }))
    .filter(g => g.items.length > 0);

  // Array de cores vibrantes para pré-seleção ao criar tags
  const colorPresets = [
    '#8B5CF6', // Roxo vibrante
    '#D946EF', // Rosa magenta
    '#F97316', // Laranja vivo
    '#0EA5E9', // Azul oceano
    '#10B981', // Verde esmeralda
    '#EAB308', // Amarelo âmbar
    '#EC4899', // Rosa forte
    '#6366F1', // Índigo
  ];

  return (
    <div className="space-y-4">
      {groupedTags.map(group => (
        <div key={group.type} role="group" aria-label={group.label} className="space-y-1.5">
          <p className="text-xs font-medium text-[#556478]">{group.label}</p>
          <div className="flex flex-wrap gap-2">
        {group.items.map(tag => (
          <Badge
            key={tag.id}
            className={cn(
              "cursor-pointer flex items-center gap-1.5 px-3 py-1.5 transition-shadow hover:shadow-md",
              selectedTags.includes(tag.id) && "ring-2 ring-[#4f46e5] ring-offset-1"
            )}
            style={selectedTags.includes(tag.id)
              ? { backgroundColor: tag.color, color: onTag(tag.color), borderColor: tagEdge(tag.color) }
              : { backgroundColor: tagTint(tag.color), color: tagInk(tag.color), borderColor: tagEdge(tag.color) }}
            role="button"
            tabIndex={0}
            aria-pressed={selectedTags.includes(tag.id)}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              handleTagToggle(tag.id);
            }}
            onClick={() => handleTagToggle(tag.id)}
          >
            {selectedTags.includes(tag.id) && (
              <Check className="w-3 h-3" />
            )}
            <span className="font-medium">{tag.name}</span>
          </Badge>
        ))}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline" 
          size="sm"
          className={cn(
            "flex items-center gap-1 h-8 transition-all duration-200 hover:shadow-sm",
            isDarkMode 
              ? "bg-gray-800/70 hover:bg-gray-700 border-gray-700" 
              : "bg-gray-100/80 hover:bg-gray-200 border-gray-200"
          )}
          onClick={() => setIsAddingTag(true)}
        >
          <Plus className="w-4 h-4" />
          <span className="text-xs font-medium">Adicionar Tag</span>
        </Button>
      </div>

      {isAddingTag && (
        <div 
          className={cn(
            "p-4 rounded-lg border shadow-md animate-in slide-in-from-top-2 fade-in-50",
            isDarkMode 
              ? "bg-gray-800/90 border-gray-700" 
              : "bg-gray-50/95 border-gray-200"
          )}
        >
          <div className="flex justify-between items-center mb-3">
            <h4 className="font-medium text-sm flex items-center gap-1.5">
              <Tag className="w-4 h-4" />
              Nova Tag
            </h4>
            <button 
              onClick={() => setIsAddingTag(false)}
              className={cn(
                "text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full",
                isDarkMode ? "hover:bg-gray-700" : "hover:bg-gray-200"
              )}
              aria-label="Fechar"
            >
              <X size={16} />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <Label htmlFor="tag-name" className="text-xs font-medium mb-1.5 block">
                Nome
              </Label>
              <Input
                id="tag-name"
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                className={cn(
                  "w-full py-1.5 text-sm",
                  isDarkMode 
                    ? "bg-gray-700/80 border-gray-600" 
                    : "bg-white border-gray-300"
                )}
                placeholder="Nome da tag"
                maxLength={40}
                aria-invalid={!!duplicate}
                aria-describedby={duplicate ? 'tag-name-dup' : undefined}
              />
              {duplicate && (
                <p id="tag-name-dup" role="alert" className="mt-1.5 text-xs text-[#b91c1c]">
                  Já existe uma tag chamada “{duplicate.name}” em {getTagTypeLabel(duplicate.type)}. Use outro nome.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="tag-color" className="text-xs font-medium mb-1.5 block">
                Cor
              </Label>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    id="tag-color"
                    type="color"
                    value={newTagColor}
                    onChange={(e) => setNewTagColor(e.target.value)}
                    className="w-20 h-8 p-0.5 rounded cursor-pointer border"
                  />
                  <div 
                    className="flex-1 rounded flex items-center justify-center text-xs font-medium"
                    style={{ 
                      backgroundColor: newTagColor,
                      color: onTag(newTagColor)
                    }}
                  >
                    Pré-visualização
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {colorPresets.map(color => (
                    <button 
                      key={color} 
                      type="button"
                      onClick={() => setNewTagColor(color)}
                      className={cn(
                        "w-6 h-6 rounded-full transition-all",
                        newTagColor === color ? "ring-2 ring-offset-1 scale-110" : ""
                      )}
                      style={{ backgroundColor: color }}
                      title={`Selecionar cor ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div>
              <Label htmlFor="tag-type" className="text-xs font-medium mb-1.5 block">
                Tipo
              </Label>
              <div className="relative">
                <select
                  id="tag-type"
                  value={newTagType}
                  onChange={(e) => setNewTagType(e.target.value as 'project' | 'context' | 'lifearea')}
                  className={cn(
                    "w-full py-1.5 px-3 appearance-none rounded-md border text-sm",
                    isDarkMode 
                      ? "bg-gray-700/80 border-gray-600" 
                      : "bg-white border-gray-300"
                  )}
                  style={{ paddingRight: '2.5rem' }}
                  aria-label="Tipo de tag"
                  title="Selecione o tipo da tag"
                >
                  <option value="project">Projeto</option>
                  <option value="context">Contexto</option>
                  <option value="lifearea">Área de Vida</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 pointer-events-none text-gray-400" />
              </div>
            </div>
            <Button
              onClick={handleAddTag}
              className={cn(
                "w-full py-1.5 mt-1 text-sm font-medium",
                newTagName.trim() && !duplicate
                  ? "bg-[#4f46e5] hover:bg-[#4338ca] text-white" 
                  : "bg-gray-500 text-gray-300 cursor-not-allowed opacity-50"
              )}
              disabled={!newTagName.trim() || !!duplicate}
            >
              Adicionar Tag
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TagSelector;
