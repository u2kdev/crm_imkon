import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { GlVacancy } from './gl-vacancy.entity';

/**
 * Germany Live vakansiyaga ariza (CV) yuborish
 */
@Entity('gl_applications')
export class GlApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'vacancy_id' })
  vacancyId: string;

  @ManyToOne(() => GlVacancy, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vacancy_id' })
  vacancy: GlVacancy;

  @Column({ name: 'full_name' })
  fullName: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ name: 'telegram_id', type: 'bigint', nullable: true })
  telegramId: number;

  @Column({ nullable: true })
  username: string;

  @Column({ name: 'cv_file', nullable: true })
  cvFile: string;

  @Column({ type: 'text', nullable: true })
  message: string;

  @Column({ default: 'new' })
  status: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
