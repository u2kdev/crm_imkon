import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  VersionColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Lead } from '../../leads/entities';
import { User } from '../../users/entities';

export enum CallType {
  INCOMING = 'incoming',
  OUTGOING = 'outgoing',
}

export enum CallStatus {
  RINGING = 'ringing',
  ANSWERED = 'answered',
  MISSED = 'missed',
  BUSY = 'busy',
  FAILED = 'failed',
  NO_ANSWER = 'no_answer',
  CANCELLED = 'cancelled',
}

export enum CallbackStatus {
  NONE = 'none',
  PENDING = 'pending',
  CALLED_BACK = 'called_back',
  NOT_NEEDED = 'not_needed',
}

@Entity('call_records')
@Index(['createdAt'])
@Index(['operatorId', 'createdAt'])
@Index(['leadId'])
@Index(['leadPhone'])
@Index(['status'])
@Index(['type'])
@Index(['leadPhone', 'status', 'createdAt'])
// BUG-15: cleanupStuckRecords polls by status + created_at
@Index(['status', 'createdAt'])
export class CallRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // ========== OPERATOR ==========
  @Column({ name: 'operator_id', nullable: true })
  operatorId: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'operator_id' })
  operator: User;

  @Column({ name: 'operator_name', nullable: true })
  operatorName: string;

  // ========== LEAD ==========
  @Column({ name: 'lead_id', nullable: true })
  leadId: string;

  @ManyToOne(() => Lead, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  @Column({ name: 'lead_name', nullable: true })
  leadName: string;

  @Column({ name: 'lead_phone' })
  leadPhone: string;

  // ========== CALL DATA ==========
  @Column({
    type: 'enum',
    enum: CallType,
    default: CallType.OUTGOING,
  })
  type: CallType;

  @Column({
    type: 'enum',
    enum: CallStatus,
    default: CallStatus.RINGING,
  })
  status: CallStatus;

  @Column({ default: 0 })
  duration: number; // seconds

  @Column({ name: 'recording_path', nullable: true })
  recordingPath: string;

  @Column({ name: 'asterisk_channel', nullable: true })
  asteriskChannel: string;

  @Column({ name: 'asterisk_unique_id', nullable: true })
  asteriskUniqueId: string;

  @Column({ nullable: true })
  comment: string;

  // ========== CALLBACK TRACKING ==========
  @Column({
    name: 'callback_status',
    type: 'enum',
    enum: CallbackStatus,
    default: CallbackStatus.NONE,
  })
  callbackStatus: CallbackStatus;

  @Column({ name: 'callback_operator_id', nullable: true })
  callbackOperatorId: string;

  @Column({ name: 'callback_at', nullable: true })
  callbackAt: Date;

  // ========== OPTIMISTIC LOCKING ==========
  @VersionColumn()
  version: number;

  // ========== TIMESTAMPS ==========
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ name: 'answered_at', nullable: true })
  answeredAt: Date;

  @Column({ name: 'ended_at', nullable: true })
  endedAt: Date;
}
