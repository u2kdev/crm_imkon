import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Germany Live vakansiyasi
 * Kompaniya o'zi uchun ishchi qidirish uchun joylaydigan vakansiya
 */
@Entity('gl_vacancies')
export class GlVacancy {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ nullable: true })
  company: string;

  @Column({ nullable: true })
  location: string;

  @Column({ name: 'salary_from', type: 'decimal', nullable: true })
  salaryFrom: number;

  @Column({ name: 'salary_to', type: 'decimal', nullable: true })
  salaryTo: number;

  @Column({ nullable: true, default: 'EUR' })
  currency: string;

  @Column({ type: 'text', nullable: true })
  requirements: string;

  @Column({ name: 'contact_info', nullable: true })
  contactInfo: string;

  @Column({ name: 'image_url', nullable: true })
  imageUrl: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', nullable: true })
  createdBy: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
