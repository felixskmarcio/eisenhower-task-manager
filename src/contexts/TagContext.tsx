import React, { createContext, useState, useContext, useEffect, useRef, useCallback, ReactNode } from 'react';
import NotificationService from '../services/NotificationService';
import { useAuth } from './AuthContext';
import { fetchTags, initTags, removeTag, saveTag } from '../services/tagApi';
import { toast } from '@/hooks/use-toast';

// Define the Tag interface
export interface Tag {
  id: string;
  name: string;
  color: string;
  type: 'project' | 'context' | 'lifearea'; // Type of tag for filtering purposes
}

// Define the context interface
interface TagContextType {
  tags: Tag[];
  addTag: (tag: Omit<Tag, 'id'>) => void;
  updateTag: (tag: Tag) => void;
  deleteTag: (id: string) => void;
  getTagById: (id: string) => Tag | undefined;
  getTagsByType: (type: Tag['type']) => Tag[];
}

// Create the context with a default value
const TagContext = createContext<TagContextType | undefined>(undefined);

// Define props for the provider component
interface TagProviderProps {
  children: ReactNode;
}

const DEFAULT_TAGS: Tag[] = [
  { id: '1', name: 'Trabalho', color: '#ff79c6', type: 'project' },
  { id: '2', name: 'Pessoal', color: '#8be9fd', type: 'project' },
  { id: '3', name: 'Casa', color: '#f1fa8c', type: 'context' },
  { id: '4', name: 'Escritório', color: '#bd93f9', type: 'context' },
  { id: '5', name: 'Saúde', color: '#50fa7b', type: 'lifearea' },
  { id: '6', name: 'Finanças', color: '#ff5555', type: 'lifearea' },
];

// Nomes em inglês das versões anteriores, por id das tags padrão. Só troca quem nunca foi renomeada.
const OLD_DEFAULT_NAMES: Record<string, string> = {
  '1': 'Work', '2': 'Personal', '3': 'Home', '4': 'Office', '5': 'Health', '6': 'Finance',
};

// Antes as tags ficavam só aqui, sem dono. O primeiro login leva para a conta e apaga a chave.
const LEGACY_KEY = 'tags';
const cacheKey = (userId: string) => `tags:${userId}`;

/** Lê uma lista salva no navegador, descartando o que o servidor recusaria. */
function readStored(key: string): Tag[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!Array.isArray(parsed)) return null;
    const seen = new Set<string>();
    return parsed.flatMap((raw): Tag[] => {
      const id = String(raw?.id ?? '').slice(0, 64);
      let name = String(raw?.name ?? '').trim().slice(0, 40);
      if (!id || !name || seen.has(id)) return [];
      seen.add(id);
      if (name === OLD_DEFAULT_NAMES[id]) name = DEFAULT_TAGS.find(t => t.id === id)!.name;
      const color = /^#[0-9a-fA-F]{6}$/.test(raw.color) ? raw.color : '#8b5cf6';
      const type = ['project', 'context', 'lifearea'].includes(raw.type) ? raw.type : 'project';
      return [{ id, name, color, type }];
    }).slice(0, 200);
  } catch {
    console.warn('Tags salvas neste navegador estão ilegíveis; foram ignoradas.');
    return null;
  }
}

function writeCache(userId: string, tags: Tag[]) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(tags));
  } catch {
    // armazenamento cheio ou bloqueado: a cópia local é só um atalho
  }
}

