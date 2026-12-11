export interface IDocument {
  id: string;
  leadId: string;
  adminId: string;
  documentType: string;
  filePath: string;
  status: DocumentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export enum DocumentStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  REVIEW = 'review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}
