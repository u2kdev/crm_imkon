import { RopService } from './rop.service';

describe('RopService.getNotifications SQL types', () => {
  it('compares the ROP id as text for created_by_id and as uuid for user_id', async () => {
    const where = jest.fn().mockReturnThis();
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where,
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, {
      notificationRepository: { createQueryBuilder: jest.fn(() => qb) },
    });

    const ropId = '11111111-1111-4111-8111-111111111111';
    await service.getNotifications(ropId);

    expect(where).toHaveBeenCalledTimes(1);
    const [sql, params] = where.mock.calls[0] as [string, Record<string, string>];

    expect(sql).toContain('n.createdById = :ropIdText');
    expect(sql).toContain('n.userId = CAST(:ropIdUuid AS uuid)');
    expect(sql).toContain('supervisor_id = CAST(:ropIdUuid AS uuid)');
    expect(sql).not.toMatch(/n\.userId = :ropId\b/);
    expect(params).toEqual({ cat: 'rop_message', ropIdText: ropId, ropIdUuid: ropId });
  });
});
