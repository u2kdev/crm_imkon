import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { LeadStatus } from '../../../../common/constants/lead-status.constant';
import { decimalTransformer } from '../../../../common/transformers/decimal.transformer';
import { User } from '../../users/entities';
import { Vacancy, VacancyLink } from '../../vacancy/entities';
import { Country, Job } from '../../lead-form/entities/lead-form.entity';
import { LeadCategory } from './lead-category.entity';

/**
 * Lead entity - TZ v2.0 ga mos
 *
 * Workflow: Lead keladi → ROP tayinlaydi → OPERATOR sotadi → ROP tekshiradi → ADMIN yakunlaydi
 */
@Entity('leads')
@Index(['status', 'createdAt'])
@Index(['operatorId', 'status'])
@Index(['operatorId', 'updatedAt'])
@Index(['adminId', 'status'])
@Index(['vacancyLinkId'])
@Index(['phone'])
export class Lead {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // ========== LEAD FORM MA'LUMOTLARI ==========
  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name' })
  lastName: string;

  @Column({ name: 'middle_name', nullable: true })
  middleName: string;

  @Column({ nullable: true })
  email: string;

  @Column()
  phone: string;

  @Column({ name: 'additional_phone', nullable: true })
  additionalPhone: string;

  @Column({ nullable: true })
  age: number;

  @Column({ name: 'birth_date', nullable: true })
  birthDate: Date;

  // ========== MANZIL DAVLAT/VAKANSIYA ==========
  @Column({ name: 'country_id', nullable: true })
  countryId: string;

  @ManyToOne(() => Country, { nullable: true })
  @JoinColumn({ name: 'country_id' })
  country: Country;

  @Column({ name: 'job_id', nullable: true })
  jobId: string;

  @ManyToOne(() => Job, { nullable: true })
  @JoinColumn({ name: 'job_id' })
  job: Job;

  // String formatda (UI uchun)
  @Column({ name: 'target_country', nullable: true })
  targetCountry: string;

  @Column({ name: 'target_job', nullable: true })
  targetJob: string;

  // ========== LINK ORQALI KELGAN BO'LSA ==========
  // Vakansiya linki orqali kelgan bo'lsa
  @Column({ name: 'vacancy_link_id', nullable: true })
  vacancyLinkId: string;

  @ManyToOne(() => VacancyLink, { nullable: true })
  @JoinColumn({ name: 'vacancy_link_id' })
  vacancyLink: VacancyLink;

  // Vakansiya
  @Column({ name: 'vacancy_id', nullable: true })
  vacancyId: string;

  @ManyToOne(() => Vacancy, { nullable: true })
  @JoinColumn({ name: 'vacancy_id' })
  vacancy: Vacancy;

  // ========== KATEGORIYA ==========
  @Column({ name: 'category_id', nullable: true })
  categoryId: string | null;

