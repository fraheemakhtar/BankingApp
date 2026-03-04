export enum UserRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  TELLER = 'TELLER',
  CUSTOMER = 'CUSTOMER'
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  department?: string;
  lastLogin?: Date;
  isActive: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthToken {
  token: string;
  expiresAt: number;
  user: User;
}

export interface Account {
  id: string;
  accountNumber: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'BUSINESS' | 'CREDIT';
  balance: number;
  currency: string;
  ownerId: string;
  ownerName: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
  createdAt: Date;
}

export interface Transaction {
  id: string;
  accountId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'PAYMENT';
  amount: number;
  currency: string;
  description: string;
  timestamp: Date;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  fromAccount?: string;
  toAccount?: string;
  reference: string;
  userId: string;
}

export interface Transfer {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  description: string;
  requiresApproval?: boolean;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  timestamp: Date;
  ipAddress: string;
  details: any;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
}

export enum AuditAction {
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  VIEW_ACCOUNT = 'VIEW_ACCOUNT',
  VIEW_TRANSACTION = 'VIEW_TRANSACTION',
  CREATE_TRANSACTION = 'CREATE_TRANSACTION',
  TRANSFER_FUNDS = 'TRANSFER_FUNDS',
  APPROVE_TRANSACTION = 'APPROVE_TRANSACTION',
  REJECT_TRANSACTION = 'REJECT_TRANSACTION',
  UPDATE_ACCOUNT = 'UPDATE_ACCOUNT',
  CREATE_USER = 'CREATE_USER',
  UPDATE_USER = 'UPDATE_USER',
  DELETE_USER = 'DELETE_USER',
  VIEW_AUDIT_LOG = 'VIEW_AUDIT_LOG',
  EXPORT_DATA = 'EXPORT_DATA',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS'
}

export interface Permission {
  resource: string;
  actions: string[];
}

export interface RolePermissions {
  [UserRole.ADMIN]: Permission[];
  [UserRole.MANAGER]: Permission[];
  [UserRole.TELLER]: Permission[];
  [UserRole.CUSTOMER]: Permission[];
}
