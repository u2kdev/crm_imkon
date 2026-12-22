import { BadRequestException } from '@nestjs/common';
import { promises as fs } from 'fs';
import { resolve, sep } from 'path';

const MEDIA_REFERENCE = /^\/uploads\/chat\/([A-Za-z0-9-]+\.(jpe?g|png|webp|mp4))$/i;

export async function resolveUploadedMedia(
  mediaUrl: string,
  mediaType: 'photo' | 'video',
): Promise<string> {
  const match = MEDIA_REFERENCE.exec(mediaUrl || '');
  if (!match) {
    throw new BadRequestException(
      'Faqat upload-media orqali yuklangan fayldan foydalanish mumkin',
    );
  }

  const filename = match[1];
  const isVideo = filename.toLowerCase().endsWith('.mp4');
  if ((mediaType === 'video') !== isVideo) {
    throw new BadRequestException('Media turi va fayl formati mos emas');
  }

  const baseDirectory = resolve(process.cwd(), 'uploads', 'chat');
  try {
    const [realBase, realFile] = await Promise.all([
      fs.realpath(baseDirectory),
      fs.realpath(resolve(baseDirectory, filename)),
    ]);
    if (!realFile.startsWith(realBase + sep)) {
      throw new BadRequestException('Media fayl manzili ruxsat etilmagan');
    }
    if (!(await fs.stat(realFile)).isFile()) {
      throw new BadRequestException('Media fayl topilmadi');
    }
    return realFile;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException('Media fayl topilmadi');
  }
}
