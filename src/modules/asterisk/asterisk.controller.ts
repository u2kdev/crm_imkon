import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
  Header,
  BadRequestException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { Request, Response } from 'express';
import * as fs from 'fs';
import * as fsp from 'fs/promises';
import * as path from 'path';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AsteriskService, CONTACT_NOT_REGISTERED } from './asterisk.service';
import { assertAmiIdentifier, assertAmiText } from './ami-security';
import { CallRecordService } from './call-record.service';
import { matchRecordingForCall } from './recording-file.util';
import { isSipExtensionConflict } from '../core/users/sip-extension';
import {
  CallType,
  CallStatus,
} from '../core/shared/entities/call-record.entity';
import { Lead } from '../core/leads/entities';
import { User } from '../core/users/entities/user.entity';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/constants/roles.constant';
import { IUser } from '../../common/interfaces/user.interface';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Asterisk')
@ApiBearerAuth('JWT-auth')
@Controller('asterisk')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AsteriskController implements OnModuleDestroy {
  private readonly logger = new Logger(AsteriskController.name);

  /** Simple rate-limit map: operatorId в†’ last originate timestamp */
  private originateThrottle = new Map<string, number>();

  /** Throttle cleanup interval вЂ” remove entries older than 30 seconds */
  private throttleCleanupInterval: NodeJS.Timeout;

  onModuleDestroy() {
    if (this.throttleCleanupInterval) {
      clearInterval(this.throttleCleanupInterval);
    }
  }

  constructor(
    private readonly asteriskService: AsteriskService,
    private readonly callRecordService: CallRecordService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectRepository(Lead)
    private readonly leadRepo: Repository<Lead>,
  ) {
    // C4: Periodically clean up stale throttle entries (every 60s)
    this.throttleCleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, ts] of this.originateThrottle) {
        if (now - ts > 30000) this.originateThrottle.delete(key);
      }
    }, 60000);
  }

  // ==================== STATUS ====================

  @Get('status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Asterisk AMI connection status' })
  getStatus() {
    return this.asteriskService.getConnectionStatus();
  }

  @Get('sip-status')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: 'SIP trunk holati (operator UI uchun)' })
  async getSipStatus() {
    return this.asteriskService.getSipTrunkStatus();
  }

  @Get('logs')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Real-time AMI logs (last N entries)' })
  getLogs(@Query('count') count?: string) {
    return this.asteriskService.getLogs(count ? parseInt(count, 10) : 200);
  }

  @Post('logs/clear')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Clear log buffer' })
  clearLogs() {
    this.asteriskService.clearLogs();
    return { success: true };
  }

  @Post('reconnect')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'AMI qayta ulanish (ADMIN only)' })
  async reconnect() {
    const result = await this.asteriskService.forceReconnect();
    return {
      success: result,
      message: result ? 'AMI qayta ulandi' : "AMI ulanib bo'lmadi",
    };
  }

  @Get('endpoints')
  @ApiOperation({ summary: "PJSIP endpoints ro'yxati" })
  getEndpoints() {
    return this.asteriskService.getEndpoints();
  }

  @Get('endpoints/:name')
  @ApiOperation({ summary: 'Endpoint tafsilotlari' })
  getEndpointDetail(@Param('name') name: string) {
    return this.asteriskService.getEndpointDetail(name);
  }

  @Get('aors/:name')
  @ApiOperation({ summary: 'AOR holati' })
  getAorStatus(@Param('name') name: string) {
    return this.asteriskService.getAorStatus(name);
  }

  @Get('registrations')
  @ApiOperation({ summary: 'SIP registratsiyalar' })
  getRegistrations() {
    return this.asteriskService.getRegistrations();
  }

  @Get('transports')
  @ApiOperation({ summary: 'SIP transportlar' })
  getTransports() {
    return this.asteriskService.getTransports();
  }

  @Get('channels')
  @ApiOperation({ summary: 'Faol kanallar' })
  getActiveChannels() {
    return this.asteriskService.getActiveChannels();
  }

  // ==================== QUALIFY ====================

  @Post('qualify/:name')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'AOR ni qualify qilish' })
  qualifyAor(@Param('name') name: string) {
    return this.asteriskService.qualifyAor(name);
  }

  // ==================== SIP LOGGER ====================

  @Post('sip-logger')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "SIP logger yoqish/o'chirish" })
  toggleSipLogger(@Body() body: { enable: boolean }) {
    return this.asteriskService.toggleSipLogger(body.enable);
  }

  // ==================== CALL ====================

  /**
   * Asterisk CURL() dan chaqiriladi вЂ” kiruvchi qo'ng'iroq uchun
   * operatorni aniqlash. JWT talab qilinmaydi (@Public).
   *
   * GET /asterisk/route-lookup?phone=998901234567
   *
   * Javob: plain text "operator2" yoki bo'sh string ""
   */
  @Public()
  @Get('route-lookup')
  @Header('Content-Type', 'text/plain')
  @ApiOperation({
    summary:
      'Asterisk CURL route-lookup: telefon в†’ operator (sticky routing)',
  })
  async routeLookup(
    @Query('phone') phone: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    // SEC-21: Only allow requests from Asterisk server (no X-Forwarded-For spoofing)
    // Use req.socket.remoteAddress directly - cannot be spoofed
    const clientIp = req.socket?.remoteAddress || '';
    const normalizedIp = clientIp.replace(/^::ffff:/, '');
    const asteriskHost = this.configService.get('ASTERISK_HOST', '127.0.0.1');
    const allowedIps = [asteriskHost, '127.0.0.1', '::1', 'localhost'];
    
    // Also require shared secret header from Asterisk
    const asteriskSecret = req.headers['x-asterisk-secret'];
    const expectedSecret = this.configService.get('ASTERISK_ROUTE_SECRET');
    if (!allowedIps.includes(normalizedIp) || asteriskSecret !== expectedSecret) {
      res.status(403).send('');
      return;
    }

    if (!phone) {
      res.send('');
      return;
    }

    // Telefon raqamning oxirgi 9 raqami bilan qidirish
    const last9 = phone.replace(/[^0-9]/g, '').slice(-9);
    if (last9.length < 9) {
      res.send('');
      return;
    }

    try {
      // 1. Lead ni topish (operatorId bilan, operator relation ham yuklash)
      // BUG-12: Filter by operator.isActive to avoid routing to inactive users
      // Deterministic pick: when several leads share the phone, the most
      // recently updated one wins (ties broken by id).
      const leads = await this.leadRepo
        .createQueryBuilder('l')
        .leftJoinAndSelect('l.operator', 'op')
        .where('right(l.phone, 9) = :phone', { phone: last9 })
        .andWhere('l.operatorId IS NOT NULL')
        .andWhere('op.isActive = :isActive', { isActive: true })
        .orderBy('l.updatedAt', 'DESC')
        .addOrderBy('l.id', 'DESC')
        .take(2)
        .getMany();
      const lead = leads[0];
      if (leads.length > 1) {
        this.logger.warn(
          `route-lookup: multiple leads share phone ${last9}; routing by most recent ${lead?.id}`,
        );
      }

      if (lead?.operator?.sipExtension) {
        const ext = /^\d+$/.test(lead.operator.sipExtension)
          ? `operator${lead.operator.sipExtension}`
          : lead.operator.sipExtension;
        res.send(ext);
        return;
      }

      // 2. Agar lead ning assigned operatori bo'lmasa вЂ” call_records dan oxirgi javob bergan operatorni topish
      const lastAnswered =
        await this.callRecordService.findLastAnsweredOperatorByPhone(last9);
      if (lastAnswered) {
        const ext = /^\d+$/.test(lastAnswered)
          ? `operator${lastAnswered}`
          : lastAnswered;
        res.send(ext);
        return;
      }

      // 3. Hech kim topilmasa вЂ” bo'sh qaytarish (queue ga tushadi)
      res.send('');
    } catch {
      // Xatolik bo'lsa bo'sh qaytarish вЂ” qo'ng'iroq to'xtamasin
      res.send('');
    }
  }

  @Get('lookup-lead')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Telefon raqami bo'yicha lead qidirish" })
  async lookupLead(@Query('phone') phone: string, @CurrentUser() user: IUser) {
    if (!phone) return { found: false };
    const last9 = phone.replace(/[^0-9]/g, '').slice(-9);
    if (last9.length < 9) return { found: false };

    // SEC-21: Operators can only see their own leads
    const isAdmin = [Role.ADMIN, Role.ROP, Role.CEO].includes(user.role);
    const query = this.leadRepo
      .createQueryBuilder('l')
      .leftJoinAndSelect('l.country', 'country')
      .leftJoinAndSelect('l.job', 'job')
      .where('right(l.phone, 9) = :phone', { phone: last9 });
    
    if (!isAdmin) {
      query.andWhere('l.operatorId = :operatorId', { operatorId: user.id });
    }

    // Deterministic pick: most recently updated lead (ties broken by id).
    const leads = await query
      .orderBy('l.updatedAt', 'DESC')
      .addOrderBy('l.id', 'DESC')
      .take(2)
      .getMany();
    const lead = leads[0];
    if (leads.length > 1) {
      this.logger.warn(
        `lookup-lead: multiple leads share phone ${last9}; using most recent ${lead?.id}`,
      );
    }

    // Also find the latest active incoming call record for this number
    // so the frontend can track it (for comments, completeCall, etc.)
    const latestRecord =
      await this.callRecordService.findLatestRingingByPhone(last9);

    if (!lead)
      return { found: false, activeCallRecordId: latestRecord?.id || null };

    return {
      found: true,
      id: lead.id,
      name: `${lead.firstName} ${lead.lastName}`.trim(),
      firstName: lead.firstName || null,
      lastName: lead.lastName || null,
      phone: lead.phone,
      country: lead.country?.name || lead.targetCountry || null,
      countryCode: lead.country?.code?.toLowerCase() || null,
      job: lead.job?.title || lead.targetJob || null,
      age: lead.age || null,
      status: lead.status || null,
      activeCallRecordId: latestRecord?.id || null,
    };
  }

  @Get('webrtc-config')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: 'Browser WebRTC SIP konfiguratsiyasi' })
  async getWebRTCConfig(@CurrentUser() user: IUser) {
    if (!this.asteriskService.isEnabled()) {
      return {
        enabled: false,
        wsUrl: '',
        wssUrl: '',
        extension: '',
        password: '',
        domain: '',
      };
    }
    let extension = user?.sipExtension || '';
    // DB da faqat raqam saqlangan bo'lsa (masalan "1"), "operator" prefix qo'shish
    if (/^\d+$/.test(extension)) {
      extension = `operator${extension}`;
    }

    // Auto-assign when there is no line yet. The unique index on
    // users.sip_extension lets only one concurrent request take a line;
    // the loser hits 23505 and retries with the next free line.
    if (!extension && user?.id) {
      const manager = this.leadRepo.manager;
      const normalize = (ext: string) =>
        /^\d+$/.test(ext) ? `operator${ext}` : ext.replace(/\s+/g, '');
      const configured = this.asteriskService.getConfiguredExtensions();
      const MAX_ATTEMPTS = 5;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS && !extension; attempt++) {
        try {
          extension = await manager.transaction(async (em) => {
            const repo = em.getRepository(User);
            const holders = await repo.find({
              select: ['id', 'sipExtension', 'isActive', 'deletedAt'],
              withDeleted: true,
            });
            // Only active, non-deleted users occupy a line; ex-employees free theirs
            const usedExtensions = new Set(
              holders
                .filter((o) => o.sipExtension && o.isActive && !o.deletedAt)
                .map((o) => normalize(o.sipExtension)),
            );
            const freeExt =
              configured.find((candidate) => !usedExtensions.has(candidate)) ||
              '';
            if (!freeExt) return '';
            // Ex-employees keep no claim on the line, so reactivating them can't duplicate it
            const staleHolderIds = holders
              .filter(
                (o) =>
                  o.sipExtension &&
                  normalize(o.sipExtension) === freeExt &&
                  o.id !== user.id,
              )
              .map((o) => o.id);
            if (staleHolderIds.length) {
              await repo.update(staleHolderIds, { sipExtension: null as any });
            }
            // Store as a number, e.g. "3"
            const num = freeExt.replace('operator', '');
            await repo.update(user.id, { sipExtension: num });
            this.asteriskService.addLog?.(
              'INFO',
              `Auto-assigned sipExtension=${num} (${freeExt}) to operator ${user.id}`,
            );
            return freeExt;
          });
        } catch (err) {
          if (isSipExtensionConflict(err) && attempt < MAX_ATTEMPTS) continue;
          if (isSipExtensionConflict(err)) {
            extension = '';
            break;
          }
          throw err;
        }
      }
    }

    // Liniya yo'q bo'lsa service aniq xato qaytaradi (operator1 ga fallback yo'q)
    try {
      return this.asteriskService.getWebRTCConfig(extension);
    } catch (err) {
      throw new BadRequestException(
        `WebRTC config olishda xatolik: ${err.message}`,
      );
    }
  }

  @Get('webrtc-status')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: 'WebRTC/WebSocket holati tekshirish' })
  async getWebRTCStatus() {
    return this.asteriskService.checkWebRTCStatus();
  }

  @Post('call')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroq boshlash va yozib olish" })
  async originateCall(
    @Body()
    body: {
      from: string;
      to: string;
      trunk?: string;
      leadId?: string;
      leadName?: string;
      webrtc?: boolean;
      type?: 'incoming' | 'outgoing';
      /** JsSIP contact user of the tab that pressed "Call" */
      contact?: string;
    },
    @CurrentUser() user: IUser,
  ) {
    // Values below go into raw AMI headers — reject anything that could inject
    // (must be before SIP extension check to catch injection attempts first)
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(body.from || '')) {
      throw new BadRequestException("Noto'g'ri SIP liniya");
    }
    if (body.contact && !/^[A-Za-z0-9]{4,32}$/.test(body.contact)) {
      throw new BadRequestException("Noto'g'ri SIP kontakt");
    }
    assertAmiText('destination', body.to, 64);
    if (body.trunk) assertAmiIdentifier('trunk', body.trunk);
    if (body.leadId) {
      assertAmiIdentifier('leadId', body.leadId, /^[A-Za-z0-9_-]{1,64}$/);
    }

    // SEC-21: Verify SIP extension matches user's assigned line
    // Operators can only originate calls from their own SIP extension
    const isAdmin = [Role.ADMIN, Role.ROP, Role.CEO].includes(user.role);
    if (!isAdmin) {
      const userSipExt = user.sipExtension ? (user.sipExtension.startsWith('operator') ? user.sipExtension : `operator${user.sipExtension}`) : null;
      if (!userSipExt || body.from !== userSipExt) {
        throw new ForbiddenException('Siz faqat o\'z SIP liniyangizdan qo\'ng\'iroq qilishingiz mumkin');
      }
    }

    // Rate limit: 5 seconds between calls per operator
    const opKey = user?.id || body.from;
    const lastCall = this.originateThrottle.get(opKey);
    if (lastCall && Date.now() - lastCall < 5000) {
      throw new BadRequestException(
        "Iltimos, 5 soniya kuting va qayta urinib ko'ring",
      );
    }
    this.originateThrottle.set(opKey, Date.now());

    // Route the AMI callback to the exact tab that pressed "Call". If that tab
    // is not registered, fail fast so it can re-register and retry instead of
    // the callback landing on another tab/device and hanging on "connecting".
    let targetChannel: string | undefined;
    if (!body.webrtc && body.contact) {
      let isLookupFailed = false;
      try {
        targetChannel =
          (await this.asteriskService.resolveContactChannel(
            body.from,
            body.contact,
          )) || undefined;
      } catch {
        // AMI down or reply incomplete: fall back to dialing the endpoint as
        // before; originateCall reports a real AMI outage on its own
        isLookupFailed = true;
      }
      if (!targetChannel && !isLookupFailed) {
        this.originateThrottle.delete(opKey);
        return {
          success: false,
          data: '',
          code: CONTACT_NOT_REGISTERED,
          error: "Telefon ulanishi yangilanmoqda — qayta urinib ko'ring",
        };
      }
    }

    // Determine call type
    const callType =
      body.type === 'incoming' ? CallType.INCOMING : CallType.OUTGOING;

    // 1. Create call record in DB
    const callRecord = await this.callRecordService.createCallRecord({
      operatorId: user?.id,
      operatorName: user?.fullName || String(user?.username || '') || body.from,
      leadId: body.leadId,
      leadName: body.leadName,
      leadPhone: body.to,
      type: callType,
    });

    // 2. If WebRTC mode вЂ” browser handles the call, just return the record
    if (body.webrtc) {
      return {
        success: true,
        data: 'WebRTC mode вЂ” browser handles SIP call',
        callRecordId: callRecord.id,
      };
    }

    // 3. Otherwise, originate the call via AMI (legacy MicroSIP flow)
    const result = await this.asteriskService.originateCall(
      body.from,
      body.to,
      body.trunk,
      body.leadId,
      targetChannel,
    );

    // 4. Update call record with result
    if (!result.success) {
      await this.callRecordService.updateCallStatus(
        callRecord.id,
        CallStatus.FAILED,
      );
    }

    return {
      ...result,
      callRecordId: callRecord.id,
    };
  }

  // ==================== CALL RECORDS ====================

  @Post('calls/:callId/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroqni yakunlash: status, izoh, davomiylik" })
  async completeCall(
    @Param('callId') callId: string,
    @CurrentUser() user: IUser,
    @Body()
    body: {
      status?: string;
      comment?: string;
      duration?: number;
      recordingPath?: string;
    },
  ) {
    // H6: Ownership check вЂ” operator faqat o'z qo'ng'iroqlarini yakunlay oladi
    const existingCall = await this.callRecordService.getCallById(callId);
    if (!existingCall) throw new NotFoundException("Qo'ng'iroq topilmadi");
    if (
      user.role === 'operator' &&
      existingCall.operatorId &&
      existingCall.operatorId !== user.id
    ) {
      throw new BadRequestException(
        "Bu qo'ng'iroqni yakunlash huquqingiz yo'q",
      );
    }

    // Validate status enum to prevent arbitrary strings in DB
    const validStatuses = Object.values(CallStatus);
    const callStatus = validStatuses.includes(body.status as CallStatus)
      ? (body.status as CallStatus)
      : CallStatus.ANSWERED;

    // Auto-detect recording path if not provided
    let recordingPath = body.recordingPath;
    if (!recordingPath && existingCall?.leadPhone) {
      const recordDir = '/var/spool/asterisk/recording';
      try {
        await fsp.access(recordDir);
        const allFiles = await fsp.readdir(recordDir);
        const endedAt = existingCall.endedAt
          ? new Date(existingCall.endedAt)
          : new Date();
        const match = matchRecordingForCall(allFiles, {
          createdAt: new Date(existingCall.createdAt),
          endedAt,
          phone: existingCall.leadPhone,
        });
        if (match.file) {
          recordingPath = match.file;
        } else if (match.reason === 'ambiguous') {
          this.logger.warn(
            `completeCall: ambiguous recording files for call ${callId}; not linking`,
          );
        }
      } catch {
          // Recording dir not accessible вЂ” skip
      }
    }

    // H3: Only set answeredAt if not already set (AMI AgentConnect sets the real time)
    let answeredAt: Date | undefined;
    if (callStatus === CallStatus.ANSWERED && !existingCall.answeredAt) {
      answeredAt = new Date();
    }

    // H4: Calculate duration from answeredAt if available
    let duration = body.duration || 0;
    if (
      callStatus === CallStatus.ANSWERED &&
      existingCall.answeredAt &&
      !body.duration
    ) {
      duration = Math.round(
        (Date.now() - new Date(existingCall.answeredAt).getTime()) / 1000,
      );
    }

    const record = await this.callRecordService.updateCallStatus(
      callId,
      callStatus,
      {
        duration,
        recordingPath,
        endedAt: new Date(),
        answeredAt,
      },
    );

    if (body.comment) {
      await this.callRecordService.addComment(callId, body.comment);
    }

    return record;
  }

  @Put('calls/:callId/comment')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroqqa izoh qo'shish" })
  async addCallComment(
    @Param('callId') callId: string,
    @CurrentUser() user: IUser,
    @Body() body: { comment: string },
  ) {
    // H6: Ownership check
    const call = await this.callRecordService.getCallById(callId);
    if (!call) throw new NotFoundException("Qo'ng'iroq topilmadi");
    if (
      user.role === 'operator' &&
      call.operatorId &&
      call.operatorId !== user.id
    ) {
      throw new BadRequestException(
        "Bu qo'ng'iroqqa izoh qo'shish huquqingiz yo'q",
      );
    }
    return this.callRecordService.addComment(callId, body.comment);
  }

  @Get('calls/recent')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "So'nggi qo'ng'iroqlar" })
  getRecentCalls(
    @CurrentUser() user: IUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('operatorId') operatorId?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('search') search?: string,
    @Query('dateFilter') dateFilter?: string,
  ) {
    // Operator faqat o'z qo'ng'iroqlarini ko'radi
    const effectiveOperatorId = user.role === 'operator' ? user.id : operatorId;
    return this.callRecordService.getRecentCalls({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      operatorId: effectiveOperatorId,
      status,
      type,
      search,
      dateFilter,
    });
  }

  @Get('calls/stats')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroq statistikasi" })
  getCallStats(
    @CurrentUser() user: IUser,
    @Query('operatorId') operatorId?: string,
    @Query('dateFilter') dateFilter?: string,
  ) {
    // Operator faqat o'z statistikasini ko'radi
    const effectiveOperatorId = user.role === 'operator' ? user.id : operatorId;
    return this.callRecordService.getCallStats(effectiveOperatorId, dateFilter);
  }

  @Get('calls/lead/:leadId')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Lead bo'yicha qo'ng'iroq tarixi" })
  getCallsByLead(@CurrentUser() user: IUser, @Param('leadId') leadId: string) {
    // Operator faqat o'z qo'ng'iroqlarini ko'radi
    const operatorId = user.role === 'operator' ? user.id : undefined;
    return this.callRecordService.getCallsByLead(leadId, operatorId);
  }

  // ==================== MISSED CALLS ====================

  @Get('calls/missed')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qabul qilinmagan qo'ng'iroqlar" })
  getMissedCalls(
    @CurrentUser() user: IUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('callbackStatus') callbackStatus?: string,
    @Query('dateFilter') dateFilter?: string,
  ) {
    // Missed/unanswered calls don't have operatorId (nobody answered),
    // so all operators see ALL missed incoming calls.
    // Admin/ROP also see all.
    return this.callRecordService.getMissedCalls({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      callbackStatus,
      dateFilter,
    });
  }

  @Get('calls/:callId')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroq tafsilotlari" })
  async getCallDetail(
    @CurrentUser() user: IUser,
    @Param('callId') callId: string,
  ) {
    const call = await this.callRecordService.getCallById(callId);
    // Operator faqat o'z qo'ng'iroqlarini ko'ra oladi (incoming calls without operatorId are allowed)
    if (
      user.role === 'operator' &&
      call &&
      call.operatorId &&
      call.operatorId !== user.id
    ) {
      throw new NotFoundException("Qo'ng'iroq topilmadi");
    }
    return call;
  }

  @Post('calls/:callId/callback-done')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qayta bog'lanilganligini belgilash" })
  async markCallbackDone(
    @Param('callId') callId: string,
    @CurrentUser() user: IUser,
  ) {
    return this.callRecordService.markCallbackDone(callId, user.id);
  }

  @Post('calls/clear-all')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: "Barcha qo'ng'iroq tarixini tozalash" })
  async clearAllCallRecords() {
    return this.callRecordService.clearAllRecords();
  }

  // ==================== RECORDINGS ====================

  @Get('recordings/list')
  @Roles(Role.ADMIN, Role.ROP)
  @ApiOperation({
    summary: "Yozilgan qo'ng'iroqlar ro'yxati (faqat Admin/ROP)",
  })
  async listRecordings(
    @Query('date') date?: string,
    @Query('search') search?: string,
  ) {
    const recordDir = '/var/spool/asterisk/recording';
    try {
      const exists = await fs.promises
        .access(recordDir)
        .then(() => true)
        .catch(() => false);
      if (!exists) return { recordings: [] };

      let files = (await fs.promises.readdir(recordDir))
        .filter((f) => f.endsWith('.wav'))
        .sort((a, b) => b.localeCompare(a));
      if (date)
        files = files.filter((f) => f.startsWith(date.replace(/-/g, '')));
      if (search) files = files.filter((f) => f.includes(search));

      const recordings: Array<{
        filename: string;
        size: number;
        date: Date;
        caller: string;
        destination: string;
        url: string;
      }> = [];
      for (const f of files.slice(0, 200)) {
        const stat = await fs.promises.stat(path.join(recordDir, f));
        if (stat.size <= 44) continue; // Skip empty WAV (header only)
        const parts = f.replace('.wav', '').split('-');
        recordings.push({
          filename: f,
          size: stat.size,
          date: stat.mtime,
          caller: parts[2] || '',
          destination: parts[3] || '',
          url: `/api/v1/asterisk/recordings/play/${encodeURIComponent(f)}`,
        });
      }
      return { recordings };
    } catch {
      return { recordings: [] };
    }
  }

  @Get('recordings/play/:filename')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO)
  @ApiOperation({ summary: "Yozilgan qo'ng'iroqni tinglash" })
  async playRecording(
    @Param('filename') filename: string,
    @Req() req: Request,
    @Res() res: Response,
    @CurrentUser() user: IUser,
  ) {
    // Sanitize filename to prevent path traversal
    const safeName = path.basename(filename);
    if (!safeName.endsWith('.wav')) {
      throw new NotFoundException('Fayl topilmadi');
    }

    // Look up the call record to verify ownership
    const callRecord = await this.callRecordService.findByFilename(safeName);
    if (!callRecord) {
      throw new NotFoundException('Yozuv fayli topilmadi');
    }

    // Check ownership: operator can only play their own recordings
    const isOwner = callRecord.operatorId === user.id;
    const isAdmin = [Role.ADMIN, Role.CEO, Role.ROP].includes(user.role);
    if (!isOwner && !isAdmin) {
      throw new ForbiddenException("Bu yozuvga ruxsat yo'q");
    }

    const filePath = path.join('/var/spool/asterisk/recording', safeName);
    try {
      const stat = await fsp.stat(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        // Validate range
        if (isNaN(start) || start < 0 || start >= fileSize) {
          throw new BadRequestException("Noto'g'ri Range header");
        }
        const safeEnd = Math.min(end, fileSize - 1);
        const chunkSize = safeEnd - start + 1;

        res.status(206);
        res.set({
          'Content-Type': 'audio/wav',
          'Content-Range': `bytes ${start}-${safeEnd}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize.toString(),
          'Cache-Control': 'private, no-store',
        });
        const stream = fs.createReadStream(filePath, { start, end: safeEnd });
        stream.on('error', () => res.status(500).send('Stream error'));
        stream.pipe(res);
      } else {
        res.set({
          'Content-Type': 'audio/wav',
          'Content-Length': fileSize.toString(),
          'Content-Disposition': `inline; filename="${safeName}"`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, no-store',
        });
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => res.status(500).send('Stream error'));
        stream.pipe(res);
      }
    } catch {
      throw new NotFoundException('Yozuv fayli topilmadi');
    }
  }

  @Get('recordings/call/:callId')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @ApiOperation({ summary: "Qo'ng'iroq yozuvini topish" })
  async getRecordingForCall(
    @Param('callId') callId: string,
    @CurrentUser() user: IUser,
  ) {
    const call = await this.callRecordService.getCallById(callId);
    if (!call) throw new NotFoundException("Qo'ng'iroq topilmadi");

    // Operator faqat o'z qo'ng'iroq yozuvlarini ko'rishi mumkin
    if (user.role === 'operator' && call.operatorId !== user.id) {
      throw new NotFoundException("Qo'ng'iroq topilmadi");
    }

    const recordDir = '/var/spool/asterisk/recording';
    const MIN_WAV_SIZE = 100; // 44 bytes = empty WAV header, skip those

    // If recording path already set, check it has actual audio content
    if (call.recordingPath) {
      const safePath = path.basename(call.recordingPath);
      const fullPath = path.join(recordDir, safePath);
      try {
        const stat = await fsp.stat(fullPath);
        if (stat.size > MIN_WAV_SIZE) {
          return {
            url: `/api/v1/asterisk/recordings/play/${encodeURIComponent(safePath)}`,
            filename: safePath,
          };
        }
        // File exists but empty (44 bytes WAV header only) вЂ” fall through to scan
      } catch {
        // file missing вЂ” fall through to scan
      }
    }

    // Try to find recording by matching phone number and time
    try {
      await fsp.access(recordDir);
    } catch {
      return { url: null };
    }
    const allFiles = await fsp.readdir(recordDir);
    // Keep only non-empty WAVs, then pick the file that belongs to this call's
    // time window (using local date, never UTC).
    const usableFiles: string[] = [];
    for (const f of allFiles) {
      if (!f.endsWith('.wav')) continue;
      try {
        const stat = await fsp.stat(path.join(recordDir, f));
        if (stat.size > MIN_WAV_SIZE) usableFiles.push(f);
      } catch {
        // skip inaccessible files
      }
    }
    const created = new Date(call.createdAt);
    const endedAt = call.endedAt
      ? new Date(call.endedAt)
      : call.duration
        ? new Date(created.getTime() + call.duration * 1000)
        : created;
    const match = matchRecordingForCall(usableFiles, {
      createdAt: created,
      endedAt,
      phone: call.leadPhone,
    });
    if (match.reason === 'ambiguous') {
      this.logger.warn(
        `getRecordingForCall: ambiguous recording files for call ${callId}; not linking`,
      );
    }

    if (match.file) {
      return {
        url: `/api/v1/asterisk/recordings/play/${encodeURIComponent(match.file)}`,
        filename: match.file,
      };
    }
    return { url: null };
  }

  // ==================== OPERATOR QUEUE MANAGEMENT ====================

  @Post('queue/pause')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Operatorni navbatda pauza/DND qilish' })
  async pauseOperator(
    @Body() body: { operator: string; pause: boolean; reason?: string },
    @CurrentUser() user: IUser,
  ) {
    if (!body.operator) {
      return { success: false, error: 'Operator name required' };
    }
    assertAmiIdentifier('operator', body.operator, /^[A-Za-z0-9_-]{1,32}$/);
    if (body.reason) assertAmiText('reason', body.reason, 200);

    // SEC-21: Operators can only pause/unpause their own queue member
    const isAdmin = [Role.ADMIN, Role.ROP, Role.CEO].includes(user.role);
    if (!isAdmin) {
      const userSipExt = user.sipExtension ? (user.sipExtension.startsWith('operator') ? user.sipExtension : `operator${user.sipExtension}`) : null;
      if (!userSipExt || body.operator !== userSipExt) {
        throw new ForbiddenException('Siz faqat o\'z queue a\'zolingizni pauza qilishingiz mumkin');
      }
    }

    return this.asteriskService.pauseOperator(
      body.operator,
      body.pause,
      body.reason,
    );
  }

  // ==================== CONFIG MANAGEMENT ====================

  @Get('diagnostics/trunk')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'SIP trunk diagnostikasi' })
  async getTrunkDiagnostics() {
    return this.asteriskService.getTrunkDiagnostics();
  }

  @Post('diagnostics/command')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Asterisk CLI buyruqni bajarish' })
  async executeCommand(@Body('command') command: string) {
    if (!command) {
      return { success: false, error: 'Command required' };
    }
    // C2: Reject CRLF injection attempts
    if (/[\r\n\0]/.test(command)) {
      return { success: false, error: 'Invalid characters in command' };
    }
    // Whitelist safe CLI commands only вЂ” block shell escape
    const allowed = [
      'pjsip show',
      'pjsip reload',
      'core show',
      'dialplan show',
      'dialplan reload',
      'module show',
      'module reload',
      'queue show',
      'sip show',
      'http show',
      'channel show',
    ];
    const cmdLower = command.toLowerCase().trim();
    if (cmdLower.startsWith('!') || cmdLower.includes('system')) {
      return { success: false, error: 'Shell commands are not allowed' };
    }
    const isAllowed = allowed.some((prefix) => cmdLower.startsWith(prefix));
    if (!isAllowed) {
      return {
        success: false,
        error: `Command not in whitelist. Allowed: ${allowed.join(', ')}`,
      };
    }
    return this.asteriskService.executeAction('Command', { Command: command });
  }

  @Post('config/deploy-default')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Default PJSIP + Dialplan konfiguratsiyani deploy qilish (ADMIN only)',
  })
  async deployDefaultConfig() {
    return this.asteriskService.deployDefaultConfig();
  }

  // ==================== IVR GREETING AUDIO ====================

  @Post('greeting/upload')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'IVR greeting audio faylni yuklash (base64 WAV)',
  })
  async uploadGreeting(@Body() body: { audio: string; filename: string }) {
    if (!body.audio || !body.filename) {
      throw new BadRequestException(
        'audio (base64 encoded WAV) va filename kerak',
      );
    }

    // M24: Size limit вЂ” max 10MB base64 (в‰€7.5MB decoded)
    if (body.audio.length > 10 * 1024 * 1024) {
      throw new BadRequestException(
        'Audio fayl hajmi 10MB dan oshmasligi kerak',
      );
    }

    // Faqat ruxsat etilgan nomlar вЂ” xavfsizlik uchun
    const allowedNames = ['imkon-greeting', 'operator-busy'];
    const safeName = body.filename.replace(/[^a-zA-Z0-9\-_]/g, '');
    if (!allowedNames.includes(safeName)) {
      throw new BadRequestException(
        `Fayl nomi quyidagilardan biri bo'lishi kerak: ${allowedNames.join(', ')}`,
      );
    }

    // base64 formatini tekshirish
    if (!/^[A-Za-z0-9+/=]+$/.test(body.audio.replace(/\s/g, ''))) {
      throw new BadRequestException('audio maydoni yaroqli base64 emas');
    }

    // base64 ni Buffer ga o'girish
    const audioBuffer = Buffer.from(body.audio.replace(/\s/g, ''), 'base64');

    return this.asteriskService.deployGreetingAudio(audioBuffer, safeName);
  }

  @Get('greeting/list')
  @Roles(Role.ADMIN, Role.ROP)
  @ApiOperation({ summary: "IVR audio fayllar ro'yxati" })
  async listGreetings() {
    return this.asteriskService.listGreetingAudios();
  }

  @Get('config/pjsip')
  @ApiOperation({ summary: "Joriy pjsip.conf o'qish" })
  getPjsipConfig() {
    return this.asteriskService.getCurrentPjsipConf();
  }

  @Get('config/extensions')
  @ApiOperation({ summary: "Joriy extensions.conf o'qish" })
  getExtensionsConfig() {
    return this.asteriskService.getCurrentExtensionsConf();
  }

  @Post('config/deploy')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'PJSIP konfiguratsiyani deploy qilish' })
  deployConfig(
    @Body()
    body: {
      trunk: {
        providerIp: string;
        providerPort: number;
        asteriskIp: string;
        asteriskPort: number;
        transport: string;
        codecs: string[];
        trunkName: string;
        contextInbound: string;
      };
      extensions: {
        name: string;
        username: string;
        password: string;
        callerid: string;
        codecs: string[];
        maxContacts: number;
      }[];
    },
  ) {
    return this.asteriskService.deployPjsipConfig(body);
  }

  @Post('config/deploy-dialplan')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dialplan deploy qilish' })
  deployDialplan(
    @Body() body: { trunkName: string; defaultExtension: string },
  ) {
    const dialplan = this.asteriskService.buildDialplan(
      body.trunkName,
      body.defaultExtension,
    );
    return this.asteriskService.deployExtensionsConfig(dialplan);
  }

  // ==================== RELOAD ====================

  @Post('reload/pjsip')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'PJSIP modulni reload qilish' })
  reloadPjsip() {
    return this.asteriskService.reloadPjsip();
  }

  @Post('reload/dialplan')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dialplan reload qilish' })
  reloadDialplan() {
    return this.asteriskService.reloadDialplan();
  }

  @Post('restart')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Asterisk qayta yuklash' })
  restart() {
    return this.asteriskService.restartAsterisk();
  }

  // ==================== DEBUG ====================

  @Get('debug/settings')
  @ApiOperation({ summary: 'PJSIP sozlamalari' })
  getSipSettings() {
    return this.asteriskService.getSipDebugStatus();
  }
}
