import { LeadStatus } from '../constants/lead-status.constant';

export interface ILead {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  additionalInfo?: Record<string, any>;
  source: string;
  status: LeadStatus;

  currentAssigneeId?: string;
  operatorId?: string;
  adminId?: string;

  createdAt: Date;
  updatedAt: Date;
}

export interface ILeadHistory {
  id: string;
  leadId: string;
  fromStatus: LeadStatus;
  toStatus: LeadStatus;
  changedById: string;
  comment?: string;
  createdAt: Date;
}

export interface ILeadNote {
  id: string;
  leadId: string;
  authorId: string;
  content: string;
  createdAt: Date;
}

export interface ICallbackSchedule {
  id: string;
  leadId: string;
  operatorId: string;
  scheduledAt: Date;
  isCompleted: boolean;
  createdAt: Date;
}
