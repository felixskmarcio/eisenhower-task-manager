/**
 * Sistema de registro e gerenciamento de erros
 * 
 * Esta biblioteca fornece funções para registrar, formatar e analisar erros
 * em toda a aplicação, permitindo uma experiência unificada de tratamento de erros.
 */

// Tipos de erros
export enum ErrorType {
  API = 'api_error',
  NETWORK = 'network_error',
  VALIDATION = 'validation_error',
  AUTH = 'authentication_error',
  DATABASE = 'database_error',
  UNKNOWN = 'unknown_error'
}

// Interface para erros estruturados
export interface ErrorDetails {
  type: ErrorType;
  code?: string;
  message: string;
  details?: Record<string, unknown>;
  stack?: string;
  timestamp: string;
  context?: {
    component?: string;
    action?: string;
    userId?: string;
    [key: string]: unknown;
  };
}

/**
 * Registra um erro no sistema
 */
export function logError(error: Error | string, options: {
  type?: ErrorType;
  code?: string;
  details?: Record<string, unknown>;
  context?: Record<string, unknown>;
}): ErrorDetails {
  const errorType = options.type || ErrorType.UNKNOWN;
  
  // Formatar o erro
  const errorDetails: ErrorDetails = {
    type: errorType,
    code: options.code,
    message: typeof error === 'string' ? error : error.message,
    stack: typeof error === 'string' ? undefined : error.stack,
    details: options.details,
    timestamp: new Date().toISOString(),
    context: options.context
  };
  
  // Log no console
  console.error(`[${errorType}]${options.code ? ` [${options.code}]` : ''} ${errorDetails.message}`);
  if (errorDetails.stack) {
    console.error(errorDetails.stack);
  }
  
  // Opcionalmente, enviar para um serviço de log externo
  if (process.env.NODE_ENV === 'production') {
    // sendToLogService(errorDetails);
  }
  
  return errorDetails;
}

export default {
  logError,
  ErrorType
};
