import { CallRecordService } from './call-record.service';

function makeService(record: any) {
  const qb: any = {};
  for (const m of [
    'where',
    'andWhere',
    'leftJoinAndSelect',
    'orderBy',
    'addOrderBy',
  ]) {
    qb[m] = jest.fn(() => qb);
  }
  qb.getOne = jest.fn().mockResolvedValue(record);
  const callRecordRepo = {
    createQueryBuilder: jest.fn(() => qb),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const service = new CallRecordService(callRecordRepo as any);
  return { service, qb, callRecordRepo };
}

describe('CallRecordService.linkLeadToRecentCall deterministic ordering', () => {
  it('breaks createdAt ties by id and links the newest unlinked call', async () => {
    const { service, qb, callRecordRepo } = makeService({ id: 'call-new' });

    await service.linkLeadToRecentCall('+998901234567', 'lead-1', 'Lead');

    expect(qb.orderBy).toHaveBeenCalledWith('cr.createdAt', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('cr.id', 'DESC');
    expect(callRecordRepo.update).toHaveBeenCalledWith('call-new', {
      leadId: 'lead-1',
      leadName: 'Lead',
    });
  });

  it('does nothing when there is no recent unlinked call', async () => {
    const { service, callRecordRepo } = makeService(null);

    await service.linkLeadToRecentCall('+998901234567', 'lead-1', 'Lead');

    expect(callRecordRepo.update).not.toHaveBeenCalled();
  });
});

describe('CallRecordService.findLastAnsweredOperatorByPhone ordering', () => {
  it('uses id as a tie-breaker when two answered calls share createdAt', async () => {
    const { service, qb } = makeService({
      id: 'call-2',
      operator: { sipExtension: '3' },
    });

    const ext = await service.findLastAnsweredOperatorByPhone('901234567');

    expect(qb.orderBy).toHaveBeenCalledWith('cr.createdAt', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('cr.id', 'DESC');
    expect(ext).toBe('3');
  });
});