  @ManyToOne(() => LeadCategory, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'category_id' })
  category: LeadCategory;

  // Lead kelish turi
  @Column({
    name: 'source_type',
    type: 'enum',
    enum: ['global_link', 'vacancy_link', 'manual', 'incoming_call'],
    default: 'global_link',
  })
  sourceType: 'global_link' | 'vacancy_link' | 'manual' | 'incoming_call';

  // UTM parametrlari
  @Column({ name: 'utm_source', nullable: true })
  utmSource: string;

  @Column({ name: 'utm_medium', nullable: true })
  utmMedium: string;

  @Column({ name: 'utm_campaign', nullable: true })
  utmCampaign: string;

  // ========== DINAMIK ANKETA JAVOBLARI ==========
  @Column({ name: 'questionnaire_answers', type: 'jsonb', nullable: true })
  questionnaireAnswers: Record<string, any>;

  // ========== TANLANGAN ISH TURLARI ==========
  @Column({ name: 'selected_job_types', type: 'jsonb', nullable: true })
  selectedJobTypes: string[];

  @Column({ name: 'terms_accepted', default: false })
  termsAccepted: boolean;

  // ========== WORKFLOW MA'LUMOTLARI ==========
  @Column({ type: 'enum', enum: LeadStatus, default: LeadStatus.NEW })
  status: LeadStatus;

  /**
   * Admin sub-stage (kanban uchun).
   * Nullable — agar null bo'lsa lead asosiy status ustunida turadi.
   * Agar qiymat bo'lsa — admin_kanban_stages.slug ga mos keladi.
   */
  @Column({
    name: 'admin_stage',
    nullable: true,
    type: 'varchar',
    default: null,
  })
  adminStage: string | null;

  // Hozirgi role da kim ishlayapti (rop, operator, admin)
  @Column({ name: 'current_role', default: 'rop' })
  currentRole: string;

  @Column({ nullable: true })
  description: string;

  // Legacy source field
  @Column({ default: 'web_form' })
  source: string;

  // ========== OPERATOR BOSQICHI - TO'LOV VA HUJJATLAR ==========
  // Birinchi to'lov qabul qilindi
  @Column({ name: 'payment_received', default: false })
  paymentReceived: boolean;

  @Column({
    name: 'payment_amount',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  paymentAmount: number;

  @Column({ name: 'payment_currency', nullable: true })
  paymentCurrency: string;

  // To'lov usuli (operator_card, telegram, cash, other)
  @Column({ name: 'payment_method', nullable: true })
  paymentMethod: string;

  // To'lov foizi (admin tomonidan kiritiladi, 0-100)
  @Column({ name: 'payment_percent', type: 'int', default: 0 })
  paymentPercent: number;

  @Column({ name: 'payment_received_at', nullable: true })
  paymentReceivedAt: Date;

  @Column({ name: 'payment_received_by_id', nullable: true })
  paymentReceivedById: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'payment_received_by_id' })
  paymentReceivedBy: User;

  // Izoh (to'lov haqida)
  @Column({ name: 'payment_note', type: 'text', nullable: true })
  paymentNote: string;

  // Chek rasmi yo'li (muvaffaqiyatli o'tqazish uchun kerak)
  @Column({ name: 'check_image_path', nullable: true })
  checkImagePath: string;

  // ========== TO'LOV TASDIQLASH WORKFLOW ==========
  // To'lov holati (pending, confirmed, rejected)
  @Column({ name: 'payment_status', nullable: true })
  paymentStatus: string;

  // To'lov tasdiqlangan vaqt
  @Column({ name: 'payment_confirmed_at', nullable: true })
  paymentConfirmedAt: Date;

  // Kim tasdiqladi
  @Column({ name: 'payment_confirmed_by', nullable: true })
  paymentConfirmedBy: string;

  // To'lov rad etilgan vaqt
  @Column({ name: 'payment_rejected_at', nullable: true })
  paymentRejectedAt: Date;

  // Rad etish sababi
  @Column({ name: 'payment_rejected_reason', type: 'text', nullable: true })
  paymentRejectedReason: string;

  // Boshlang'ich hujjatlar yuklandi
  @Column({ name: 'initial_documents_uploaded', default: false })
  initialDocumentsUploaded: boolean;

  // ========== TAYINLANGAN XODIMLAR ==========
  // Operator
  @Column({ name: 'operator_id', nullable: true })
  operatorId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'operator_id' })
  operator: User;

  @Column({ name: 'assigned_to_operator_at', nullable: true })
  assignedToOperatorAt: Date;

  // Admin
  @Column({ name: 'admin_id', nullable: true })
  adminId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'admin_id' })
  admin: User;

  @Column({ name: 'assigned_to_admin_at', nullable: true })
  assignedToAdminAt: Date;

  // ========== QAYTA ISHLASH ==========
  @Column({ name: 'reprocess_count', default: 0 })
  reprocessCount: number;

  @Column({ name: 'reprocess_reason', nullable: true })
  reprocessReason: string;

  @Column({ name: 'next_contact_date', nullable: true })
  nextContactDate: Date;

  // ========== OPERATOR KPI uchun ==========
  // Bu lead operator KPI ga hisoblandi
  @Column({ name: 'counted_for_kpi', default: false })
  countedForKpi: boolean;

  // ========== ADMIN TOMONIDAN YARATILGAN ==========
  /**
   * Admin o'zi yaratgan lead (manual).
   * Oddiy leaddan farq qiladi — operator/ROP bosqichisiz.
   */
  @Column({ name: 'is_admin_created', default: false })
  isAdminCreated: boolean;

  // ========== USER PANEL ==========
  // SUCCESSFULLY bo'lganda yaratiladi
  @Column({ name: 'user_panel_id', nullable: true })
  userPanelId: string;

  @Column({ name: 'user_panel_created_at', nullable: true })
  userPanelCreatedAt: Date;

  // ========== RAD ETILDI / TO'LOV QAYTARILDI RASMLARI ==========
  @Column({ name: 'reject_screenshot_path', nullable: true })
  rejectScreenshotPath: string;

  @Column({ name: 'payment_return_receipt_path', nullable: true })
  paymentReturnReceiptPath: string;

  // ========== AUDIT ==========
  @Column({ name: 'completed_at', nullable: true })
  completedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;

  // ========== RELATIONS ==========
  @OneToMany(() => LeadHistory, (history) => history.lead)
  history: LeadHistory[];

  @OneToMany(() => LeadNote, (note) => note.lead)
  notes: LeadNote[];

  @OneToMany(() => LeadDocument, (doc) => doc.lead)
  documents: LeadDocument[];

  // ========== VIRTUAL PROPERTIES ==========
  get fullName(): string {
    const parts = [this.firstName, this.middleName, this.lastName].filter(
      Boolean,
    );
    return parts.join(' ');
  }
}

