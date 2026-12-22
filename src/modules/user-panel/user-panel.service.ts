import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserPanel, UserDocument, UserMessage } from './entities';
import { Notification } from '../core/shared/entities';
import { RequiredDocumentType } from '../admin/entities';
import { LeadStatus } from '../../common/constants/lead-status.constant';
import * as bcrypt from 'bcrypt';
import {
  DocumentFilterDto,
  UploadDocumentDto,
  UpdateProfileDto,
  SendUserMessageDto,
  ChangePasswordDto,
} from './dto';
import { NotificationGateway } from '../core/gateway';

const MESSAGE_PAGE_DEFAULT = 50;
const MESSAGE_PAGE_MAX = 100;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class UserPanelService {
  constructor(
    @InjectRepository(UserPanel)
    private userPanelRepository: Repository<UserPanel>,
    @InjectRepository(UserDocument)
    private documentRepository: Repository<UserDocument>,
    @InjectRepository(UserMessage)
    private messageRepository: Repository<UserMessage>,
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(RequiredDocumentType)
    private requiredDocTypeRepository: Repository<RequiredDocumentType>,
    private notificationGateway: NotificationGateway,
  ) {}

  async getDashboard(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const totalDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id },
    });

    const pendingDocuments = await this.documentRepository.count({
      where: {
        userPanelId: userPanel.id,
        status: 'pending',
        uploadedBy: 'user',
      },
    });

    const approvedDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id, status: 'approved' },
    });

    const rejectedDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id, status: 'rejected' },
    });

    const unreadMessages = await this.messageRepository.count({
      where: {
        userPanelId: userPanel.id,
        senderType: 'admin',
        isRead: false,
      },
    });

    const templateDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id, isTemplate: true },
    });

    return {
      profile: {
        fullName: userPanel.fullName,
        email: userPanel.email,
        phone: userPanel.phone,
      },
      visa: {
        status: userPanel.visaStatus,
        updatedAt: userPanel.visaStatusUpdatedAt,
        targetCountry: userPanel.lead?.targetCountry,
        targetJob: userPanel.lead?.targetJob,
      },
      documents: {
        total: totalDocuments,
        pending: pendingDocuments,
        approved: approvedDocuments,
        rejected: rejectedDocuments,
        templates: templateDocuments,
      },
      unreadMessages,
    };
  }

  async getVisaStatus(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    return {
      visaStatus: userPanel.visaStatus,
      visaStatusUpdatedAt: userPanel.visaStatusUpdatedAt,
      targetCountry: userPanel.lead?.targetCountry,
      targetJob: userPanel.lead?.targetJob,
      applicationDate: userPanel.createdAt,
    };
  }

  async getMyDocuments(userPanelId: string, filters: DocumentFilterDto) {
    const query = this.documentRepository
      .createQueryBuilder('doc')
      .where('doc.userPanelId = :userPanelId', { userPanelId });

    if (filters.status) {
      query.andWhere('doc.status = :status', { status: filters.status });
    }

    if (filters.documentType) {
      query.andWhere('doc.documentType = :documentType', {
        documentType: filters.documentType,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const total = await query.getCount();
    const documents = await query
      .orderBy('doc.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { data: documents, meta: { total, page, limit } };
  }
  //
  async uploadDocument(
    userPanelId: string,
    dto: UploadDocumentDto,
    file?: Express.Multer.File,
  ) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
    });
    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const document = await this.documentRepository.save({
      userPanelId,
      documentType: dto.documentType,
      title: dto.title,
      fileUrl:
        dto.fileUrl || (file ? `uploads/documents/${file.filename}` : ''),
      fileName: dto.fileName || (file ? file.originalname : ''),
      fileSize: file?.size || 0,
      mimeType: file?.mimetype || '',
      description: dto.description,
      uploadedBy: 'user',
      uploadedById: userPanelId,
      status: 'pending',
      isTemplate: false,
    });

    // Adminga notification
    if (userPanel.assignedAdminId) {
      await this.notificationRepository.save({
        userId: userPanel.assignedAdminId,
        title: 'Yangi hujjat yuklandi',
        message: `Mijoz "${dto.title}" hujjatini yukladi`,
        type: 'document',
        category: 'document',
        entityId: document.id,
      });
    }

    return document;
  }

  async deleteDocument(userPanelId: string, documentId: string) {
    const document = await this.documentRepository.findOne({
      where: { id: documentId, userPanelId },
    });

    if (!document) throw new NotFoundException('Hujjat topilmadi');

    // Faqat user yuklagan va pending holatdagi hujjatlarni o'chirish mumkin
    if (document.uploadedBy !== 'user') {
      throw new BadRequestException(
        "Faqat o'zingiz yuklagan hujjatlarni o'chirish mumkin",
      );
    }
    if (document.status === 'approved') {
      throw new BadRequestException("Tasdiqlangan hujjatni o'chirib bo'lmaydi");
    }

    await this.documentRepository.remove(document);
    return { message: "Hujjat o'chirildi" };
  }

  async getDocument(userPanelId: string, documentId: string) {
    const document = await this.documentRepository.findOne({
      where: { id: documentId, userPanelId },
    });

    if (!document) throw new NotFoundException('Hujjat topilmadi');
    return document;
  }

  /**
   * B3: cursor-paginated chat history (newest window first, ASC inside window).
   * `before` is the id of the oldest message already loaded; `nextCursor`
   * points to the next older page when `hasMore` is true.
   */
  async getMessages(
    userPanelId: string,
    options: { before?: string; limit?: number } = {},
  ) {
    const rawLimit = Number(options.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.trunc(rawLimit), MESSAGE_PAGE_MAX)
        : MESSAGE_PAGE_DEFAULT;

    let anchor: { id: string; createdAt: Date } | null = null;
    if (options.before) {
      if (!UUID_PATTERN.test(options.before)) {
        throw new BadRequestException("Noto'g'ri before kursori");
      }
      anchor = await this.messageRepository.findOne({
        where: { id: options.before, userPanelId },
        select: ['id', 'createdAt'],
      });
      if (!anchor) {
        throw new BadRequestException("Noto'g'ri before kursori");
      }
    }

    const qb = this.messageRepository
      .createQueryBuilder('message')
      .where('message.userPanelId = :userPanelId', { userPanelId });

    if (anchor) {
      qb.andWhere(
        '(message.createdAt < :anchorCreatedAt OR (message.createdAt = :anchorCreatedAt AND message.id < :anchorId))',
        { anchorCreatedAt: anchor.createdAt, anchorId: anchor.id },
      );
    }

    const rows = await qb
      .orderBy('message.createdAt', 'DESC')
      .addOrderBy('message.id', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit).reverse();
    const nextCursor = hasMore && data.length > 0 ? data[0].id : null;

    return { data, hasMore, nextCursor };
  }

  async markMessageRead(userPanelId: string, messageId: string) {
    const message = await this.messageRepository.findOne({
      where: { id: messageId, userPanelId },
    });
    if (!message) throw new NotFoundException('Xabar topilmadi');

    await this.messageRepository.update(messageId, {
      isRead: true,
      readAt: new Date(),
    });
    return { message: "O'qildi deb belgilandi" };
  }

  async sendMessage(userPanelId: string, dto: SendUserMessageDto) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
    });
    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const message = await this.messageRepository.save({
      userPanelId,
      senderType: 'user',
      senderId: userPanelId,
      message: dto.message,
      attachmentUrl: dto.attachmentUrl,
    });

    // Adminga notification
    let targetAdminId = userPanel.assignedAdminId;

    // Agar admin biriktirilmagan bo'lsa, birinchi admin roli bor userni topish
    if (!targetAdminId) {
      const adminUser = await this.userPanelRepository.manager
        .getRepository('User')
        .findOne({ where: { role: 'admin', isActive: true } });
      if (adminUser) {
        targetAdminId = (adminUser as any).id;
      }
    }

    if (targetAdminId) {
      const notification = await this.notificationRepository.save({
        userId: targetAdminId,
        title: 'Yangi xabar',
        message: 'Mijozdan yangi xabar keldi',
        type: 'message',
        category: 'message',
        entityId: message.id,
      });

      // WebSocket orqali real-time notification
      this.notificationGateway.sendNotificationToUser(
        targetAdminId,
        notification,
      );

      // WebSocket orqali real-time xabar yuborish
      this.notificationGateway.sendMessageToUser(targetAdminId, {
        id: message.id,
        userPanelId,
        senderType: 'user',
        senderId: userPanelId,
        message: dto.message,
        attachmentUrl: dto.attachmentUrl,
        isRead: false,
        createdAt: message.createdAt,
      });
    }

    return message;
  }

  async getProfile(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    return {
      id: userPanel.id,
      fullName: userPanel.fullName,
      email: userPanel.email,
      phone: userPanel.phone,
      address: userPanel.address || '',
      emergencyContact: userPanel.emergencyContact || '',
      emergencyPhone: userPanel.emergencyPhone || '',
      visaStatus: userPanel.visaStatus,
      visaStatusUpdatedAt: userPanel.visaStatusUpdatedAt,
      targetCountry: userPanel.lead?.targetCountry,
      targetJob: userPanel.lead?.targetJob,
    };
  }

  async updateProfile(userPanelId: string, dto: UpdateProfileDto) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    // Faqat ruxsat berilgan maydonlarni yangilash
    if (dto.phone !== undefined) userPanel.phone = dto.phone;
    if (dto.address !== undefined) userPanel.address = dto.address;
    if (dto.emergencyContact !== undefined)
      userPanel.emergencyContact = dto.emergencyContact;
    if (dto.emergencyPhone !== undefined)
      userPanel.emergencyPhone = dto.emergencyPhone;

    await this.userPanelRepository.save(userPanel);

    return { message: 'Profil muvaffaqiyatli yangilandi' };
  }

  async changePassword(userPanelId: string, dto: ChangePasswordDto) {
    const userPanel = await this.userPanelRepository
      .createQueryBuilder('panel')
      .addSelect('panel.passwordHash')
      .where('panel.id = :id', { id: userPanelId })
      .getOne();

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const isValidPassword = await bcrypt.compare(
      dto.currentPassword,
      userPanel.passwordHash,
    );
    if (!isValidPassword)
      throw new BadRequestException("Joriy parol noto'g'ri");

    userPanel.passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.userPanelRepository.save(userPanel);

    return { message: "Parol muvaffaqiyatli o'zgartirildi" };
  }

  async getProgress(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    // User panel faqat SUCCESSFULLY bo'lganda yaratiladi,
    // shuning uchun lead bosqichlari doim "completed"
    // Ammo visa jarayoni alohida tracking qilinadi
    const visaStatus = userPanel.visaStatus || 'pending';

    // Visa jarayoni bosqichlari
    const steps = [
      { id: '1', title: 'Ariza topshirildi', status: 'completed' as const },
      { id: '2', title: 'Operator tekshiruvi', status: 'completed' as const },
      { id: '3', title: 'Admin tasdiqlashi', status: 'completed' as const },
      {
        id: '4',
        title: 'Hujjatlar yuklash',
        status:
          visaStatus === 'pending'
            ? ('current' as const)
            : ('completed' as const),
      },
      {
        id: '5',
        title: 'Hujjatlar tekshiruvi',
        status:
          visaStatus === 'processing'
            ? ('current' as const)
            : visaStatus === 'approved'
              ? ('completed' as const)
              : ('pending' as const),
      },
      {
        id: '6',
        title: 'Yakunlandi',
        status:
          visaStatus === 'approved'
            ? ('completed' as const)
            : ('pending' as const),
      },
    ];

    return {
      currentStatus: visaStatus,
      steps,
      updatedAt: userPanel.visaStatusUpdatedAt || userPanel.updatedAt,
    };
  }

  async getStatus(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const totalDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id },
    });

    const approvedDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id, status: 'approved' },
    });

    const rejectedDocuments = await this.documentRepository.count({
      where: { userPanelId: userPanel.id, status: 'rejected' },
    });

    const requiredDocs = await this.getRequiredDocuments(userPanelId);
    const documentsRequired = requiredDocs.length;

    return {
      status: userPanel.visaStatus || 'pending',
      documentsRequired,
      documentsUploaded: totalDocuments,
      documentsApproved: approvedDocuments,
      documentsRejected: rejectedDocuments,
      nextStep:
        approvedDocuments >= documentsRequired
          ? 'Barcha hujjatlar tasdiqlangan'
          : rejectedDocuments > 0
            ? 'Rad etilgan hujjatlarni qaytadan yuklang'
            : totalDocuments < documentsRequired
              ? 'Hujjatlaringizni yuklang'
              : 'Hujjatlar tekshirilmoqda',
    };
  }

  async getNotifications(userPanelId: string) {
    return this.notificationRepository.find({
      where: { userId: userPanelId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async markNotificationRead(userPanelId: string, notificationId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: userPanelId },
    });
    if (!notification) throw new NotFoundException('Bildirishnoma topilmadi');

    await this.notificationRepository.update(notificationId, {
      isRead: true,
      readAt: new Date(),
    });
    return { message: "O'qildi deb belgilandi" };
  }

  async markAllNotificationsRead(userPanelId: string) {
    await this.notificationRepository.update(
      { userId: userPanelId, isRead: false },
      { isRead: true, readAt: new Date() },
    );
    return { message: "Barcha bildirishnomalar o'qildi deb belgilandi" };
  }

  async deleteNotification(userPanelId: string, notificationId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: userPanelId },
    });
    if (!notification) throw new NotFoundException('Bildirishnoma topilmadi');
    await this.notificationRepository.remove(notification);
    return { success: true, message: "Bildirishnoma o'chirildi" };
  }

  async deleteMessageNotifications(userPanelId: string) {
    await this.notificationRepository.delete({
      userId: userPanelId,
      type: 'message',
    });
    return { success: true, message: "Xabar bildirishnomalari o'chirildi" };
  }

  async getRequiredDocuments(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
    });

    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    // Dynamic required documents from DB (admin creates these)
    const docTypes = await this.requiredDocTypeRepository.find({
      where: { isActive: true },
      order: { position: 'ASC', createdAt: 'ASC' },
    });

    // Check which are already uploaded
    const uploadedDocs = await this.documentRepository.find({
      where: { userPanelId, isTemplate: false },
    });

    const uploadedTypes = uploadedDocs.map((d) =>
      d.documentType?.toLowerCase(),
    );

    return docTypes.map((docType) => ({
      id: docType.id,
      name: docType.name,
      description: docType.description,
      isRequired: docType.isRequired,
      isUploaded: uploadedTypes.includes(docType.name?.toLowerCase()),
      templateFileUrl: docType.templateFileUrl,
      templateFileName: docType.templateFileName,
      templateFileSize: docType.templateFileSize,
    }));
  }

  async getTemplateDocuments(userPanelId: string) {
    // Return doc types that have template files attached
    const docTypes = await this.requiredDocTypeRepository.find({
      where: { isActive: true },
      order: { position: 'ASC', createdAt: 'ASC' },
    });

    return docTypes
      .filter((dt) => dt.templateFileUrl)
      .map((dt) => ({
        id: dt.id,
        title: dt.name,
        documentType: dt.name,
        fileUrl: dt.templateFileUrl,
        fileName: dt.templateFileName,
        fileSize: dt.templateFileSize,
        createdAt: dt.createdAt,
      }));
  }

  async getPayments(userPanelId: string) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });
    if (!userPanel) throw new NotFoundException('User Panel topilmadi');

    const lead = userPanel.lead;
    if (
      !lead ||
      (!lead.paymentReceived && !lead.paymentAmount && !lead.paymentStatus)
    ) {
      return [];
    }

    return [
      {
        id: lead.id,
        leadId: lead.id,
        amount: lead.paymentAmount ? Number(lead.paymentAmount) : 0,
        currency: lead.paymentCurrency || 'USD',
        method: lead.paymentMethod || null,
        status:
          lead.paymentStatus || (lead.paymentReceived ? 'confirmed' : 'pending'),
        note: lead.paymentNote || null,
        paidAt: lead.paymentReceivedAt || null,
        createdAt: lead.createdAt,
      },
    ];
  }

  async getPaymentSummary(userPanelId: string) {
    const payments = await this.getPayments(userPanelId);
    const totalPaid = payments
      .filter((p) => p.status === 'confirmed')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalPending = payments
      .filter((p) => p.status === 'pending')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalAmount = totalPaid + totalPending;

    return {
      totalAmount,
      totalPaid,
      totalPending,
      remainingAmount: Math.max(0, totalAmount - totalPaid),
    };
  }
}
