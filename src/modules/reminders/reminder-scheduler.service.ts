import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { Reminder, Notification } from '../core/shared/entities';
import { NotificationGateway } from '../core/gateway';

const PRE_ALERT_MS = 5 * 60 * 1000; // 5 daqiqa oldin
const DUE_LOOKBACK_MS = 10 * 60 * 1000; // server qayta ishga tushsa, 10 daqiqagacha kechikkanlarini ham yuboramiz

type AlertKind = 'pre' | 'due';

/**
 * Barcha rollar (CEO, ROP, Admin, Operator) eslatmalari uchun:
 * vaqtidan 5 daqiqa oldin va aynan vaqtida bildirishnoma (socket + DB) yuboradi.
 * Takroriy yuborilmasligi notifications jadvali orqali tekshiriladi
 * (category = 'reminder', entityId = reminder.id, metadata.kind/reminderDate).
 */
@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name);
  private isRunning = false;

  constructor(
    @InjectRepository(Reminder)
    private readonly reminderRepository: Repository<Reminder>,
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  @Cron('*/30 * * * * *')
  async checkReminders() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.processReminders();
    } catch (err) {
      this.logger.error(`Eslatmalarni tekshirishda xatolik: ${err}`);
    } finally {
      this.isRunning = false;
    }
  }

  private async processReminders() {
    const now = new Date();
    const reminders = await this.reminderRepository.find({
      where: {
        isCompleted: false,
        reminderDate: Between(
          new Date(now.getTime() - DUE_LOOKBACK_MS),
          new Date(now.getTime() + PRE_ALERT_MS),
        ),
      },
    });
    if (reminders.length === 0) return;

    const sent = await this.notificationRepository.find({
      where: {
        category: 'reminder',
        entityId: In(reminders.map((r) => r.id)),
      },
      select: ['id', 'entityId', 'metadata'],
    });
    const sentKeys = new Set(
      sent.map(
        (n) => `${n.entityId}:${n.metadata?.kind}:${n.metadata?.reminderDate}`,
      ),
    );

    for (const reminder of reminders) {
      const date = new Date(reminder.reminderDate);
      const kind: AlertKind = date.getTime() <= now.getTime() ? 'due' : 'pre';
      const key = `${reminder.id}:${kind}:${date.toISOString()}`;
      if (sentKeys.has(key)) continue;

      await this.sendAlert(reminder, kind, date, now);
    }
  }

  private async sendAlert(
    reminder: Reminder,
    kind: AlertKind,
    date: Date,
    now: Date,
  ) {
    const minutesLeft = Math.max(
      1,
      Math.ceil((date.getTime() - now.getTime()) / 60000),
    );
    const title =
      kind === 'pre'
        ? `⏰ ${minutesLeft} daqiqadan keyin: ${reminder.title}`
        : `🔔 Eslatma vaqti keldi: ${reminder.title}`;

    const notification = await this.notificationRepository.save(
      this.notificationRepository.create({
        userId: reminder.userId,
        title,
        message: reminder.description || '',
        type: 'warning',
        category: 'reminder',
        entityId: reminder.id,
        metadata: {
          kind,
          reminderId: reminder.id,
          reminderDate: date.toISOString(),
          leadId: reminder.leadId || null,
        },
      }),
    );

    this.notificationGateway.sendNotificationToUser(
      reminder.userId,
      notification,
    );
    this.logger.log(
      `Eslatma (${kind}) yuborildi: reminder=${reminder.id} user=${reminder.userId}`,
    );
  }
}
