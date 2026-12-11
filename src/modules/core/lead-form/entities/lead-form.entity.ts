import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
} from 'typeorm';

/**
 * Davlatlar (Admin CRUD qiladi)
 */
@Entity('countries')
export class Country {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  code: string; // UZ, RU, KZ, etc.

  @Column({ name: 'flag_url', nullable: true })
  flagUrl: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @OneToMany(() => Job, (job) => job.country)
  jobs: Job[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;
}

/**
 * Ishlar (Davlatga bog'liq, Admin CRUD qiladi)
 */
@Entity('jobs')
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'country_id' })
  countryId: string;

  @ManyToOne(() => Country, (country) => country.jobs)
  @JoinColumn({ name: 'country_id' })
  country: Country;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'text', nullable: true })
  requirements: string;

  // Oylik maosh diapazoni
  @Column({
    name: 'salary_from',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  salaryFrom: number;

  @Column({
    name: 'salary_to',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  salaryTo: number;

  @Column({ nullable: true })
  currency: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @OneToMany(() => Questionnaire, (q) => q.job)
  questionnaires: Questionnaire[];

  @OneToMany(() => JobType, (jt) => jt.job)
  jobTypes: JobType[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;
}

/**
 * Anketa savollari (Ishga bog'liq, Admin CRUD qiladi)
 */
@Entity('questionnaires')
export class Questionnaire {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'job_id' })
  jobId: string;

  @ManyToOne(() => Job, (job) => job.questionnaires)
  @JoinColumn({ name: 'job_id' })
  job: Job;

  @Column()
  question: string;

  // Savol turi: text, select, multiselect, date, number, file
  @Column({ name: 'field_type', default: 'text' })
  fieldType: string;

  // Select/multiselect uchun variantlar
  @Column({ type: 'jsonb', nullable: true })
  options: string[];

  // Group tipe uchun nested questions
  @Column({ type: 'jsonb', nullable: true })
  data?: Record<string, any>;

  @Column({ name: 'is_required', default: false })
  isRequired: boolean;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

/**
 * Ish turlari (Kasbga bog'liq, Admin CRUD qiladi)
 * Masalan: Qurilish → Opolubka, Armatura, Gipsakarton
 */
@Entity('job_types')
export class JobType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'job_id' })
  jobId: string;

  @ManyToOne(() => Job, (job) => job.jobTypes)
  @JoinColumn({ name: 'job_id' })
  job: Job;

  @Column()
  title: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
