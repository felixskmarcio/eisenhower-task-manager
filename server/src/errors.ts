import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string = 'error',
  ) {
    super(message);
  }
}

export const notFound = (what = 'Recurso') => new HttpError(404, `${what} não encontrado`, 'not_found');

/** Permite handlers async no Express 4: rejeições viram next(err). */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({ error: tooBig ? 'too_large' : 'invalid_file', message: tooBig ? 'Imagem grande demais' : 'Arquivo inválido' });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'validation',
      message: 'Dados inválidos',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  // body-parser: JSON malformado ou corpo grande demais
  const status = (err as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({ error: status === 413 ? 'too_large' : 'bad_json', message: status === 413 ? 'Corpo da requisição grande demais' : 'JSON inválido' });
    return;
  }
  // Qualquer outra coisa é bug nosso: registra tudo no servidor, devolve pouco ao cliente.
  console.error(
    JSON.stringify({ level: 'error', msg: 'unhandled', method: req.method, path: req.path, err: (err as Error)?.message, stack: (err as Error)?.stack }),
  );
  res.status(500).json({ error: 'internal', message: 'Erro interno do servidor' });
};
