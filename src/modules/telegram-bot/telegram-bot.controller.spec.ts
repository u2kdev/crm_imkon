import { TelegramBotController } from './telegram-bot.controller';
import { TelegramUserGuard } from './telegram-init-data.guard';

describe('TelegramBotController profile', () => {
  it('reads the Telegram id from validated initData, not from the query', async () => {
    const botService = {
      getUserProfile: jest.fn().mockResolvedValue({ firstName: 'Test' }),
    };
    const initDataService = {};
    const controller = new TelegramBotController(
      botService as any,
      initDataService as any,
    );

    const request = {
      telegramAuth: { telegramId: 9001, authDate: 1, user: {} },
      query: { tgId: '1' },
    };

    await controller.getProfile(request as any);

    expect(botService.getUserProfile).toHaveBeenCalledWith(9001);
  });

  it('is protected by TelegramUserGuard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      TelegramBotController.prototype.getProfile,
    ) as unknown[] | undefined;
    expect(guards).toContain(TelegramUserGuard);
  });
});
