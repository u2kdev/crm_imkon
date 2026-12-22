import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { extname, join, resolve } from 'path';
import { from, Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

export type SafeUploadType =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'pdf'
  | 'doc'
  | 'docx'
  | 'xls'
  | 'xlsx'
  | 'mp4'
  | 'zip'
  | 'rar'
  | '7z';

interface UploadTypeDefinition {
  extensions: readonly string[];
  outputExtension: string;
  mimeType: string;
}

const UPLOAD_TYPES: Record<SafeUploadType, UploadTypeDefinition> = {
  jpeg: {
    extensions: ['.jpg', '.jpeg'],
    outputExtension: '.jpg',
    mimeType: 'image/jpeg',
  },
  png: {
    extensions: ['.png'],
    outputExtension: '.png',
    mimeType: 'image/png',
  },
  webp: {
    extensions: ['.webp'],
    outputExtension: '.webp',
    mimeType: 'image/webp',
  },
  pdf: {
    extensions: ['.pdf'],
    outputExtension: '.pdf',
    mimeType: 'application/pdf',
  },
  doc: {
    extensions: ['.doc'],
    outputExtension: '.doc',
    mimeType: 'application/msword',
  },
  docx: {
    extensions: ['.docx'],
    outputExtension: '.docx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  xls: {
    extensions: ['.xls'],
    outputExtension: '.xls',
    mimeType: 'application/vnd.ms-excel',
  },
  xlsx: {
    extensions: ['.xlsx'],
    outputExtension: '.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  mp4: {
    extensions: ['.mp4'],
    outputExtension: '.mp4',
    mimeType: 'video/mp4',
  },
  zip: {
    extensions: ['.zip'],
    outputExtension: '.zip',
    mimeType: 'application/zip',
  },
  rar: {
    extensions: ['.rar'],
    outputExtension: '.rar',
    mimeType: 'application/vnd.rar',
  },
  '7z': {
    extensions: ['.7z'],
    outputExtension: '.7z',
    mimeType: 'application/x-7z-compressed',
  },
};

export const SAFE_UPLOAD_PROFILES = {
  images: ['jpeg', 'png', 'webp'],
  checks: ['jpeg', 'png', 'webp', 'pdf'],
  documents: ['jpeg', 'png', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx'],
  media: ['jpeg', 'png', 'webp', 'mp4'],
  archives: ['zip', 'rar', '7z'],
} as const satisfies Record<string, readonly SafeUploadType[]>;

export interface SafeUploadOptions {
  destination: string;
  allowedTypes: readonly SafeUploadType[];
  maxSize: number;
  required?: boolean;
  prefix?: string;
}

function startsWithBytes(buffer: Buffer, bytes: readonly number[]): boolean {
  return (
    buffer.length >= bytes.length &&
    bytes.every((value, index) => buffer[index] === value)
  );
}

function containsUtf16Le(buffer: Buffer, value: string): boolean {
  return buffer.includes(Buffer.from(value, 'utf16le'));
}

function matchesSignature(type: SafeUploadType, buffer: Buffer): boolean {
  switch (type) {
    case 'jpeg':
      return startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
    case 'png':
      return startsWithBytes(buffer, [
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]);
    case 'webp':
      return (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    case 'pdf':
      return buffer.toString('ascii', 0, 5) === '%PDF-';
    case 'doc':
      return (
        startsWithBytes(buffer, [
          0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
        ]) && containsUtf16Le(buffer, 'WordDocument')
      );
    case 'xls':
      return (
        startsWithBytes(buffer, [
          0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
        ]) &&
        (containsUtf16Le(buffer, 'Workbook') ||
          containsUtf16Le(buffer, 'Book'))
      );
    case 'docx': {
      if (!startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04])) return false;
      const contents = buffer.toString('latin1');
      return (
        contents.includes('[Content_Types].xml') &&
        contents.includes('word/document.xml')
      );
    }
    case 'xlsx': {
      if (!startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04])) return false;
      const contents = buffer.toString('latin1');
      return (
        contents.includes('[Content_Types].xml') &&
        contents.includes('xl/workbook.xml')
      );
    }
    case 'mp4': {
      if (buffer.length < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') {
        return false;
      }
      const brand = buffer.toString('ascii', 8, 12);
      return ['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1'].includes(
        brand,
      );
    }
    case 'zip':
      return (
        startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(buffer, [0x50, 0x4b, 0x05, 0x06]) ||
        startsWithBytes(buffer, [0x50, 0x4b, 0x07, 0x08])
      );
    case 'rar':
      return (
        startsWithBytes(buffer, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]) ||
        startsWithBytes(buffer, [
          0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00,
        ])
      );
    case '7z':
      return startsWithBytes(buffer, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);
  }
}

