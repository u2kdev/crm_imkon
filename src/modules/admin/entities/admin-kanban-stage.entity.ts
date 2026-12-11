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
import { LeadStatus } from '../../../common/constants/lead-status.constant';
import { User } from '../../core/users/entities';

@Entity('admin_kanban_stages')
@Index(['parentStatus', 'position'])
export class AdminKanbanStage {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column()
  name: string;
  @Column({ unique: true })
  slug: string;
  @Column({ default: '#6366f1' })
  color: string;
  @Column({ default: 'CircleDot' })
  icon: string;
  @Column({ name: 'parent_status', type: 'enum', enum: LeadStatus })
  parentStatus: LeadStatus;
  @Column({ type: 'int', default: 0 })
  position: number;
  @Column({ name: 'created_by_id', nullable: true })
  createdById: string;
  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;
  @Column({ name: 'is_active', default: true })
  isActive: boolean;
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
