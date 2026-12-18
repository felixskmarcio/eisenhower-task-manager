import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from './errors.js';

/**
 * Upload de foto de perfil (fase 4): o cliente manda o arquivo (multipart), não mais uma
 * data URL em base64 dentro do JSON. O arquivo é reprocessado com sharp antes de salvar:
 * isso valida que é mesmo uma imagem (sharp recusa qualquer coisa que não decodifique),
 * remove metadados (EXIF pode conter localização), e redimensiona para um tamanho previsível.
 *
 * A pasta de uploads é servida publicamente em /uploads (ver app.ts): fotos de perfil não
 * são dado sensível, e é assim que a maioria dos apps trata avatar. O nome do arquivo é um
 * UUID aleatório, então não dá para listar ou adivinhar a foto de outra pessoa.
 */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // antes do reprocessamento; sharp recusa decodificar mais que isto
const OUTPUT_SIZE = 512; // pixels, quadrado

export const PHOTOS_SUBDIR = 'photos';

export function photosDir(uploadsDir: string): string {
  return path.join(uploadsDir, PHOTOS_SUBDIR);
}

export async function ensureUploadsDir(uploadsDir: string): Promise<void> {
  await mkdir(photosDir(uploadsDir), { recursive: true });
}

export const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    // Checagem rápida pelo cabeçalho declarado; a validação de verdade é o sharp decodificar
    // os bytes de fato, que roda depois (um cliente pode mentir o mimetype).
    if (!file.mimetype.startsWith('image/')) return cb(new HttpError(415, 'Envie uma imagem', 'invalid_file'));
    cb(null, true);
  },
});

/** Decodifica, redimensiona e recodifica em webp. Lança HttpError 415 se não for uma imagem de verdade. */
export async function processPhoto(buffer: Buffer): Promise<Buffer> {
  try {
    return await sharp(buffer)
      .rotate() // aplica a orientação EXIF antes de descartar os metadados
      .resize(OUTPUT_SIZE, OUTPUT_SIZE, { fit: 'cover' })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new HttpError(415, 'Arquivo não é uma imagem válida', 'invalid_file');
  }
}

/** Salva o buffer já processado e devolve o caminho público (para guardar em profiles.foto_url). */
export async function savePhoto(uploadsDir: string, buffer: Buffer): Promise<string> {
  await ensureUploadsDir(uploadsDir);
  const filename = `${randomUUID()}.webp`;
  await writeFile(path.join(photosDir(uploadsDir), filename), buffer);
  return `/uploads/${PHOTOS_SUBDIR}/${filename}`;
}

/** Apaga o arquivo de uma foto antiga. Só mexe em arquivos dentro de uploads/photos (nunca um caminho externo). */
export async function deletePhotoFile(uploadsDir: string, publicPath: string | null | undefined): Promise<void> {
  if (!publicPath) return;
  const prefix = `/uploads/${PHOTOS_SUBDIR}/`;
  if (!publicPath.startsWith(prefix)) return; // foto antiga de outro formato (data URL) ou de outra fonte: nada a apagar em disco
  const filename = publicPath.slice(prefix.length);
  if (!/^[a-f0-9-]{36}\.webp$/.test(filename)) return; // só apaga nomes que nós mesmos geramos
  await unlink(path.join(photosDir(uploadsDir), filename)).catch(() => undefined);
}
