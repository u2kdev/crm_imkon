import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../core/users/entities';
import { Lead } from '../../core/leads/entities';
import { decimalTransformer } from '../../../common/transformers/decimal.transformer';

/**
 * Xarajatlar (CEO nazorat qiladi)
 */
@Entity('expenses')
@Index(['category', 'createdAt'])
export class Expense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ default: 'UZS' })
  currency: string;

  // salary, marketing, office, other
  @Column()
  category: string;

  @Column({ name: 'expense_date' })
  expenseDate: Date;

  // Bog'liq xodim (masalan, oylik)
  @Column({ name: 'related_user_id', nullable: true })
  relatedUserId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'related_user_id' })
  relatedUser: User;

  @Column({ name: 'created_by_id' })
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

/**
 * Daromadlar - Lead asosida hisoblash
 */
@Entity('incomes')
@Index(['leadId'])
@Index(['createdAt'])
export class Income {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lead_id', nullable: true })
  leadId: string;

  @ManyToOne(() => Lead, { nullable: true })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ default: 'UZS' })
  currency: string;

  // service, commission, other
  @Column()
  category: string;

  @Column({ name: 'income_date' })
  incomeDate: Date;

  @Column({ name: 'created_by_id' })
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

/**
 * Xodim samaradorligi
 */
@Entity('employee_performance')
@Index(['userId', 'periodDate'])
export class EmployeePerformance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  // Davr (kun/oy)
  @Column({ name: 'period_date', type: 'date' })
  periodDate: Date;

  @Column({ name: 'period_type', default: 'daily' })
  periodType: string; // daily, weekly, monthly

  // Ko'rsatkichlar
  @Column({ name: 'assigned_count', default: 0 })
  assignedCount: number;

  @Column({ name: 'completed_count', default: 0 })
  completedCount: number;

  @Column({ name: 'rejected_count', default: 0 })
  rejectedCount: number;

  @Column({ name: 'success_count', default: 0 })
  successCount: number;

  // Foiz hisobda
  @Column({
    name: 'conversion_rate',
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  conversionRate: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
