import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities';

/**
 * SHARED ENTITIES - TZ v2.0
 *
 * Utility entitylar:
 * - Reminder - Eslatmalar
 * - Notification - Bildirishnomalar
 * - ActivityLog - Faoliyat loglari
 *
 * Reference data (Country, Job, Questionnaire)
 * lead-form/entities/lead-form.entity.ts da joylashgan
 */

// ============================================
// UTILITY ENTITIES
// ============================================

/**
 * Eslatmalar - barcha xodimlar uchun
 */
@Entity('reminders')
@Index(['userId', 'reminderDate'])
@Index(['userId', 'isCompleted'])
// BUG-15: scheduler polls pending reminders by date every 30s
@Index(['isCompleted', 'reminderDate'])
export class Reminder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'reminder_date' })
  reminderDate: Date;

  // Lead bilan bog'liq bo'lsa
  @Column({ name: 'lead_id', nullable: true })
  leadId: string;

  // Employee bilan bog'liq bo'lsa (CEO reminders)
  @Column({ name: 'employee_id', nullable: true })
  employeeId: string;

  @Column({ name: 'is_completed', default: false })
  isCompleted: boolean;

  @Column({ name: 'completed_at', nullable: true })
  completedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

/**
 * Bildirishnomalar
 */
@Entity('notifications')
@Index(['userId', 'isRead'])
@Index(['userId', 'createdAt'])
// BUG-15: reminder dedupe looks up notifications by category + entity_id
@Index(['category', 'entityId'])
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  message: string;

  // notification, warning, success, error
  @Column({ default: 'notification' })
  type: string;

  // lead, user, system, document
  @Column({ nullable: true })
  category: string;

  @Column({ name: 'entity_id', nullable: true })
  entityId: string;

  @Column({ name: 'is_read', default: false })
  isRead: boolean;

  @Column({ name: 'read_at', nullable: true })
  readAt: Date;

  @Column({ type: 'json', nullable: true })
  metadata: Record<string, any>;

  @Column({ name: 'created_by_id', nullable: true })
  createdById: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

/**
 * Faoliyat loglari (Audit trail)
 */
@Entity('activity_logs')
@Index(['userId', 'createdAt'])
@Index(['entityType', 'entityId'])
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', nullable: true })
  userId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User;

  // create, update, delete, status_change, assign, login, logout
  @Column()
  action: string;

  @Column({ name: 'entity_type', nullable: true })
  entityType: string;

  @Column({ name: 'entity_id', nullable: true })
  entityId: string;

  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, any>;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress: string;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
