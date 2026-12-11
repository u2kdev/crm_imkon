import { Controller, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TelegramBackupService } from './telegram-backup.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/constants/roles.constant';

@ApiTags('Telegram Backup')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('telegram-backup')
export class TelegramBackupController {
  constructor(private readonly backupService: TelegramBackupService) {}

  @Post('run')
  @Roles(Role.CEO, Role.ROP)
  @ApiOperation({ summary: 'Backupni qo\'lda ishga tushirish' })
  async runBackup() {
    await this.backupService.runFullBackup();
    return { message: 'Backup yuborildi!' };
  }
}
