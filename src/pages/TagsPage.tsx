import React from 'react';
import TagManager from '../components/TagManager';
import { PageHeader } from '../components/PageHeader';

const TagsPage = () => (
  <div className="min-h-screen bg-transparent text-[#0f172a] font-sans pb-8 px-4 sm:px-6 md:px-8 relative">
    <div className="container mx-auto max-w-5xl">
      <PageHeader
        title="Tags"
        subtitle="Organize tarefas por projeto, contexto e área da vida."
        back={{ to: '/matrix', label: 'Voltar para a matriz' }}
      />
      <TagManager />
    </div>
  </div>
);

export default TagsPage;
