import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';

interface StageOverrides {
  id?: string;
  name?: string;
  slug?: string;
  createdById?: string | null;
  position?: number;
}

function makeStage(over: StageOverrides = {}) {
  return {
    id: 's1',
    name: 'Stage 1',
    slug: 'stage-1',
    color: '#0D9DC7',
    icon: 'CircleDot',
    parentStatus: 'assigned_to_admin',
    position: 0,
    isActive: true,
    createdById: 'admin1',
    ...over,
  };
}

function makeService(opts: {
  stage?: any;
  stages?: any[];
} = {}) {
  const qb: any = {};
  for (const m of ['update', 'set', 'where', 'andWhere', 'execute']) {
    qb[m] = jest.fn(() => qb);
  }
  qb.execute.mockResolvedValue({ affected: 1 });
  const leadRepository = { createQueryBuilder: jest.fn(() => qb) };
  const kanbanStageRepository = {
    findOne: jest.fn(async () => opts.stage ?? null),
    find: jest.fn(async () => opts.stages ?? []),
    remove: jest.fn(async (s: any) => s),
    save: jest.fn(async (s: any) => s),
    update: jest.fn(async () => ({ affected: 1 })),
  };
  const service = Object.create(AdminService.prototype) as AdminService;
  Object.assign(service, { leadRepository, kanbanStageRepository });
  return { service, leadRepository, kanbanStageRepository, qb };
}

describe('AdminService.deleteKanbanStage - Kanban column ownership (B2)', () => {
  it("resets only the caller's leads and removes the caller's column", async () => {
    const { service, qb, kanbanStageRepository } = makeService({
      stage: makeStage(),
    });

    const res = await service.deleteKanbanStage('s1', 'admin1');

    expect(qb.set).toHaveBeenCalledWith({ adminStage: null });
    expect(qb.where).toHaveBeenCalledWith('admin_stage = :slug', {
      slug: 'stage-1',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('admin_id = :adminId', {
      adminId: 'admin1',
    });
    expect(kanbanStageRepository.remove).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ success: true });
  });

  it("refuses to delete another admin's column and touches nothing", async () => {
    const { service, qb, kanbanStageRepository, leadRepository } = makeService(
      { stage: makeStage({ createdById: 'admin2' }) },
    );

    await expect(
      service.deleteKanbanStage('s1', 'admin1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(leadRepository.createQueryBuilder).not.toHaveBeenCalled();
    expect(qb.execute).not.toHaveBeenCalled();
    expect(kanbanStageRepository.remove).not.toHaveBeenCalled();
  });

  it('allows deleting a legacy column with no owner, still scoped to own leads', async () => {
    const { service, qb, kanbanStageRepository } = makeService({
      stage: makeStage({ createdById: null }),
    });

    await service.deleteKanbanStage('s1', 'admin2');

    expect(qb.andWhere).toHaveBeenCalledWith('admin_id = :adminId', {
      adminId: 'admin2',
    });
    expect(kanbanStageRepository.remove).toHaveBeenCalledTimes(1);
  });

  it('throws 404 for a missing column', async () => {
    const { service } = makeService({ stage: null });
    await expect(
      service.deleteKanbanStage('missing', 'admin1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AdminService.updateKanbanStage - Kanban column ownership', () => {
  it("updates the caller's own column", async () => {
    const stage = makeStage();
    const { service, kanbanStageRepository } = makeService({ stage });

    const saved = await service.updateKanbanStage(
      's1',
      { name: 'Renamed', color: '#fff' },
      'admin1',
    );

    expect(kanbanStageRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Renamed', color: '#fff' }),
    );
    expect(saved.name).toBe('Renamed');
  });

  it("refuses to update another admin's column", async () => {
    const { service, kanbanStageRepository } = makeService({
      stage: makeStage({ createdById: 'admin2' }),
    });

    await expect(
      service.updateKanbanStage('s1', { name: 'Hacked' }, 'admin1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(kanbanStageRepository.save).not.toHaveBeenCalled();
  });

  it('allows updating a legacy column with no owner', async () => {
    const { service, kanbanStageRepository } = makeService({
      stage: makeStage({ createdById: null }),
    });
    await service.updateKanbanStage('s1', { name: 'Legacy' }, 'admin2');
    expect(kanbanStageRepository.save).toHaveBeenCalled();
  });
});

describe('AdminService.reorderKanbanStages - Kanban column ownership', () => {
  it('reorders own and legacy columns', async () => {
    const { service, kanbanStageRepository } = makeService({
      stages: [
        makeStage({ id: 's1', createdById: 'admin1' }),
        makeStage({ id: 's2', slug: 'stage-2', createdById: null }),
      ],
    });

    await service.reorderKanbanStages(
      [
        { id: 's1', position: 5 },
        { id: 's2', position: 6 },
      ],
      'admin1',
    );

    expect(kanbanStageRepository.find).toHaveBeenCalledWith({
      where: { id: expect.anything() },
    });
    expect(kanbanStageRepository.update).toHaveBeenCalledWith('s1', {
      position: 5,
    });
    expect(kanbanStageRepository.update).toHaveBeenCalledWith('s2', {
      position: 6,
    });
  });

  it("rejects the whole request when any column belongs to another admin", async () => {
    const { service, kanbanStageRepository } = makeService({
      stages: [
        makeStage({ id: 's1', createdById: 'admin1' }),
        makeStage({ id: 's2', slug: 'stage-2', createdById: 'admin2' }),
      ],
    });

    await expect(
      service.reorderKanbanStages(
        [
          { id: 's1', position: 1 },
          { id: 's2', position: 2 },
        ],
        'admin1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(kanbanStageRepository.update).not.toHaveBeenCalled();
  });

  it('returns early for an empty list without querying', async () => {
    const { service, kanbanStageRepository } = makeService();
    await expect(
      service.reorderKanbanStages([], 'admin1'),
    ).resolves.toEqual({ success: true });
    expect(kanbanStageRepository.find).not.toHaveBeenCalled();
  });
});

describe('AdminController passes the current admin to Kanban mutations', () => {
  it('forwards adminId for reorder, update and delete', async () => {
    const adminService = {
      reorderKanbanStages: jest.fn(),
      updateKanbanStage: jest.fn(),
      deleteKanbanStage: jest.fn(),
    };
    const controller = new AdminController(adminService as any);

    const stages = [{ id: 's1', position: 1 }];
    await controller.reorderKanbanStages({ stages }, 'admin-7');
    await controller.updateKanbanStage('s1', { name: 'X' }, 'admin-7');
    await controller.deleteKanbanStage('s1', 'admin-7');

    expect(adminService.reorderKanbanStages).toHaveBeenCalledWith(
      stages,
      'admin-7',
    );
    expect(adminService.updateKanbanStage).toHaveBeenCalledWith(
      's1',
      { name: 'X' },
      'admin-7',
    );
    expect(adminService.deleteKanbanStage).toHaveBeenCalledWith('s1', 'admin-7');
  });
});
