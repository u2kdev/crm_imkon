import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Country, Job, Questionnaire } from '../../lead-form/entities';
import { User } from '../../users/entities';

/**
 * Vakansiya - ROP tomonidan yaratilgan maxsus ish e'loni
 * TZ v2.0: ROP aniq davlat va vakansiya uchun link yaratadi
 */
@Entity('vacancies')
@Index(['countryId', 'isActive'])
@Index(['createdById'])
export class Vacancy {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  // Qaysi davlatga
  @Column({ name: 'country_id' })
  countryId: string;

  @ManyToOne(() => Country)
  @JoinColumn({ name: 'country_id' })
  country: Country;

  // Qaysi ishga
  @Column({ name: 'job_id', nullable: true })
  jobId: string;

  @ManyToOne(() => Job, { nullable: true })
  @JoinColumn({ name: 'job_id' })
  job: Job;

  // Maosh diapazoni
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

  // Talablar
  @Column({ type: 'text', nullable: true })
  requirements: string;

  // Qo'shimcha shartlar
  @Column({ type: 'jsonb', nullable: true })
  additionalConditions: Record<string, any>;

  // Bu vakansiya uchun kerak bo'ladigan hujjatlar
  @Column({ name: 'required_documents', type: 'jsonb', nullable: true })
  requiredDocuments: string[];

  // Kim yaratdi (ROP)
  @Column({ name: 'created_by_id' })
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Amal qilish muddati
  @Column({ name: 'expires_at', nullable: true })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;

  // Relations
  @OneToMany(() => VacancyLink, (link) => link.vacancy)
  links: VacancyLink[];

  @OneToMany(() => VacancyQuestion, (q) => q.vacancy)
  questions: VacancyQuestion[];
}

/**
 * Vakansiya uchun maxsus link
 * TZ v2.0: ROP har bir vakansiya uchun unique link yaratadi
 */
@Entity('vacancy_links')
@Index(['code'], { unique: true })
@Index(['vacancyId'])
@Index(['isActive', 'expiresAt'])
export class VacancyLink {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Unique short code - URL da ishlatiladi
  @Column({ unique: true })
  code: string;

  @Column({ name: 'vacancy_id' })
  vacancyId: string;

  @ManyToOne(() => Vacancy, (vacancy) => vacancy.links)
  @JoinColumn({ name: 'vacancy_id' })
  vacancy: Vacancy;

  // Link nomi (ROP uchun)
  @Column({ nullable: true })
  name: string;

  // Qaysi ROP yaratdi
  @Column({ name: 'created_by_id' })
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  // Statistika
  @Column({ name: 'total_views', default: 0 })
  totalViews: number;

  @Column({ name: 'total_submissions', default: 0 })
  totalSubmissions: number;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Link amal qilish muddati
  @Column({ name: 'expires_at', nullable: true })
  expiresAt: Date;

  // UTM parametrlari
  @Column({ name: 'utm_source', nullable: true })
  utmSource: string;

  @Column({ name: 'utm_medium', nullable: true })
  utmMedium: string;

  @Column({ name: 'utm_campaign', nullable: true })
  utmCampaign: string;

  // Platforma (telegram, instagram, facebook, whatsapp, other)
  @Column({ nullable: true })
  platform: string;

  // Guruh ID — bir nechta platforma linklarini birlashitirish uchun
  @Column({ name: 'group_id', nullable: true })
  groupId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  /**
   * To'liq URL ni olish
   */
  getFullUrl(baseUrl: string): string {
    return `${baseUrl}/apply/${this.code}`;
  }
}

/**
 * Vakansiyaga bog'liq qo'shimcha savollar
 * ROP vakansiya yaratishda belgilaydi
 */
@Entity('vacancy_questions')
@Index(['vacancyId', 'sortOrder'])
export class VacancyQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'vacancy_id' })
  vacancyId: string;

  @ManyToOne(() => Vacancy, (vacancy) => vacancy.questions)
  @JoinColumn({ name: 'vacancy_id' })
  vacancy: Vacancy;

  @Column()
  question: string;

  // text, select, multiselect, date, number, file
  @Column({ name: 'field_type', default: 'text' })
  fieldType: string;

  // Select/multiselect uchun variantlar
  @Column({ type: 'jsonb', nullable: true })
  options: string[];

  @Column({ name: 'is_required', default: false })
  isRequired: boolean;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
