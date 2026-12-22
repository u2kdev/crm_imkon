import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as TelegramBot from 'node-telegram-bot-api';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Lead } from '../core/leads/entities/lead.entity';
import { User } from '../core/users/entities';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { Role } from '../../common/constants/roles.constant';

@Injectable()
export class TelegramBackupService implements OnModuleInit {
  private readonly logger = new Logger(TelegramBackupService.name);
  private bot: TelegramBot;
  private chatId: string;

  constructor(
    @InjectRepository(Lead) private leadRepo: Repository<Lead>,
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(CallRecord) private callRepo: Repository<CallRecord>,
    private configService: ConfigService,
  ) {}

  onModuleInit() {
    this.chatId = this.configService.get<string>('TG_BACKUP_CHAT_ID', '');
    const backupToken = this.configService.get<string>(
      'TG_BACKUP_BOT_TOKEN',
      '',
    );

    if (backupToken) {
      this.bot = new TelegramBot(backupToken, { polling: false });
      this.logger.log('Telegram Backup Bot initialized (own token, no polling)');
    } else {
      this.logger.warn('TG_BACKUP_BOT_TOKEN not set — backup bot disabled!');
    }

    if (!this.chatId) {
      this.logger.warn('TG_BACKUP_CHAT_ID env variable not set!');
    } else {
      this.logger.log(`TG_BACKUP_CHAT_ID loaded: ${this.chatId}`);
    }
  }

  @Cron('0 3 */3 * *')
  async handleBackupCron() {
    this.logger.log('Avtomatik backup boshlandi...');
    try {
      await this.runFullBackup();
      this.logger.log('Avtomatik backup yakunlandi');
    } catch (err) {
      this.logger.error('Backup xatosi:', err.message);
    }
  }

  async runFullBackup() {
    if (!this.chatId) {
      this.logger.error('TG_BACKUP_CHAT_ID not set. Skipping backup.');
      return;
    }

    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    await this.sendLeadsBackup(dateStr);
    await this.sendEmployeesBackup(dateStr);
    await this.sendAudioBackup(dateStr);
  }

  // 1. LEADS EXCEL BACKUP
  private async sendLeadsBackup(dateStr: string) {
    const leads = await this.leadRepo.find({
      relations: ['operator', 'admin', 'country', 'job', 'vacancy'],
      order: { createdAt: 'DESC' },
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CRM Backup Bot';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Lidlar', {
      properties: { tabColor: { argb: '4472C4' } },
    });

    sheet.columns = [
      { header: '№', key: 'no', width: 6 },
      { header: 'Ism', key: 'firstName', width: 16 },
      { header: 'Familiya', key: 'lastName', width: 16 },
      { header: 'Telefon', key: 'phone', width: 19 },
      { header: "Qo'shimcha tel", key: 'additionalPhone', width: 19 },
      { header: 'Email', key: 'email', width: 24 },
      { header: 'Yosh', key: 'age', width: 8 },
      { header: 'Davlat', key: 'country', width: 16 },
      { header: 'Ish turi', key: 'job', width: 18 },
      { header: 'Vakansiya', key: 'vacancy', width: 18 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Manba', key: 'source', width: 16 },
      { header: 'Operator', key: 'operator', width: 18 },
      { header: 'Operatorga tayinlangan', key: 'assignedToOperatorAt', width: 20 },
      { header: 'Admin', key: 'admin', width: 18 },
      { header: 'Adminga tayinlangan', key: 'assignedToAdminAt', width: 20 },
      { header: 'Operator desc', key: 'description', width: 24 },
      { header: "To'lov", key: 'payment', width: 10 },
      { header: "To'lov summasi", key: 'paymentAmount', width: 16 },
      { header: 'Visa holati', key: 'adminStage', width: 16 },
      { header: 'Ishga ketgan sana', key: 'completedAt', width: 18 },
      { header: 'Kelgan sana', key: 'createdAt', width: 16 },
      { header: 'Yangilangan', key: 'updatedAt', width: 16 },
    ];

    leads.forEach((lead, idx) => {
      const operatorName = lead.operator
        ? `${lead.operator.firstName || ''} ${lead.operator.lastName || ''}`.trim()
        : '';
      const adminName = lead.admin
        ? `${lead.admin.firstName || ''} ${lead.admin.lastName || ''}`.trim()
        : '';

      sheet.addRow({
        no: idx + 1,
        firstName: lead.firstName || '',
        lastName: lead.lastName || '',
        phone: lead.phone || '',
        additionalPhone: lead.additionalPhone || '',
        email: lead.email || '',
        age: lead.age || '',
        country: lead.country?.name || lead.targetCountry || '',
        job: lead.job?.title || lead.targetJob || '',
        vacancy: lead.vacancy?.title || '',
        status: this.getStatusLabel(lead.status),
        source: this.getSourceLabel(lead.sourceType),
        operator: operatorName,
        assignedToOperatorAt: lead.assignedToOperatorAt
          ? this.formatDate(lead.assignedToOperatorAt)
          : '',
        admin: adminName,
        assignedToAdminAt: lead.assignedToAdminAt
          ? this.formatDate(lead.assignedToAdminAt)
          : '',
        description: lead.description || '',
        payment: lead.paymentReceived ? 'Ha' : "Yo'q",
        paymentAmount: lead.paymentAmount ? Number(lead.paymentAmount) : '',
        adminStage: lead.adminStage || '',
        completedAt: lead.completedAt ? this.formatDate(lead.completedAt) : '',
        createdAt: this.formatDate(lead.createdAt),
        updatedAt: this.formatDate(lead.updatedAt),
      });
    });

    // Header styling
    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '4472C4' },
      };
      cell.font = { color: { argb: 'FFFFFF' }, bold: true, size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });
    sheet.getRow(1).height = 24;

