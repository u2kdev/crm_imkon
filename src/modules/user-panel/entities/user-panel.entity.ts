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
import { Lead } from '../../core/leads/entities';
import { User } from '../../core/users/entities';
import { Exclude } from 'class-transformer';

/**
 * User Panel - Lead yakunlanganda yaratiladi
 * Login: ism, Parol: tasodifiy bir martalik parol (admin tomonidan bir marta ko'rsatiladi)
 */
@Entity('user_panels')
@Index(['login'], { unique: true })
export class UserPanel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'lead_id', unique: true })
  leadId: string;

  @ManyToOne(() => Lead)
  @JoinColumn({ name: 'lead_id' })
  lead: Lead;

  // Login ma'lumotlari
  @Column({ unique: true })
  login: string; // Odatda ism

  @Column({ name: 'password_hash', select: false })
  @Exclude()
  passwordHash: string;

  // Mijoz ma'lumotlari (Lead dan olinadi)
  @Column({ name: 'full_name' })
  fullName: string;

  @Column()
  phone: string;

  @Column()
  email: string;

  // Viza holati
  @Column({ name: 'visa_status', default: 'pending' })
  visaStatus: string; // pending, processing, approved, rejected

  @Column({ name: 'visa_status_updated_at', nullable: true })
  visaStatusUpdatedAt: Date;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'last_login_at', nullable: true })
  lastLoginAt: Date;

  // Admin kim ishlayotgani
  @Column({ name: 'assigned_admin_id', nullable: true })
  assignedAdminId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'assigned_admin_id' })
  assignedAdmin: User;

  @OneToMany(() => UserDocument, (doc) => doc.userPanel)
  documents: UserDocument[];

  @OneToMany(() => UserMessage, (msg) => msg.userPanel)
  messages: UserMessage[];

  // Avatar rasmi
  @Column({ nullable: true })
  avatar: string;

  // Qo'shimcha profil ma'lumotlari
  @Column({ nullable: true })
  address: string;

  @Column({ name: 'emergency_contact', nullable: true })
  emergencyContact: string;

  @Column({ name: 'emergency_phone', nullable: true })
  emergencyPhone: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;
}

/**
 * User hujjatlari
 */
@Entity('user_documents')
@Index(['userPanelId', 'createdAt'])
export class UserDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_panel_id' })
  userPanelId: string;

  @ManyToOne(() => UserPanel, (panel) => panel.documents)
  @JoinColumn({ name: 'user_panel_id' })
  userPanel: UserPanel;

  // Hujjat turi
  @Column({ name: 'document_type' })
  documentType: string; // passport, photo, diploma, medical, etc.

  @Column()
  title: string;

  @Column({ name: 'file_url' })
  fileUrl: string;

  @Column({ name: 'file_name' })
  fileName: string;

  @Column({ name: 'file_size', nullable: true })
  fileSize: number;

  @Column({ name: 'mime_type', nullable: true })
  mimeType: string;

  @Column({ nullable: true })
  description: string;

  // Kim yukladi: user yoki admin
  @Column({ name: 'uploaded_by' })
  uploadedBy: string; // 'user' | 'admin'

  @Column({ name: 'uploaded_by_id', nullable: true })
  uploadedById: string;

  // Hujjat holati
  @Column({ default: 'pending' })
  status: string; // pending, approved, rejected

  @Column({ name: 'rejection_reason', nullable: true })
  rejectionReason: string;

  // Namuna hujjat (Admin yuklaydi)
  @Column({ name: 'is_template', default: false })
  isTemplate: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

/**
 * User xabarlari (Admin <-> User)
 */
@Entity('user_messages')
@Index(['userPanelId', 'createdAt'])
export class UserMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_panel_id' })
  userPanelId: string;

  @ManyToOne(() => UserPanel, (panel) => panel.messages)
  @JoinColumn({ name: 'user_panel_id' })
  userPanel: UserPanel;

  // Kimdan: user yoki admin
  @Column({ name: 'sender_type' })
  senderType: string; // 'user' | 'admin'

  @Column({ name: 'sender_id', nullable: true })
  senderId: string;

  @Column({ type: 'text' })
  message: string;

  // Fayl biriktirish
  @Column({ name: 'attachment_url', nullable: true })
  attachmentUrl: string;

  @Column({ name: 'is_read', default: false })
  isRead: boolean;

  @Column({ name: 'read_at', nullable: true })
  readAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
