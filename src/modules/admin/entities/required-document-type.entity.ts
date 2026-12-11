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
import { User } from '../../core/users/entities';

@Entity('required_document_types')
@Index(['position'])
export class RequiredDocumentType {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column()
  name: string;
  @Column({ nullable: true })
  description: string;
  @Column({ name: 'is_required', default: true })
  isRequired: boolean;
  @Column({ name: 'is_active', default: true })
  isActive: boolean;
  @Column({ type: 'int', default: 0 })
  position: number;
  @Column({ name: 'template_file_url', nullable: true })
  templateFileUrl: string;
  @Column({ name: 'template_file_name', nullable: true })
  templateFileName: string;
  @Column({ name: 'template_file_size', nullable: true })
  templateFileSize: number;
  @Column({ name: 'created_by_id', nullable: true })
  createdById: string;
  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
