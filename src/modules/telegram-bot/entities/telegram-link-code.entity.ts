import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

/**
 * Xodimning CRM kabinetini Telegram bot orqali ulash uchun bir martalik kod.
 * Kod hash ko'rinishida saqlanadi, 10 daqiqa amal qiladi va faqat bir marta
 * ishlatilishi mumkin.
 */
@Entity('telegram_link_codes')
@Index(['userId'])
export class TelegramLinkCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'code_hash', unique: true })
  codeHash: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
