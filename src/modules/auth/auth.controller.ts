import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  SAFE_UPLOAD_PROFILES,
  SafeUploadInterceptor,
} from '../../common/interceptors/safe-upload.interceptor';
import { AuthService } from './auth.service';
import {
  LoginDto,
  RefreshTokenDto,
  ChangePasswordDto,
  UserPanelLoginDto,
  TelegramLoginDto,
  UpdateProfileDto,
} from './dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/constants/roles.constant';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getRealIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'] as string;
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    const realIp = req.headers['x-real-ip'] as string;
    if (realIp) return realIp;
    return (req.ip || '').replace(/^::ffff:/, '');
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tizimga kirish' })
  @ApiResponse({ status: 200, description: 'Muvaffaqiyatli login' })
  @ApiResponse({ status: 401, description: "Email yoki parol noto'g'ri" })
  async login(@Body() loginDto: LoginDto, @Req() req: Request) {
    const ipAddress = this.getRealIp(req);
    const deviceInfo = req.headers['user-agent'] as string;
    return this.authService.login(loginDto, ipAddress, deviceInfo);
  }

  @Public()
  @Post('telegram-login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Telegram Mini App orqali xodim kirishi' })
  @ApiResponse({ status: 200, description: 'Muvaffaqiyatli login' })
  @ApiResponse({ status: 401, description: 'Telegram initData yaroqsiz' })
  @ApiResponse({ status: 403, description: 'Telegram xodimga ulanmagan' })
  async telegramLogin(@Body() dto: TelegramLoginDto, @Req() req: Request) {
    const ipAddress = this.getRealIp(req);
    const deviceInfo = req.headers['user-agent'] as string;
    return this.authService.telegramLogin(dto, ipAddress, deviceInfo);
  }

  @UseGuards(JwtAuthGuard)
  @Roles(Role.CEO, Role.ADMIN, Role.ROP, Role.OPERATOR)
  @Get('telegram/link')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Telegram ulanish holati' })
  async getTelegramLink(@CurrentUser('id') userId: string) {
    return this.authService.getTelegramLinkStatus(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Roles(Role.CEO, Role.ADMIN, Role.ROP, Role.OPERATOR)
  @Post('telegram/link-code')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Telegram ulash uchun bir martalik kod yaratish' })
  async createTelegramLinkCode(@CurrentUser('id') userId: string) {
    return this.authService.createTelegramLinkCode(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Roles(Role.CEO, Role.ADMIN, Role.ROP)
  @Post('telegram/invite/:userId')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xodim uchun bir martalik Telegram taklif havolasini yaratish',
  })
  async createTelegramInvite(
    @CurrentUser('id') requesterId: string,
    @CurrentUser('role') requesterRole: Role,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    return this.authService.createTelegramInvite(
      requesterId,
      requesterRole,
      userId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Roles(Role.CEO, Role.ADMIN, Role.ROP, Role.OPERATOR)
  @Delete('telegram/link')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Telegram ulanishini uzish' })
  async unlinkTelegram(@CurrentUser('id') userId: string) {
    return this.authService.unlinkTelegram(userId);
  }

  @Public()
  @Post('user-panel-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Foydalanuvchi paneli orqali kirish' })
  @ApiResponse({ status: 200, description: 'Muvaffaqiyatli login' })
  @ApiResponse({ status: 401, description: "Login yoki parol noto'g'ri" })
  async userPanelLogin(@Body() dto: UserPanelLoginDto, @Req() req: Request) {
    const ipAddress = this.getRealIp(req);
    const deviceInfo = req.headers['user-agent'] as string;
    return this.authService.userPanelLogin(dto, ipAddress, deviceInfo);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tokenni yangilash' })
  @ApiResponse({ status: 200, description: 'Token yangilandi' })
  @ApiResponse({ status: 401, description: 'Refresh token yaroqsiz' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    const ipAddress = this.getRealIp(req);
    const deviceInfo = req.headers['user-agent'] as string;
    return this.authService.refreshTokens(
      dto.refreshToken,
      ipAddress,
      deviceInfo,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Joriy foydalanuvchi profilini olish' })
  @ApiResponse({ status: 200, description: "Profil ma'lumotlari" })
  async getProfile(@CurrentUser('id') userId: string) {
    return this.authService.getProfile(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('profile')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Profilni yangilash' })
  @ApiResponse({ status: 200, description: 'Profil yangilandi' })
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tizimdan chiqish' })
  @ApiResponse({ status: 200, description: 'Muvaffaqiyatli logout' })
  async logout(
    @CurrentUser('id') userId: string,
    @Body() dto: RefreshTokenDto,
  ) {
    return this.authService.logout(userId, dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: "Parolni o'zgartirish" })
  @ApiResponse({ status: 200, description: "Parol o'zgartirildi" })
  @ApiResponse({ status: 400, description: "Joriy parol noto'g'ri" })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('avatar')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Avatar yuklash' })
  @ApiResponse({ status: 200, description: 'Avatar yangilandi' })
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
    new SafeUploadInterceptor({
      destination: './uploads/avatars',
      allowedTypes: SAFE_UPLOAD_PROFILES.images,
      maxSize: 5 * 1024 * 1024,
      required: true,
      prefix: 'avatar',
    }),
  )
  async uploadAvatar(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.authService.uploadAvatar(userId, file);
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Faol sessiyalarni olish' })
  @ApiResponse({ status: 200, description: 'Sessiyalar ro\'yxati' })
  async getActiveSessions(
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    // Stage 7.3: the access token carries the refresh-token record id (`sid`)
    // so the current device can be flagged in the sessions list.
    const sessionId =
      ((req as any).user?.sessionId as string | null | undefined) || undefined;
    return this.authService.getActiveSessions(userId, sessionId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Bitta sessiyani tugatish' })
  @ApiResponse({ status: 200, description: 'Sessiya tugatildi' })
  async revokeSession(
    @CurrentUser('id') userId: string,
    @Param('id') sessionId: string,
  ) {
    return this.authService.revokeSession(userId, sessionId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Barcha sessiyalarni tugatish' })
  @ApiResponse({ status: 200, description: 'Barcha sessiyalar tugatildi' })
  async revokeAllSessions(
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    const sessionId =
      ((req as any).user?.sessionId as string | null | undefined) || undefined;
    return this.authService.revokeAllSessions(userId, sessionId);
  }
}