    // Data rows styling
    for (let i = 2; i <= leads.length + 1; i++) {
      sheet.getRow(i).eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'D9D9D9' } },
          bottom: { style: 'thin', color: { argb: 'D9D9D9' } },
          left: { style: 'thin', color: { argb: 'D9D9D9' } },
          right: { style: 'thin', color: { argb: 'D9D9D9' } },
        };
        cell.alignment = { vertical: 'middle' };
      });
      if (i % 2 === 0) {
        sheet.getRow(i).eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'F2F7FB' },
          };
        });
      }
    }

    const filePath = path.join(os.tmpdir(), `leads_backup_${dateStr}.xlsx`);
    await workbook.xlsx.writeFile(filePath);

    try {
      await this.bot.sendDocument(this.chatId, filePath, {
        caption: `📊 *Lidlar backup*\n\n📅 Sana: ${dateStr}\n👥 Jami lidlar: ${leads.length}\n\n#germany #leads #backup`,
        parse_mode: 'Markdown',
      });
    } finally {
      try { fs.unlinkSync(filePath); } catch {}
    }
    this.logger.log(`Leads backup yuborildi: ${leads.length} ta`);
  }

  // 2. XODIMLAR EXCEL BACKUP
  private async sendEmployeesBackup(dateStr: string) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CRM Backup Bot';
    workbook.created = new Date();

    await this.addOperatorsSheet(workbook);
    await this.addAdminsSheet(workbook);
    await this.addRopsSheet(workbook);

    const filePath = path.join(os.tmpdir(), `employees_backup_${dateStr}.xlsx`);
    await workbook.xlsx.writeFile(filePath);

    try {
      await this.bot.sendDocument(this.chatId, filePath, {
        caption: `👥 *Xodimlar backup*\n\n📅 Sana: ${dateStr}\n\n#germany #employees #backup`,
        parse_mode: 'Markdown',
      });
    } finally {
      try { fs.unlinkSync(filePath); } catch {}
    }
    this.logger.log('Employees backup yuborildi');
  }

  private async addOperatorsSheet(workbook: ExcelJS.Workbook) {
    const operators = await this.userRepo.find({
      where: { role: Role.OPERATOR, isActive: true },
      order: { createdAt: 'ASC' },
    });

    const sheet = workbook.addWorksheet('Operatorlar', {
      properties: { tabColor: { argb: '00B050' } },
    });

    sheet.columns = [
      { header: '№', key: 'no', width: 6 },
      { header: 'Ism', key: 'firstName', width: 16 },
      { header: 'Familiya', key: 'lastName', width: 16 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Telefon', key: 'phone', width: 19 },
      { header: 'SIP', key: 'sip', width: 12 },
      { header: 'Ishga kirgan', key: 'since', width: 18 },
      { header: 'Bu oy lidlar', key: 'monthLeads', width: 14 },
      { header: 'Bu oy sotuv', key: 'monthSales', width: 14 },
      { header: 'Jami lidlar', key: 'totalLeads', width: 14 },
      { header: 'Jami sotuv', key: 'totalSales', width: 14 },
      { header: 'Oxirgi login', key: 'lastLogin', width: 18 },
    ];

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // BUG-15: aggregate all operators in 2 grouped queries instead of 2 per row
    const operatorIds = operators.map((op) => op.id);
    const monthRows = operatorIds.length
      ? await this.leadRepo
          .createQueryBuilder('lead')
          .select('lead.operatorId', 'operatorId')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status = 'success_by_operator' THEN 1 ELSE 0 END)`,
            'sales',
          )
          .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
          .andWhere('lead.assignedToOperatorAt >= :monthStart', { monthStart })
          .groupBy('lead.operatorId')
          .getRawMany()
      : [];
    const totalRows = operatorIds.length
      ? await this.leadRepo
          .createQueryBuilder('lead')
          .select('lead.operatorId', 'operatorId')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status = 'success_by_operator' THEN 1 ELSE 0 END)`,
            'sales',
          )
          .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
          .groupBy('lead.operatorId')
          .getRawMany()
      : [];
    const monthStatsByOp = new Map(
      monthRows.map((r) => [r.operatorId, r]),
    );
    const totalStatsByOp = new Map(
      totalRows.map((r) => [r.operatorId, r]),
    );

    for (let i = 0; i < operators.length; i++) {
      const op = operators[i];
      const monthStats = monthStatsByOp.get(op.id);
      const totalStats = totalStatsByOp.get(op.id);

      sheet.addRow({
        no: i + 1,
        firstName: op.firstName || '',
        lastName: op.lastName || '',
        email: op.email,
        phone: op.phone || '',
        sip: op.sipExtension || '',
        since: this.formatDate(op.createdAt),
        monthLeads: parseInt(monthStats?.total || '0'),
        monthSales: parseInt(monthStats?.sales || '0'),
        totalLeads: parseInt(totalStats?.total || '0'),
        totalSales: parseInt(totalStats?.sales || '0'),
        lastLogin: op.lastLoginAt ? this.formatDate(op.lastLoginAt) : '',
      });
    }

    this.styleHeader(sheet);
    this.styleDataRows(sheet, operators.length);
  }

  private async addAdminsSheet(workbook: ExcelJS.Workbook) {
    const admins = await this.userRepo.find({
      where: { role: Role.ADMIN, isActive: true },
      order: { createdAt: 'ASC' },
    });

    const sheet = workbook.addWorksheet('Adminlar', {
      properties: { tabColor: { argb: 'ED7D31' } },
    });

    sheet.columns = [
      { header: '№', key: 'no', width: 6 },
      { header: 'Ism', key: 'firstName', width: 16 },
      { header: 'Familiya', key: 'lastName', width: 16 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Telefon', key: 'phone', width: 19 },
      { header: 'Ishga kirgan', key: 'since', width: 18 },
      { header: 'Bu oy lidlar', key: 'monthLeads', width: 14 },
      { header: 'Bu oy muvaffaqiyatli', key: 'monthSuccess', width: 20 },
      { header: 'Jami lidlar', key: 'totalLeads', width: 14 },
      { header: 'Jami muvaffaqiyatli', key: 'totalSuccess', width: 20 },
      { header: 'Oxirgi login', key: 'lastLogin', width: 18 },
    ];

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // BUG-15: aggregate all admins in 2 grouped queries instead of 2 per row
    const adminIds = admins.map((adm) => adm.id);
    const monthRows = adminIds.length
      ? await this.leadRepo
          .createQueryBuilder('lead')
          .select('lead.adminId', 'adminId')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`,
            'success',
          )
          .where('lead.adminId IN (:...ids)', { ids: adminIds })
          .andWhere('lead.assignedToAdminAt >= :monthStart', { monthStart })
          .groupBy('lead.adminId')
          .getRawMany()
      : [];
    const totalRows = adminIds.length
      ? await this.leadRepo
          .createQueryBuilder('lead')
          .select('lead.adminId', 'adminId')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`,
            'success',
          )
          .where('lead.adminId IN (:...ids)', { ids: adminIds })
          .groupBy('lead.adminId')
          .getRawMany()
      : [];
    const monthStatsByAdm = new Map(
      monthRows.map((r) => [r.adminId, r]),
    );
    const totalStatsByAdm = new Map(
      totalRows.map((r) => [r.adminId, r]),
    );

    for (let i = 0; i < admins.length; i++) {
      const adm = admins[i];
      const monthStats = monthStatsByAdm.get(adm.id);
      const totalStats = totalStatsByAdm.get(adm.id);

      sheet.addRow({
        no: i + 1,
        firstName: adm.firstName || '',
        lastName: adm.lastName || '',
        email: adm.email,
        phone: adm.phone || '',
        since: this.formatDate(adm.createdAt),
        monthLeads: parseInt(monthStats?.total || '0'),
        monthSuccess: parseInt(monthStats?.success || '0'),
        totalLeads: parseInt(totalStats?.total || '0'),
        totalSuccess: parseInt(totalStats?.success || '0'),
        lastLogin: adm.lastLoginAt ? this.formatDate(adm.lastLoginAt) : '',
      });
    }

    this.styleHeader(sheet);
    this.styleDataRows(sheet, admins.length);
  }

  private async addRopsSheet(workbook: ExcelJS.Workbook) {
    const rops = await this.userRepo.find({
      where: { role: Role.ROP, isActive: true },
      order: { createdAt: 'ASC' },
    });

    const sheet = workbook.addWorksheet('ROPlar', {
      properties: { tabColor: { argb: '7030A0' } },
    });

    sheet.columns = [
      { header: '№', key: 'no', width: 6 },
      { header: 'Ism', key: 'firstName', width: 16 },
      { header: 'Familiya', key: 'lastName', width: 16 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Telefon', key: 'phone', width: 19 },
      { header: 'Ishga kirgan', key: 'since', width: 18 },
      { header: 'Bu oy yangi lidlar', key: 'monthNewLeads', width: 18 },
      { header: 'Bu oy muvaffaqiyatli', key: 'monthSuccess', width: 20 },
      { header: 'Jami yangi lidlar', key: 'totalNewLeads', width: 18 },
      { header: 'Jami muvaffaqiyatli', key: 'totalSuccess', width: 20 },
      { header: 'Oxirgi login', key: 'lastLogin', width: 18 },
    ];

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // BUG-15: ROP stats are global — compute once instead of per row
    const monthStats = await this.leadRepo
      .createQueryBuilder('lead')
      .select('COUNT(*)', 'total')
      .addSelect(`SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`, 'success')
      .where('lead.createdAt >= :monthStart', { monthStart })
      .getRawOne();

    const totalStats = await this.leadRepo
      .createQueryBuilder('lead')
      .select('COUNT(*)', 'total')
      .addSelect(`SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`, 'success')
      .getRawOne();

    for (let i = 0; i < rops.length; i++) {
      const rop = rops[i];

      sheet.addRow({
        no: i + 1,
        firstName: rop.firstName || '',
        lastName: rop.lastName || '',
        email: rop.email,
        phone: rop.phone || '',
        since: this.formatDate(rop.createdAt),
        monthNewLeads: parseInt(monthStats?.total || '0'),
        monthSuccess: parseInt(monthStats?.success || '0'),
        totalNewLeads: parseInt(totalStats?.total || '0'),
        totalSuccess: parseInt(totalStats?.success || '0'),
        lastLogin: rop.lastLoginAt ? this.formatDate(rop.lastLoginAt) : '',
      });
    }

    this.styleHeader(sheet);
    this.styleDataRows(sheet, rops.length);
  }

  // 3. OVOZLI BACKUP (Call recordings)
  private async sendAudioBackup(dateStr: string) {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const calls = await this.callRepo
      .createQueryBuilder('call')
      .leftJoinAndSelect('call.operator', 'operator')
      .leftJoinAndSelect('call.lead', 'lead')
      .leftJoinAndSelect('lead.country', 'country')
      .leftJoinAndSelect('lead.vacancy', 'vacancy')
      .where('call.recordingPath IS NOT NULL')
      .andWhere("call.recordingPath != ''")
      .andWhere('call.createdAt >= :threeDaysAgo', { threeDaysAgo })
      .andWhere('call.duration > 0')
      .orderBy('call.createdAt', 'DESC')
      .getMany();

    if (calls.length === 0) {
      await this.bot.sendMessage(
        this.chatId,
        `🎙 *Ovozli backup*\n\n📅 ${dateStr}\n⚠️ Oxirgi 3 kunda ovozli yozuv topilmadi\n\n#germany #audio #backup`,
        { parse_mode: 'Markdown' },
      );
      return;
    }

    await this.bot.sendMessage(
      this.chatId,
      `🎙 *Ovozli backup boshlandi*\n\n📅 ${dateStr}\n🔊 Jami: ${calls.length} ta audio\n\n#germany #audio #backup`,
      { parse_mode: 'Markdown' },
    );

    let sent = 0;
    for (const call of calls) {
      try {
        const audioPath = this.resolveAudioPath(call.recordingPath);
        if (!fs.existsSync(audioPath)) continue;

        const operatorName = call.operator
          ? `${call.operator.firstName || ''} ${call.operator.lastName || ''}`.trim()
          : call.operatorName || "Noma'lum";

        const leadName = call.lead
          ? `${call.lead.firstName || ''} ${call.lead.lastName || ''}`.trim()
          : call.leadName || "Noma'lum";

        const leadAge = call.lead?.age ? `${call.lead.age} yosh` : '';
        const leadPhone = call.leadPhone || call.lead?.phone || '';

        const countryName = call.lead?.country?.name
          || call.lead?.targetCountry
          || '';

        const vacancyName = call.lead?.vacancy?.title
          || call.lead?.targetJob
          || '';

        const callDate = this.formatDateTime(call.createdAt);
        const duration = this.formatDuration(call.duration);

        // Use HTML parse mode to avoid Markdown escaping issues
        const esc = (s: string) =>
          s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const caption = [
          `🎙 <b>Suhbat yozuvi</b>`,
          ``,
          `👤 Operator: ${esc(operatorName)}`,
          `📋 Lead: ${esc(leadName)}${leadAge ? ` | ${leadAge}` : ''}${leadPhone ? ` | ${leadPhone}` : ''}`,
          countryName ? `🌍 Davlat: ${esc(countryName)}` : '',
          vacancyName ? `💼 Vakansiya: ${esc(vacancyName)}` : '',
          `📅 Vaqt: ${callDate}`,
          `⏱ Davomiyligi: ${duration}`,
        ]
          .filter(Boolean)
          .join('\n');

        await this.bot.sendAudio(this.chatId, audioPath, {
          caption,
          parse_mode: 'HTML',
          title: `${operatorName} - ${leadName}`,
          performer: operatorName,
        });
        sent++;

        // Longer sleep to avoid 429 rate limits
        await this.sleep(2000);
      } catch (err) {
        // Retry on 429 rate limit
        if (err.message?.includes('429')) {
          const retryMatch = err.message.match(/retry after (\d+)/);
          const retrySec = retryMatch ? parseInt(retryMatch[1], 10) + 2 : 15;
          this.logger.warn(`Rate limit, ${retrySec}s kutilmoqda...`);
          await this.sleep(retrySec * 1000);
          try {
            const audioPath = this.resolveAudioPath(call.recordingPath);
            const esc2 = (s: string) =>
              s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const operName = call.operator
              ? `${call.operator.firstName || ''} ${call.operator.lastName || ''}`.trim()
              : call.operatorName || "Noma'lum";
            const lName = call.lead
              ? `${call.lead.firstName || ''} ${call.lead.lastName || ''}`.trim()
              : call.leadName || "Noma'lum";
            await this.bot.sendAudio(this.chatId, audioPath, {
              caption: `🎙 ${esc2(operName)} → ${esc2(lName)}`,
              title: `${operName} - ${lName}`,
              performer: operName,
            });
            sent++;
          } catch (retryErr) {
            this.logger.warn(`Audio retry ham yuborilmadi (${call.id}): ${retryErr.message}`);
          }
        } else {
          this.logger.warn(`Audio yuborilmadi (${call.id}): ${err.message}`);
        }
      }
    }

    this.logger.log(`Audio backup: ${sent}/${calls.length} ta yuborildi`);
  }

  // HELPERS
  private resolveAudioPath(recordingPath: string): string {
    // Only use the basename to prevent path traversal
    const filename = path.basename(recordingPath);
    // Ensure it's a .wav file
    if (!filename.endsWith('.wav')) {
      throw new Error('Invalid recording path');
    }
    // Asterisk recordings are saved to /var/spool/asterisk/recording/
    return path.join('/var/spool/asterisk/recording', filename);
  }

  private formatDate(d: Date | string): string {
    const date = new Date(d);
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  private formatDateTime(d: Date | string): string {
    const date = new Date(d);
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
  }

  private formatDuration(seconds: number): string {
    if (!seconds) return '0s';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  private getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      new: 'Yangi',
      assigned_to_operator: 'Operatorda',
      no_answer: 'Javob bermadi',
      reprocess: 'Qayta ishlash',
      cancelled: 'Bekor qilindi',
      blocked: 'Bloklangan',
      success_by_operator: 'Operator muvaffaqiyat',
      assigned_to_admin: 'Yangi lid',
      in_progress: 'Jarayonda',
      waiting_documents: 'Hujjat kutilmoqda',
      reject_by_admin: 'Rad etildi',
      payment_returned: "To'lov qaytarildi",
      successfully: 'Muvaffaqiyatli',
      contract_given: 'Shartnoma berildi',
      deposit_paid: "Depozit to'lov qildi",
      submitted_migration: 'Migratsiyaga topshirildi',
      permit_received: 'Ruxsatnoma keldi',
      visa_submitted: 'Vizaga topshirildi',
      visa_ready: 'Viza tayyor',
      departed: "Jo'nab ketdi",
      visa_rejected: 'Viza rad etildi',
      problematic: 'Muammolilar',
    };
    return map[status] || status;
  }

  private getSourceLabel(source: string): string {
    const map: Record<string, string> = {
      global_link: 'Global link',
      vacancy_link: 'Vakansiya link',
      incoming_call: "Kiruvchi qo'ng'iroq",
      manual: "Qo'lda",
    };
    return map[source] || source || '';
  }

  private styleHeader(sheet: ExcelJS.Worksheet) {
    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '2F5496' },
      };
      cell.font = { color: { argb: 'FFFFFF' }, bold: true, size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });
    sheet.getRow(1).height = 24;
  }

  private styleDataRows(sheet: ExcelJS.Worksheet, count: number) {
    for (let i = 2; i <= count + 1; i++) {
      sheet.getRow(i).eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'D9D9D9' } },
          bottom: { style: 'thin', color: { argb: 'D9D9D9' } },
          left: { style: 'thin', color: { argb: 'D9D9D9' } },
          right: { style: 'thin', color: { argb: 'D9D9D9' } },
        };
        cell.alignment = { vertical: 'middle' };
      });
      if (i % 2 === 0) {
        sheet.getRow(i).eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'F2F7FB' },
          };
        });
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