/**
 * Validates both the claimed extension and the actual file signature.
 * The returned type is the only source for the stored extension and MIME type.
 */
export function detectSafeUploadType(
  buffer: Buffer,
  originalName: string,
  allowedTypes: readonly SafeUploadType[],
): SafeUploadType | null {
  if (!buffer.length) return null;
  const claimedExtension = extname(originalName).toLowerCase();

  for (const type of allowedTypes) {
    const definition = UPLOAD_TYPES[type];
    if (!definition.extensions.includes(claimedExtension)) continue;
    if (matchesSignature(type, buffer)) return type;
  }
  return null;
}

function collectFiles(request: {
  file?: Express.Multer.File;
  files?:
    | Express.Multer.File[]
    | Record<string, Express.Multer.File[] | undefined>;
}): Express.Multer.File[] {
  if (request.file) return [request.file];
  if (Array.isArray(request.files)) return request.files;
  if (request.files && typeof request.files === 'object') {
    return Object.values(request.files).flatMap((files) => files || []);
  }
  return [];
}

/**
 * Multer must use memoryStorage immediately before this interceptor.
 * Files are written to their public destination only after validation.
 */
@Injectable()
export class SafeUploadInterceptor implements NestInterceptor {
  constructor(private readonly options: SafeUploadOptions) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<{
      file?: Express.Multer.File;
      files?:
        | Express.Multer.File[]
        | Record<string, Express.Multer.File[] | undefined>;
    }>();
    const files = collectFiles(request);

    if (!files.length) {
      if (this.options.required) {
        throw new BadRequestException('Fayl yuklanmadi');
      }
      return next.handle();
    }

    const destination = resolve(this.options.destination);
    const writtenPaths: string[] = [];

    try {
      await fs.mkdir(destination, { recursive: true });

      for (const file of files) {
        if (!Buffer.isBuffer(file.buffer) || !file.buffer.length) {
          throw new BadRequestException('Fayl bo\'sh yoki noto\'g\'ri yuklangan');
        }
        if (file.buffer.length > this.options.maxSize) {
          throw new BadRequestException('Fayl hajmi ruxsat etilgan chegaradan oshdi');
        }

        const type = detectSafeUploadType(
          file.buffer,
          file.originalname || '',
          this.options.allowedTypes,
        );
        if (!type) {
          throw new BadRequestException(
            'Fayl turi yoki ichki formati ruxsat etilmagan',
          );
        }

        const definition = UPLOAD_TYPES[type];
        const filename = `${this.options.prefix || 'file'}-${randomUUID()}${definition.outputExtension}`;
        const filePath = join(destination, filename);
        await fs.writeFile(filePath, file.buffer, {
          flag: 'wx',
          mode: 0o600,
        });
        writtenPaths.push(filePath);

        file.destination = destination;
        file.filename = filename;
        file.path = filePath;
        file.mimetype = definition.mimeType;
        file.size = file.buffer.length;
      }
    } catch (error) {
      await Promise.all(
        writtenPaths.map((filePath) => fs.unlink(filePath).catch(() => undefined)),
      );
      throw error;
    }

    return next.handle().pipe(
      catchError((error) =>
        from(
          Promise.all(
            writtenPaths.map((filePath) =>
              fs.unlink(filePath).catch(() => undefined),
            ),
          ),
        ).pipe(switchMap(() => throwError(() => error))),
      ),
    );
  }
}
