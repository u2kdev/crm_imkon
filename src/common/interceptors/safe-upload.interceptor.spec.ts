import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { lastValueFrom, of, throwError } from 'rxjs';
import {
  detectSafeUploadType,
  SafeUploadInterceptor,
  SAFE_UPLOAD_PROFILES,
} from './safe-upload.interceptor';

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const PDF = Buffer.from('%PDF-1.7\n', 'ascii');

describe('detectSafeUploadType', () => {
  it.each([
    ['avatar.png', PNG, 'png'],
    ['avatar.jpg', JPEG, 'jpeg'],
    ['check.pdf', PDF, 'pdf'],
  ] as const)('accepts a valid %s signature', (name, buffer, expected) => {
    expect(
      detectSafeUploadType(buffer, name, SAFE_UPLOAD_PROFILES.checks),
    ).toBe(expected);
  });

  it('rejects HTML renamed as PNG', () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    expect(
      detectSafeUploadType(html, 'avatar.png', SAFE_UPLOAD_PROFILES.images),
    ).toBeNull();
  });

  it('rejects SVG regardless of the supplied MIME type', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(
      detectSafeUploadType(svg, 'avatar.svg', SAFE_UPLOAD_PROFILES.images),
    ).toBeNull();
  });

  it('rejects a valid image with a disallowed extension', () => {
    expect(
      detectSafeUploadType(PNG, 'payload.html', SAFE_UPLOAD_PROFILES.images),
    ).toBeNull();
  });

  it('does not accept an arbitrary ZIP as DOCX', () => {
    const zip = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('not-an-office-document'),
    ]);
    expect(
      detectSafeUploadType(zip, 'document.docx', ['docx']),
    ).toBeNull();
  });

  it('requires the OOXML document structure', () => {
    const docx = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('[Content_Types].xml word/document.xml', 'latin1'),
    ]);
    expect(detectSafeUploadType(docx, 'document.docx', ['docx'])).toBe('docx');
  });

  it('does not treat every ftyp container as MP4 video', () => {
    const heic = Buffer.from('....ftypheic', 'ascii');
    expect(detectSafeUploadType(heic, 'video.mp4', ['mp4'])).toBeNull();
  });
});

describe('SafeUploadInterceptor', () => {
  let destination: string;

  beforeEach(async () => {
    destination = await fs.mkdtemp(join(tmpdir(), 'crm-safe-upload-'));
  });

  afterEach(async () => {
    await fs.rm(destination, { recursive: true, force: true });
  });

  function createContext(file: Express.Multer.File) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ file }),
      }),
    } as any;
  }

  function pngFile(): Express.Multer.File {
    return {
      originalname: 'avatar.png',
      buffer: PNG,
      mimetype: 'image/png',
      size: PNG.length,
    } as Express.Multer.File;
  }

  it('writes a validated file with a generated name and detected MIME type', async () => {
    const interceptor = new SafeUploadInterceptor({
      destination,
      allowedTypes: SAFE_UPLOAD_PROFILES.images,
      maxSize: 1024,
      required: true,
    });
    const file = pngFile();
    const result = await interceptor.intercept(createContext(file), {
      handle: () => of({ success: true }),
    });
    await lastValueFrom(result);

    expect(file.filename).toMatch(/^file-[a-f0-9-]+\.png$/);
    expect(file.mimetype).toBe('image/png');
    expect(file.path).toBe(join(destination, file.filename));
    await expect(fs.readFile(file.path)).resolves.toEqual(PNG);
  });

  it('deletes the new file when downstream business validation fails', async () => {
    const interceptor = new SafeUploadInterceptor({
      destination,
      allowedTypes: SAFE_UPLOAD_PROFILES.images,
      maxSize: 1024,
      required: true,
    });
    const file = pngFile();
    const result = await interceptor.intercept(createContext(file), {
      handle: () => throwError(() => new Error('ownership denied')),
    });

    await expect(lastValueFrom(result)).rejects.toThrow('ownership denied');
    await expect(fs.readdir(destination)).resolves.toEqual([]);
  });
});
