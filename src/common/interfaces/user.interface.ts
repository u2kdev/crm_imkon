import { Role } from '../constants/roles.constant';

export interface IUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  supervisorId?: string;
  sipExtension?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  [key: string]: unknown;
}

export interface IEmployee extends IUser {
  assignedLeadsCount: number;
  completedLeadsCount: number;
  performanceScore: number;
}
