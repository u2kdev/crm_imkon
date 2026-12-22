import {
  Controller,
  Get,
  Param,
  Res,
  Req,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { promises as fs } from 'fs';
import { join, resolve, basename, extname } from 'path';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/constants/roles.constant';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IUser } from '../../common/interfaces/user.interface';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lead } from '../core/leads/entities/lead.entity';
import { UserPanel } from '../user-panel/entities/user-panel.entity';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { User } from '../core/users/entities/user.entity';

@Controller('files')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FilesController {
  constructor(
    @InjectRepository(Lead)
    private readonly leadRepo: Repository<Lead>,
    @InjectRepository(UserPanel)
    private readonly userPanelRepo: Repository<UserPanel>,
    @InjectRepository(CallRecord)
    private readonly callRecordRepo: Repository<CallRecord>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private readonly uploadsRoot = resolve(__dirname, '..', '..', '..', 'uploads');

  private async sendFile(res: Response, filePath: string, filename?: string): Promise<void> {
    try {
      await fs.access(filePath);
    } catch {
      throw new NotFoundException('Файл не найден');
    }

    const stats = await fs.stat(filePath);
    if (!stats.isFile()) {
      throw new NotFoundException('Файл не найден');
    }

    // Security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'none'; object-src 'none'");

    // Force download for non-media files
    const mediaExts = /\.(jpe?g|png|webp|mp4)$/i;
    const ext = extname(filePath).toLowerCase();
    if (!mediaExts.test(ext)) {
      res.setHeader('Content-Disposition', `attachment; filename="${filename || basename(filePath)}"`);
    }

    res.sendFile(filePath, { headers: { 'Content-Length': stats.size } });
  }

  private resolveAndValidate(relativePath: string): string {
    // Normalize the path to prevent directory traversal
    const normalized = basename(relativePath);
    const fullPath = resolve(this.uploadsRoot, relativePath);

    // Ensure the resolved path is within uploads directory
    if (!fullPath.startsWith(this.uploadsRoot)) {
      throw new ForbiddenException('Доступ запрещен');
    }

    return fullPath;
  }

  // Lead documents: /files/leads/:leadId/documents/:filename
  @Get('leads/:leadId/documents/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO)
  async getLeadDocument(
    @Param('leadId') leadId: string,
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    // Check lead ownership/access
    const lead = await this.leadRepo.findOne({ where: { id: leadId }, select: ['id', 'operatorId', 'adminId'] });
    if (!lead) {
      throw new NotFoundException('Лид не найден');
    }

    // Check permissions
    const hasAccess =
      user.role === Role.CEO ||
      user.role === Role.ROP ||
      (user.role === Role.ADMIN && lead.adminId === user.id) ||
      (user.role === Role.OPERATOR && lead.operatorId === user.id);

    if (!hasAccess) {
      throw new ForbiddenException('Нет доступа к документу этого лида');
    }

    const filePath = this.resolveAndValidate(join('documents', leadId, filename));
    return this.sendFile(res, filePath, filename);
  }

  // Lead checks: /files/leads/:leadId/checks/:filename
  @Get('leads/:leadId/checks/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO)
  async getLeadCheck(
    @Param('leadId') leadId: string,
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    const lead = await this.leadRepo.findOne({ where: { id: leadId }, select: ['id', 'operatorId', 'adminId'] });
    if (!lead) {
      throw new NotFoundException('Лид не найден');
    }

    const hasAccess =
      user.role === Role.CEO ||
      user.role === Role.ROP ||
      (user.role === Role.ADMIN && lead.adminId === user.id) ||
      (user.role === Role.OPERATOR && lead.operatorId === user.id);

    if (!hasAccess) {
      throw new ForbiddenException('Нет доступа к чеку этого лида');
    }

    const filePath = this.resolveAndValidate(join('checks', leadId, filename));
    return this.sendFile(res, filePath, filename);
  }

  // Lead status images: /files/leads/:leadId/status-images/:filename
  @Get('leads/:leadId/status-images/:filename')
  @Roles(Role.ADMIN, Role.CEO)
  async getLeadStatusImage(
    @Param('leadId') leadId: string,
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    const lead = await this.leadRepo.findOne({ where: { id: leadId }, select: ['id', 'adminId'] });
    if (!lead) {
      throw new NotFoundException('Лид не найден');
    }

    const hasAccess = user.role === Role.CEO || (user.role === Role.ADMIN && lead.adminId === user.id);
    if (!hasAccess) {
      throw new ForbiddenException('Нет доступа к изображению статуса этого лида');
    }

    const filePath = this.resolveAndValidate(join('status-images', leadId, filename));
    return this.sendFile(res, filePath, filename);
  }

  // Avatars: /files/avatars/:filename (self or admin)
  @Get('avatars/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO, Role.USER)
  async getAvatar(
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    // Users can only access their own avatar unless admin
    const userRecord = await this.userRepo.findOne({ where: { id: user.id }, select: ['id', 'avatar', 'role'] });
    if (!userRecord) {
      throw new NotFoundException('Пользователь не найден');
    }

    // Extract user ID from filename (format: avatar-<uuid>-<id>.<ext>)
    const match = filename.match(/^avatar-([a-f0-9-]+)\./i);
    if (!match) {
      throw new BadRequestException('Неверный формат имени файла');
    }

    const avatarUserId = match[1];
    if (userRecord.role !== Role.ADMIN && userRecord.id !== avatarUserId) {
      throw new ForbiddenException('Нет доступа к чужому аватару');
    }

    const filePath = this.resolveAndValidate(join('avatars', filename));
    return this.sendFile(res, filePath, filename);
  }

  // User panel avatars: /files/user-panel/avatars/:filename
  @Get('user-panel/avatars/:filename')
  @Roles(Role.USER)
  async getUserPanelAvatar(
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    // For user panel, user.id is the userPanelId
    const panel = await this.userPanelRepo.findOne({ where: { id: user.id }, select: ['id', 'avatar'] });
    if (!panel) {
      throw new NotFoundException('Панель пользователя не найдена');
    }

    if (panel.avatar !== `/uploads/avatars/${filename}` && panel.avatar !== filename) {
      throw new ForbiddenException('Нет доступа к этому аватару');
    }

    const filePath = this.resolveAndValidate(join('avatars', filename));
    return this.sendFile(res, filePath, filename);
  }

  // User panel documents: /files/user-panel/:userPanelId/documents/:filename
  @Get('user-panel/:userPanelId/documents/:filename')
  @Roles(Role.USER)
  async getUserPanelDocument(
    @Param('userPanelId') userPanelId: string,
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    if (user.id !== userPanelId) {
      throw new ForbiddenException('Нет доступа к чужим документам');
    }

    const filePath = this.resolveAndValidate(join('documents', userPanelId, filename));
    return this.sendFile(res, filePath, filename);
  }

  // User panel chat files: /files/user-panel/:userPanelId/chat/:filename
  @Get('user-panel/:userPanelId/chat/:filename')
  @Roles(Role.USER)
  async getUserPanelChatFile(
    @Param('userPanelId') userPanelId: string,
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    if (user.id !== userPanelId) {
      throw new ForbiddenException('Нет доступа к чужим файлам чата');
    }

    const filePath = this.resolveAndValidate(join('chat', userPanelId, filename));
    return this.sendFile(res, filePath, filename);
  }

  // CV files: /files/cv/:filename (public for download after application)
  @Get('cv/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.CEO)
  async getCv(
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    // Only admin/rop/ceo can access CVs
    const filePath = this.resolveAndValidate(join('cv', filename));
    return this.sendFile(res, filePath, filename);
  }

  // Chat files (admin messages): /files/chat/:filename
  @Get('chat/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO, Role.USER)
  async getChatFile(
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    // For simplicity, allow any authenticated user to access chat files
    // In production, you might want to check message ownership
    const filePath = this.resolveAndValidate(join('chat', filename));
    return this.sendFile(res, filePath, filename);
  }

  // Germany Live CV: /files/gl-cv/:filename
  @Get('gl-cv/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.CEO)
  async getGlCv(
    @Param('filename') filename: string,
    @CurrentUser() user: IUser,
    @Res() res: Response,
  ) {
    const filePath = this.resolveAndValidate(join('cv', filename));
    return this.sendFile(res, filePath, filename);
  }
}