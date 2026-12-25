import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Link de volta (ícone de 44px com nome acessível). */
  back?: { to: string; label: string };
  /** Controles à direita do título (botão principal, filtros). */
  actions?: React.ReactNode;
}

/** Cabeçalho único das telas internas: título em sentence-case, subtítulo curto opcional. */
export const PageHeader = ({ title, subtitle, back, actions }: PageHeaderProps) => (
  <div className="op-page-header">
    <div className="op-page-header-main">
      {back && (
        <Link to={back.to} aria-label={back.label} className="op-page-back">
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </Link>
      )}
      <div className="min-w-0">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="op-page-header-actions">{actions}</div>}
  </div>
);

export default PageHeader;
