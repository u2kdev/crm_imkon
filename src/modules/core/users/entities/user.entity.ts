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
import { Exclude } from 'class-transformer';
import { Role } from '../../../../common/constants/roles.constant';

@Entity('users')
@Index(['role', 'isActive'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  @Exclude()
  password: string;

  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name' })
  lastName: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  avatar: string;

  @Column({ type: 'enum', enum: Role })
  role: Role;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Supervisor (kim boshqaradi)
  @Column({ name: 'supervisor_id', nullable: true })
  supervisorId: string;

  @ManyToOne(() => User, (user) => user.subordinates, { nullable: true })
  @JoinColumn({ name: 'supervisor_id' })
  supervisor: User;

  @OneToMany(() => User, (user) => user.supervisor)
  subordinates: User[];

  // Oylik (CEO belgilaydi)
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  salary: number;

  // SIP extension (e.g. operator1, operator2, etc.)
  @Column({ name: 'sip_extension', nullable: true })
  sipExtension: string;

  // Kim yaratdi
  @Column({ name: 'created_by_id', nullable: true })
  createdById: string;

  // KPI sozlamalari (ROP uchun)
  @Column({ name: 'kpi_settings', type: 'jsonb', nullable: true })
  kpiSettings: Record<string, any>;

  @Column({ name: 'last_login_at', nullable: true })
  lastLoginAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;

  // Virtual property
  get fullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }
}
