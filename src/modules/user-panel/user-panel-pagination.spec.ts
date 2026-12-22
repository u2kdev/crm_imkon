import { BadRequestException } from '@nestjs/common';
import { UserPanelService } from './user-panel.service';

const PANEL_ID = '11111111-1111-4111-8111-111111111111';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function makeQb(rows: any[]) {
  const qb: any = {
    where: jest.fn(() => qb),
    andWhere: jest.fn(() => qb),
    orderBy: jest.fn(() => qb),
    addOrderBy: jest.fn(() => qb),
    take: jest.fn(() => qb),
    getMany: jest.fn(async () => rows),
  };
  return qb;
}

function makeService(opts: {
  findOne?: jest.Mock;
  rows?: any[];
}) {
  const qb = makeQb(opts.rows ?? []);
  const messageRepository = {
    findOne: opts.findOne ?? jest.fn(async () => null),
    createQueryBuilder: jest.fn(() => qb),
  };
  const service = new UserPanelService(
    {} as any,
    {} as any,
    messageRepository as any,
    {} as any,
    {} as any,
    {} as any,
  );
  return { service, messageRepository, qb };
}

describe('UserPanelService.getMessages - cursor pagination (B3)', () => {
  it('returns the latest 50 messages in ASC order with hasMore and cursor', async () => {
    // Repository DESC rows: newest is id 51, oldest is id 1.
    const rows = Array.from({ length: 51 }, (_, i) => ({
      id: uuid(51 - i),
      createdAt: new Date(2026, 0, 1, 0, 50 - i),
    }));
    const { service, messageRepository, qb } = makeService({ rows });

    const res = await service.getMessages(PANEL_ID);

    expect(messageRepository.createQueryBuilder).toHaveBeenCalledWith('message');
    expect(qb.where).toHaveBeenCalledWith(
      'message.userPanelId = :userPanelId',
      { userPanelId: PANEL_ID },
    );
    expect(qb.andWhere).not.toHaveBeenCalled();
    expect(qb.orderBy).toHaveBeenCalledWith('message.createdAt', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('message.id', 'DESC');
    expect(qb.take).toHaveBeenCalledWith(51);

    expect(res.hasMore).toBe(true);
    expect(res.data).toHaveLength(50);
    // Window is reversed to ASC: oldest loaded (id 2) first, newest (id 51) last.
    expect(res.data[0].id).toBe(uuid(2));
    expect(res.data[49].id).toBe(uuid(51));
    expect(res.nextCursor).toBe(uuid(2));
  });

  it('loads older page before a cursor using createdAt + id tie-breaker', async () => {
    const anchorId = uuid(2);
    const anchorCreatedAt = new Date(2026, 0, 1, 0, 48);
    const findOne = jest.fn(async () => ({
      id: anchorId,
      createdAt: anchorCreatedAt,
    }));
    const rows = [
      { id: uuid(2), createdAt: anchorCreatedAt },
      { id: uuid(1), createdAt: new Date(2026, 0, 1, 0, 47) },
    ];
    const { service, qb } = makeService({ findOne, rows });

    const res = await service.getMessages(PANEL_ID, { before: anchorId });

    expect(findOne).toHaveBeenCalledWith({
      where: { id: anchorId, userPanelId: PANEL_ID },
      select: ['id', 'createdAt'],
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      '(message.createdAt < :anchorCreatedAt OR (message.createdAt = :anchorCreatedAt AND message.id < :anchorId))',
      { anchorCreatedAt, anchorId },
    );
    expect(res.hasMore).toBe(false);
    expect(res.data.map((m: any) => m.id)).toEqual([uuid(1), uuid(2)]);
    expect(res.nextCursor).toBeNull();
  });

  it('returns no cursor on the last page even with an anchor', async () => {
    const anchorId = uuid(100);
    const rows = Array.from({ length: 10 }, (_, i) => ({
      id: uuid(100 - i),
      createdAt: new Date(2026, 0, 1, 0, i),
    }));
    const { service } = makeService({
      rows,
      findOne: jest.fn(async () => ({
        id: anchorId,
        createdAt: new Date(2026, 0, 1, 0, 0),
      })),
    });

    const res = await service.getMessages(PANEL_ID, { before: anchorId });

    expect(res.hasMore).toBe(false);
    expect(res.nextCursor).toBeNull();
    expect(res.data).toHaveLength(10);
  });

  it('clamps limit: default 50, max 100, invalid falls back to default', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({
      id: uuid(i + 1),
      createdAt: new Date(2026, 0, 1, 0, i),
    }));

    const big = makeService({ rows });
    await big.service.getMessages(PANEL_ID, { limit: 500 });
    expect(big.qb.take).toHaveBeenCalledWith(101);

    const zero = makeService({ rows });
    await zero.service.getMessages(PANEL_ID, { limit: 0 });
    expect(zero.qb.take).toHaveBeenCalledWith(51);

    const nan = makeService({ rows });
    await nan.service.getMessages(PANEL_ID, { limit: Number.NaN });
    expect(nan.qb.take).toHaveBeenCalledWith(51);

    const custom = makeService({ rows });
    await custom.service.getMessages(PANEL_ID, { limit: 10 });
    expect(custom.qb.take).toHaveBeenCalledWith(11);
  });

  it('rejects a malformed before cursor without querying', async () => {
    const { service, messageRepository } = makeService({ rows: [] });

    await expect(
      service.getMessages(PANEL_ID, { before: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(messageRepository.findOne).not.toHaveBeenCalled();
    expect(messageRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it("rejects a cursor that does not belong to the user's panel", async () => {
    const { service, qb } = makeService({
      findOne: jest.fn(async () => null),
      rows: [],
    });

    await expect(
      service.getMessages(PANEL_ID, { before: uuid(5) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(qb.getMany).not.toHaveBeenCalled();
  });
});
