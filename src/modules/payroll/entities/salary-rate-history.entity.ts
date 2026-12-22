import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { decimalTransformer } from '../../../common/transformers/decimal.transformer';

/**
 * BUG-03: immutable history of salary / bonus-per-lead rates.
 * Each row is a snapshot effective from `effectiveFrom`, so changing a rate
 * never rewrites payroll for past months.
 */
@Entity('salary_rate_history')
@Index(['userId', 'effectiveFrom'])
export class SalaryRateHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  salary: number;

  @Column({
    name: 'bonus_per_lead',
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  bonusPerLead: number;

  @Column({ name: 'changed_by_id', type: 'uuid', nullable: true })
  changedById: string | null;

  @Column({ name: 'effective_from', type: 'timestamptz' })
  effectiveFrom: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
