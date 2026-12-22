import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UserPanel } from '../../user-panel/entities/user-panel.entity';

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3001')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    credentials: true,
  },
  namespace: '/',
})
export class NotificationGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private logger = new Logger('NotificationGateway');
  private connectedUsers = new Map<string, string[]>(); // userId -> socketIds[]
  private userRoles = new Map<string, string>(); // userId -> role

  // Lazy-loaded asterisk service to avoid circular dependency
  private asteriskService: any = null;

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserPanel)
    private readonly userPanelRepo: Repository<UserPanel>,
  ) {}

  /**
   * Set asterisk service reference (called from AsteriskModule to resolve circular dep)
   */
  setAsteriskService(service: any) {
    this.asteriskService = service;
  }

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
  }

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`Client ${client.id} - no token, disconnecting`);
        client.disconnect();
        return;
      }

      const decoded = this.jwtService.verify(token, {
        secret: this.configService.get('jwt.accessSecret'),
        algorithms: ['HS256'],
      });
      const userId = decoded.sub || decoded.id;

      if (!userId) {
        client.disconnect();
        return;
      }

      // Check if the account is still active. Client (user-panel) tokens use
      // the user_panels table, staff tokens use users.
      if (decoded.role === 'user') {
        const panel = await this.userPanelRepo.findOne({
          where: { id: userId },
        });
        if (!panel || !panel.isActive) {
          this.logger.warn(
            `User panel ${userId} is inactive or not found, disconnecting`,
          );
          client.disconnect();
          return;
        }
      } else {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user || !user.isActive) {
          this.logger.warn(
            `User ${userId} is inactive or not found, disconnecting`,
          );
          client.disconnect();
          return;
        }
      }

      // Store user-socket mapping
      client.data.userId = userId;
      client.data.role = decoded.role;
      client.join(`user_${userId}`);
      client.join(`role_${decoded.role}`);

      const existing = this.connectedUsers.get(userId) || [];
      existing.push(client.id);
      this.connectedUsers.set(userId, existing);
      this.userRoles.set(userId, decoded.role);

      // Update lastLoginAt so "Oxirgi online" stays accurate
      if (decoded.role !== 'user') {
        this.userRepo
          .update(userId, { lastLoginAt: new Date() })
          .catch(() => {});
      }

      this.logger.log(
        `User ${userId} (${decoded.role}) connected - socket ${client.id}`,
      );

      // Faqat operator ulanganida — Asterisk queue'ga dinamik qo'shish (ROP queue'ga qo'shilmaydi)
      if (decoded.role === 'operator' && this.asteriskService) {
        this.userRepo
          .findOne({ where: { id: userId } })
          .then((user) => {
            if (user?.sipExtension) {
              // DB da faqat raqam saqlangan bo'lsa "operator" prefix qo'shish
              const ext = /^\d+$/.test(user.sipExtension)
                ? `operator${user.sipExtension}`
                : user.sipExtension;
              const memberName = `${user.firstName} ${user.lastName}`.trim();
              this.asteriskService
                .addToQueue(ext, memberName)
                .then(() =>
                  this.logger.log(
                    `Operator ${ext} (${memberName}) queue'ga qo'shildi`,
                  ),
                )
                .catch((e: any) =>
                  this.logger.warn(
                    `Queue'ga qo'shishda xato: ${e.message || e}`,
                  ),
                );
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      this.logger.warn(`Client ${client.id} - invalid token, disconnecting`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId;
    if (userId) {
      const role = this.userRoles.get(userId);
      const sockets = this.connectedUsers.get(userId) || [];
      const filtered = sockets.filter((id) => id !== client.id);
      if (filtered.length > 0) {
        this.connectedUsers.set(userId, filtered);
      } else {
        this.connectedUsers.delete(userId);
        this.userRoles.delete(userId);

        // Update lastLoginAt when fully disconnected so "Oxirgi online" is accurate
        if (role !== 'user') {
          this.userRepo
            .update(userId, { lastLoginAt: new Date() })
            .catch(() => {});
        }

        // Operator ning barcha sessiyalari uzilganida — queue'dan olib tashlash
        if (role === 'operator' && this.asteriskService) {
          this.userRepo
            .findOne({ where: { id: userId } })
            .then((user) => {
              if (user?.sipExtension) {
                const ext = /^\d+$/.test(user.sipExtension)
                  ? `operator${user.sipExtension}`
                  : user.sipExtension;
                this.asteriskService
                  .removeFromQueue(ext)
                  .then(() =>
                    this.logger.log(`Operator ${ext} queue'dan olib tashlandi`),
                  )
                  .catch((e: any) =>
                    this.logger.warn(
                      `Queue'dan olib tashlashda xato: ${e.message || e}`,
                    ),
                  );
              }
            })
            .catch(() => {});
        }
      }
      this.logger.log(`User ${userId} disconnected - socket ${client.id}`);
    }
  }

  /**
   * Send a new task notification to a specific user (ROP)
   */
  sendTaskToUser(userId: string, task: Record<string, unknown> | object) {
    this.server.to(`user_${userId}`).emit('new-task', task);
    this.logger.log(`Task sent to user ${userId}`);
  }

  /**
   * Send a generic notification to a specific user
   */
  sendNotificationToUser(
    userId: string,
    notification: Record<string, unknown> | object,
  ) {
    this.server.to(`user_${userId}`).emit('new-notification', notification);
  }

  /**
   * Send a chat message to a specific user (admin → user-panel or user-panel → admin)
   */
  sendMessageToUser(userId: string, message: Record<string, unknown> | object) {
    this.server.to(`user_${userId}`).emit('new-message', message);
    this.logger.log(`Message sent to user ${userId}`);
  }

  /**
   * P3: only chat participants may relay typing/read events.
   * - user (client panel) may target only their own assigned admin;
   * - admin may target only user panels assigned to that admin;
   * - other staff roles and cross-chat targets are ignored.
   */
  private async canRelayChatEvent(
    client: Socket,
    targetUserId: string,
  ): Promise<boolean> {
    const senderId = client.data?.userId;
    const role = client.data?.role;
    if (!senderId || !targetUserId || !role) return false;

    if (role === 'user') {
      const panel = await this.userPanelRepo.findOne({
        where: { id: senderId },
        select: ['id', 'assignedAdminId'],
      });
      return !!panel?.assignedAdminId && panel.assignedAdminId === targetUserId;
    }

    if (role === 'admin') {
      // Mirrors AdminService.getConversations: an admin participates in chats
      // assigned to them and in shared conversations that already have history.
      const panel = await this.userPanelRepo
        .createQueryBuilder('panel')
        .where('panel.id = :targetUserId', { targetUserId })
        .andWhere(
          '(panel.assignedAdminId = :senderId OR EXISTS (SELECT 1 FROM user_messages um WHERE um.user_panel_id = panel.id))',
          { senderId },
        )
        .getOne();
      return !!panel;
    }

    return false;
  }

  /**
   * Handle typing indicator
   */
  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { targetUserId: string; isTyping: boolean },
  ) {
    if (!data?.targetUserId || !this.connectedUsers.has(data.targetUserId)) {
      return;
    }
    if (!(await this.canRelayChatEvent(client, data.targetUserId))) {
      this.logger.warn(
        `Blocked typing relay from ${client.data?.userId} (${client.data?.role}) to ${data.targetUserId}: not a chat participant`,
      );
      return;
    }
    this.server.to(`user_${data.targetUserId}`).emit('user-typing', {
      userId: client.data.userId,
      isTyping: data.isTyping,
    });
  }

  /**
   * Handle message read receipt via WebSocket
   */
  @SubscribeMessage('message-read')
  async handleMessageRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { messageId: string; targetUserId: string },
  ) {
    if (!data?.targetUserId || !this.connectedUsers.has(data.targetUserId)) {
      return;
    }
    if (!(await this.canRelayChatEvent(client, data.targetUserId))) {
      this.logger.warn(
        `Blocked message-read relay from ${client.data?.userId} (${client.data?.role}) to ${data.targetUserId}: not a chat participant`,
      );
      return;
    }
    this.server.to(`user_${data.targetUserId}`).emit('message-read', {
      messageId: data.messageId,
      readBy: client.data.userId,
    });
  }

  /**
   * Check if a user is currently online
   */
  isUserOnline(userId: string): boolean {
    return this.connectedUsers.has(userId);
  }

  // ==================== TELEPHONY EVENTS ====================

  /**
   * Send incoming call notification to operators.
   * If assignedOperatorId is set (sticky routing), only notify that operator + admin/rop.
   * Otherwise, notify all operators.
   */
  sendIncomingCall(data: {
    channel?: string;
    callerNumber: string;
    recordId?: string | null;
    leadId?: string;
    leadName?: string;
    leadFirstName?: string;
    leadLastName?: string;
    leadCountry?: string;
    leadJob?: string;
    leadAge?: number;
    leadStatus?: string;
    assignedOperatorId?: string;
    assignedOperatorSip?: string;
  }) {
    const { assignedOperatorId, assignedOperatorSip, ...callData } = data;
    const payload = {
      ...callData,
      assignedOperatorId: assignedOperatorId || null,
    };

    // Sticky routing: when a lead has an assigned operator, only that operator
    // (plus ROPs for oversight) gets the popup — not every operator on shift.
    // Unassigned calls still go to all operators so the team can grab them.
    let emitted = 0;
    try {
      if (assignedOperatorId) {
        this.server.to(`user_${assignedOperatorId}`).emit('incoming-call', payload);
        this.server.to('role_rop').emit('incoming-call', payload);
        emitted = (this.connectedUsers.get(assignedOperatorId)?.length || 0)
          + Array.from(this.userRoles.values()).filter((r) => r === 'rop').length;
      } else {
        this.server.to('role_operator').emit('incoming-call', payload);
        this.server.to('role_rop').emit('incoming-call', payload);
        emitted = Array.from(this.userRoles.values()).filter(
          (r) => r === 'operator' || r === 'rop',
        ).length;
      }
    } catch {
      // Server may not be initialized yet — fail quietly
    }

    this.logger.log(
      `Incoming call → ${assignedOperatorId ? `user_${assignedOperatorId} + ROPs` : 'all operators + ROPs'} (~${emitted} clients): ${data.callerNumber} (lead: ${data.leadName || 'unknown'}${assignedOperatorSip ? `, sip: ${assignedOperatorSip}` : ''})`,
    );
  }

  /**
   * Send call state change to a specific user
   */
  sendCallStateChanged(
    userId: string,
    data: { callId: string; status: string; duration?: number },
  ) {
    this.server.to(`user_${userId}`).emit('call-state-changed', data);
  }

  /**
   * Send call ended notification to a specific user
   */
  sendCallEnded(
    userId: string,
    data: {
      callId: string;
      duration: number;
      status: string;
      leadId?: string;
    },
  ) {
    this.server.to(`user_${userId}`).emit('call-ended', data);
  }

  /**
   * Get online operators for Asterisk queue sync.
   * ROP is excluded — only operators take incoming calls.
   */
  getOnlineOperators(): Array<{
    userId: string;
    role: string;
    socketIds: string[];
  }> {
    const result: Array<{
      userId: string;
      role: string;
      socketIds: string[];
    }> = [];

    for (const [userId, socketIds] of this.connectedUsers) {
      if (!socketIds.length) continue;
      const role = this.userRoles.get(userId) || '';
      // ROP kiruvchi qo'ng'iroqlar queue'siga qo'shilmaydi — faqat operator
      if (role !== 'operator') continue;
      result.push({ userId, role, socketIds: [...socketIds] });
    }

    return result;
  }
}
