import { BadRequestException } from '@nestjs/common';
import { resolveUploadedMedia } from './uploaded-media.util';

describe('resolveUploadedMedia', () => {
  it.each([
    ['https://example.invalid/image.jpg', 'photo'],
    ['/tmp/example.jpg', 'photo'],
    ['/uploads/documents/example.jpg', 'photo'],
    ['/uploads/chat/..%2Fexample.jpg', 'photo'],
  ] as const)('rejects an untrusted media reference: %s', async (url, type) => {
    await expect(resolveUploadedMedia(url, type)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a photo reference used as video', async () => {
    await expect(
      resolveUploadedMedia('/uploads/chat/media-example.jpg', 'video'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