/** Busca as tags da conta, semeando na primeira vez e trazendo o que só existia neste navegador. */
async function loadLibrary(): Promise<Tag[]> {
  let library = await fetchTags();
  const legacy = readStored(LEGACY_KEY);
  if (!library.initialized) {
    library = await initTags(legacy ?? DEFAULT_TAGS);
  }
  if (legacy) {
    // Conta já iniciada em outro aparelho: só sobem as criadas pelo usuário, para não
    // ressuscitar uma tag padrão que foi apagada lá.
    const known = new Set(library.items.map(t => t.id));
    const missing = legacy.filter(t => !known.has(t.id) && !OLD_DEFAULT_NAMES[t.id]);
    for (const tag of missing) await saveTag(tag);
    library.items = [...library.items, ...missing];
    // Guarda uma cópia do que havia antes, para poder recuperar se o servidor perder os dados.
    localStorage.setItem(`${LEGACY_KEY}-backup`, localStorage.getItem(LEGACY_KEY) ?? '');
    localStorage.removeItem(LEGACY_KEY);
  }
  return library.items;
}

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// Create a provider component
export const TagProvider: React.FC<TagProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [tags, setTags] = useState<Tag[]>([]);
  // Fila única: leituras e gravações vão ao servidor uma de cada vez, na ordem em que foram pedidas.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const writes = useRef(0);
  const owner = useRef<string | null>(userId);
  owner.current = userId;

  const enqueue = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(job);
    queue.current = result.catch(() => undefined);
    return result;
  }, []);

  const reload = useCallback(() => {
    if (!userId) return;
    const seen = writes.current;
    void enqueue(async () => {
      if (owner.current !== userId) return;
      const items = await loadLibrary();
      if (owner.current !== userId) return;
      // Houve edição enquanto a lista vinha: ela está velha. Busca de novo, depois das gravações.
      if (writes.current !== seen) return reload();
      writeCache(userId, items);
      setTags(items);
    }).catch(err => {
      // Sem servidor: fica a cópia já na tela. A próxima volta à aba tenta de novo.
      console.warn('Não foi possível carregar as tags:', err);
    });
  }, [userId, enqueue]);

  useEffect(() => {
    setTags(userId ? readStored(cacheKey(userId)) ?? readStored(LEGACY_KEY) ?? [] : []);
    reload();
    window.addEventListener('focus', reload);
    window.addEventListener('online', reload);
    return () => {
      window.removeEventListener('focus', reload);
      window.removeEventListener('online', reload);
    };
  }, [userId, reload]);

  useEffect(() => {
    NotificationService.sendNotification({ type: 'tags_updated', message: 'Tags have been updated', data: tags });
  }, [tags]);

  /** Mostra a mudança na hora; se o servidor recusar, desfaz só essa mudança e avisa. */
  const persist = (apply: (list: Tag[]) => Tag[], revert: (list: Tag[]) => Tag[], send: () => Promise<unknown>) => {
    if (!userId) return;
    const commit = (change: (list: Tag[]) => Tag[]) => setTags(list => {
      const next = change(list);
      writeCache(userId, next);
      return next;
    });
    writes.current += 1;
    commit(apply);
    void enqueue(send).catch((err: unknown) => {
      if (owner.current !== userId) return;
      commit(revert);
      toast({
        title: 'Não foi possível salvar a tag',
        description: `${err instanceof Error ? err.message : 'Erro inesperado.'} A alteração foi desfeita.`,
        variant: 'destructive',
      });
    });
  };

  // Add a new tag
  const addTag = (tag: Omit<Tag, 'id'>) => {
    const newTag: Tag = { ...tag, id: newId() };
    persist(list => [...list, newTag], list => list.filter(t => t.id !== newTag.id), () => saveTag(newTag));
    NotificationService.sendNotification({ type: 'tag_added', message: 'New tag added', data: newTag });
  };

  // Update an existing tag
  const updateTag = (updatedTag: Tag) => {
    const before = tags.find(t => t.id === updatedTag.id);
    if (!before) return;
    persist(
      list => list.map(t => (t.id === updatedTag.id ? updatedTag : t)),
      list => list.map(t => (t.id === before.id ? before : t)),
      () => saveTag(updatedTag),
    );
    NotificationService.sendNotification({ type: 'tag_updated', message: 'Tag updated', data: updatedTag });
  };

  // Delete a tag
  const deleteTag = (id: string) => {
    const index = tags.findIndex(t => t.id === id);
    if (index < 0) return;
    const removed = tags[index];
    persist(
      list => list.filter(t => t.id !== id),
      list => (list.some(t => t.id === id) ? list : [...list.slice(0, index), removed, ...list.slice(index)]),
      () => removeTag(id),
    );
    NotificationService.sendNotification({ type: 'tag_deleted', message: 'Tag deleted', data: { id } });
  };

  // Get a tag by ID
  const getTagById = (id: string) => {
    return tags.find(tag => tag.id === id);
  };

  // Get tags by type
  const getTagsByType = (type: Tag['type']) => {
    return tags.filter(tag => tag.type === type);
  };

  // Create the context value object
  const contextValue: TagContextType = {
    tags,
    addTag,
    updateTag,
    deleteTag,
    getTagById,
    getTagsByType,
  };

  return (
    <TagContext.Provider value={contextValue}>
      {children}
    </TagContext.Provider>
  );
};

// Custom hook to use the tag context
export const useTags = () => {
  const context = useContext(TagContext);
  if (context === undefined) {
    throw new Error('useTags must be used within a TagProvider');
  }
  return context;
};