/**
 * Lead tarixiy o'zgarishlar
 */
@Entity('lead_history')
@Index(['leadId', 'createdAt'])
@Index(['changedById', 'createdAt'])
// BUG-15: salary/KPI aggregations filter by to_status + created_at
@Index(['toStatus', 'createdAt'])
export class LeadHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lead_id' })
  leadId: string;

  @ManyToOne(() => Lead, (lead) => lead.history, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  @Column({
    name: 'from_status',
    type: 'enum',
    enum: LeadStatus,
    nullable: true,
  })
  fromStatus: LeadStatus;

  @Column({ name: 'to_status', type: 'enum', enum: LeadStatus })
  toStatus: LeadStatus;

  @Column({ name: 'changed_by_id', nullable: true })
  changedById: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'changed_by_id' })
  changedBy: User;

  @Column({ type: 'text', nullable: true })
  comment: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

/**
 * Lead uchun izohlar va qo'ng'iroq natijalari
 */
@Entity('lead_notes')
@Index(['leadId', 'createdAt'])
export class LeadNote {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lead_id' })
  leadId: string;

  @ManyToOne(() => Lead, (lead) => lead.notes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'text' })
  content: string;

  // Qo'ng'iroq natijalari uchun
  @Column({ name: 'call_duration', nullable: true })
  callDuration: number; // sekundlarda

  @Column({ name: 'call_result', nullable: true })
  callResult: string;

  // Qo'ng'iroq audio yozuvi URL
  @Column({ name: 'audio_url', nullable: true })
  audioUrl: string;

  // Note turi (note, call, payment, status_change)
  @Column({ name: 'note_type', default: 'note' })
  noteType: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

/**
 * Lead uchun hujjatlar
 * TZ v2.0: Operator boshlang'ich hujjatlarni yuklaydi
 */
@Entity('lead_documents')
@Index(['leadId'])
@Index(['uploadedById'])
export class LeadDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lead_id' })
  leadId: string;

  @ManyToOne(() => Lead, (lead) => lead.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  // Hujjat nomi (passport, photo, etc.)
  @Column()
  name: string;

  // Hujjat turi
  @Column({ name: 'document_type' })
  documentType: string;

  // Fayl yo'li
  @Column({ name: 'file_path' })
  filePath: string;

  @Column({ name: 'file_name' })
  fileName: string;

  @Column({ name: 'file_size', nullable: true })
  fileSize: number;

  @Column({ name: 'mime_type', nullable: true })
  mimeType: string;

  // Kim yukladi
  @Column({ name: 'uploaded_by_id' })
  uploadedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'uploaded_by_id' })
  uploadedBy: User;

  // Qaysi bosqichda yuklandi (operator, admin, user)
  @Column({ default: 'operator' })
  stage: string;

  // ========== HUJJAT TEKSHIRUVI ==========
  // Hujjat holati (pending, approved, rejected)
  @Column({ default: 'pending' })
  status: string;

  // Ko'rib chiqish izohi
  @Column({ type: 'text', nullable: true })
  comment: string;

  // Ko'rib chiqilgan vaqt
  @Column({ name: 'reviewed_at', nullable: true })
  reviewedAt: Date;

  // Kim ko'rib chiqdi
  @Column({ name: 'reviewed_by_id', nullable: true })
  reviewedById: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewedBy: User;

  // Tasdiqlandi
  @Column({ name: 'is_verified', default: false })
  isVerified: boolean;

  @Column({ name: 'verified_by_id', nullable: true })
  verifiedById: string;

  @Column({ name: 'verified_at', nullable: true })
  verifiedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
