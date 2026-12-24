import { apiRequest } from './apiClient';
import type { Tag } from '../contexts/TagContext';

interface TagLibrary {
  initialized: boolean;
  items: Tag[];
}

export const fetchTags = () => apiRequest<TagLibrary>('GET', '/api/tags');
export const initTags = (items: Tag[]) => apiRequest<TagLibrary>('POST', '/api/tags/init', { items });
export const saveTag = ({ id, name, color, type }: Tag) =>
  apiRequest<Tag>('PUT', `/api/tags/${encodeURIComponent(id)}`, { name, color, type });
export const removeTag = (id: string) => apiRequest<void>('DELETE', `/api/tags/${encodeURIComponent(id)}`);
