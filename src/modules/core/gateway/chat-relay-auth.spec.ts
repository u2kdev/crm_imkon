import { NotificationGateway } from './notification.gateway';

function makeGateway(opts: {
  findOne?: jest.Mock;
  getOne?: jest.Mock;
}) {
  const findOne = opts.findOne ?? jest.fn(async () => null);
  const getOne = opts.getOne ?? jest.fn(async () => null);
  const qb: any = {
    where: jest.fn(() => qb),
    andWhere: jest.fn(() => qb),
    getOne,
  };
  const createQueryBuilder = jest.fn(() => qb);
  const userPanelRepo = { findOne, createQueryBuilder };
  const gateway = new NotificationGateway(
    {} as any,
    {} as any,
    {} as any,
    userPanelRepo as any,
  );
  const emit = jest.fn();
  const to = jest.fn(() => ({ emit }));
  const connectedUsers = new Map<string, string[]>([
    ['admin-1', ['s-admin-1']],
    ['admin-2', ['s-admin-2']],
    ['panel-1', ['s-panel-1']],
    ['panel-2', ['s-panel-2']],
  ]);
  Object.assign(gateway as any, {
    server: { to },
    connectedUsers,
    userRoles: new Map(),
    logger: { warn: jest.fn(), log: jest.fn(), error: jest.fn() },
  });
  return { gateway, to, emit, userPanelRepo, qb, findOne, getOne };
}

function client(userId: string, role: string) {
  return { id: 'socket-1', data: { userId, role } } as any;
}

describe('NotificationGateway chat relay authorization (P3)', () => {
  it('allows a user to send typing to their assigned admin', async () => {
    const findOne = jest.fn(async () => ({
      id: 'panel-1',
      assignedAdminId: 'admin-1',
    }));
    const { gateway, to, emit } = makeGateway({ findOne });

    await gateway.handleTyping(client('panel-1', 'user'), {
      targetUserId: 'admin-1',
      isTyping: true,
    });

    expect(findOne).toHaveBeenCalledWith({
      where: { id: 'panel-1' },
      select: ['id', 'assignedAdminId'],
    });
    expect(to).toHaveBeenCalledWith('user_admin-1');
    expect(emit).toHaveBeenCalledWith('user-typing', {
      userId: 'panel-1',
      isTyping: true,
    });
  });

  it("blocks a user from typing to another admin's room", async () => {
    const findOne = jest.fn(async () => ({
      id: 'panel-1',
      assignedAdminId: 'admin-1',
    }));
    const { gateway, to, emit } = makeGateway({ findOne });

    await gateway.handleTyping(client('panel-1', 'user'), {
      targetUserId: 'admin-2',
      isTyping: true,
    });

    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect((gateway as any).logger.warn).toHaveBeenCalled();
  });

  it('blocks a user without an assigned admin', async () => {
    const findOne = jest.fn(async () => ({
      id: 'panel-1',
      assignedAdminId: null,
    }));
    const { gateway, to, emit } = makeGateway({ findOne });

    await gateway.handleMessageRead(client('panel-1', 'user'), {
      messageId: 'm-1',
      targetUserId: 'admin-1',
    });

    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('allows an admin to relay typing/read only to a chat they participate in', async () => {
    const getOne = jest.fn(
      async (): Promise<{ id: string } | null> => ({ id: 'panel-1' }),
    );
    const { gateway, to, emit, qb } = makeGateway({ getOne });

    await gateway.handleTyping(client('admin-1', 'admin'), {
      targetUserId: 'panel-1',
      isTyping: false,
    });
    expect(qb.where).toHaveBeenCalledWith('panel.id = :targetUserId', {
      targetUserId: 'panel-1',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      '(panel.assignedAdminId = :senderId OR EXISTS (SELECT 1 FROM user_messages um WHERE um.user_panel_id = panel.id))',
      { senderId: 'admin-1' },
    );
    expect(to).toHaveBeenCalledWith('user_panel-1');
    expect(emit).toHaveBeenCalledWith('user-typing', {
      userId: 'admin-1',
      isTyping: false,
    });

    to.mockClear();
    emit.mockClear();
    getOne.mockResolvedValue(null);
    await gateway.handleMessageRead(client('admin-1', 'admin'), {
      messageId: 'm-1',
      targetUserId: 'panel-2',
    });
    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect((gateway as any).logger.warn).toHaveBeenCalled();
  });

  it('allows an admin to send message-read to a chat they participate in', async () => {
    const getOne = jest.fn(async () => ({ id: 'panel-1' }));
    const { gateway, to, emit } = makeGateway({ getOne });

    await gateway.handleMessageRead(client('admin-1', 'admin'), {
      messageId: 'm-42',
      targetUserId: 'panel-1',
    });

    expect(to).toHaveBeenCalledWith('user_panel-1');
    expect(emit).toHaveBeenCalledWith('message-read', {
      messageId: 'm-42',
      readBy: 'admin-1',
    });
  });

  it('blocks non-admin staff roles from relaying chat events', async () => {
    const findOne = jest.fn(async () => ({
      id: 'panel-1',
      assignedAdminId: 'rop-1',
    }));
    const getOne = jest.fn(async () => ({ id: 'panel-1' }));
    const { gateway, to, emit, userPanelRepo } = makeGateway({
      findOne,
      getOne,
    });

    for (const role of ['rop', 'ceo', 'operator']) {
      await gateway.handleTyping(client(`${role}-1`, role), {
        targetUserId: 'panel-1',
        isTyping: true,
      });
      await gateway.handleMessageRead(client(`${role}-1`, role), {
        messageId: 'm-1',
        targetUserId: 'panel-1',
      });
    }

    expect(findOne).not.toHaveBeenCalled();
    expect(getOne).not.toHaveBeenCalled();
    expect(userPanelRepo.createQueryBuilder).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect((gateway as any).logger.warn).toHaveBeenCalledTimes(6);
  });

  it('ignores events addressed to offline users without querying roles', async () => {
    const findOne = jest.fn();
    const getOne = jest.fn();
    const { gateway, to, emit } = makeGateway({ findOne, getOne });

    await gateway.handleTyping(client('panel-1', 'user'), {
      targetUserId: 'offline-admin',
      isTyping: true,
    });
    await gateway.handleMessageRead(client('admin-1', 'admin'), {
      messageId: 'm-1',
      targetUserId: 'offline-panel',
    });

    expect(findOne).not.toHaveBeenCalled();
    expect(getOne).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('does not treat a regular user table id as a panel when authorizing admin relays', async () => {
    // Admin query is scoped by panel id; unrelated/soft-deleted panels yield null.
    const getOne = jest.fn(async () => null);
    const { gateway, to, emit } = makeGateway({ getOne });

    await gateway.handleTyping(client('admin-1', 'admin'), {
      targetUserId: 'panel-2',
      isTyping: true,
    });

    expect(to).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect((gateway as any).logger.warn).toHaveBeenCalled();
  });
});
