import { TelegramBotService } from './telegram-bot.service';

describe('TelegramBotService profile photo URL', () => {
  it('returns only a local protected proxy path, never a Telegram file URL', async () => {
    const service = Object.create(TelegramBotService.prototype) as TelegramBotService;
    Object.assign(service, { bot: {} });

    const url = await service.getUserPhotoUrl(42);
    expect(url).toBe('/api/v1/bot/photo/42');
    expect(url).not.toContain('api.telegram.org');
    expect(url).not.toContain('token');
  });

  it('does not expose a photo URL when the bot is disabled', async () => {
    const service = Object.create(TelegramBotService.prototype) as TelegramBotService;
    Object.assign(service, { bot: null });
    await expect(service.getUserPhotoUrl(42)).resolves.toBeNull();
  });
});
