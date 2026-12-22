import { OperatorService } from './operator.service';
import { OPERATOR_SUCCESS_STATUSES } from '../../common/constants/lead-status.constant';
import {
  localDayStart,
  localWeekStart,
  localMonthStartDate,
} from '../../common/utils/date.util';

function makeService() {
  const leadRepository: { count: jest.Mock } = {
    count: jest.fn(async () => 0),
  };
  const service = Object.create(OperatorService.prototype) as OperatorService;
  Object.assign(service, {
    leadRepository,
    SUCCESS_STATUSES: OPERATOR_SUCCESS_STATUSES,
  });
  return { service, leadRepository };
}

describe('OperatorService.getMyStats - local boundaries & Monday week start (B4)', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses Monday as the start of the week on a Sunday', async () => {
    // Sunday, 20 Dec 2026 15:30 local time
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 20, 15, 30, 0));
    const { service, leadRepository } = makeService();

    await service.getMyStats('op-1');

    const todayWhere = leadRepository.count.mock.calls[0][0].where;
    const weekWhere = leadRepository.count.mock.calls[1][0].where;
    const monthWhere = leadRepository.count.mock.calls[2][0].where;

    expect(todayWhere.updatedAt.value).toEqual(new Date(2026, 11, 20, 0, 0, 0, 0));
    // Week must start Monday 14 Dec, not Sunday 20 Dec
    expect(weekWhere.updatedAt.value).toEqual(new Date(2026, 11, 14, 0, 0, 0, 0));
    expect(monthWhere.updatedAt.value).toEqual(new Date(2026, 11, 1, 0, 0, 0, 0));
  });

  it('starts the week today when today is Monday', async () => {
    // Monday, 21 Dec 2026 09:15 local time
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 21, 9, 15, 0));
    const { service, leadRepository } = makeService();

    await service.getMyStats('op-1');

    const todayWhere = leadRepository.count.mock.calls[0][0].where;
    const weekWhere = leadRepository.count.mock.calls[1][0].where;

    expect(weekWhere.updatedAt.value).toEqual(new Date(2026, 11, 21, 0, 0, 0, 0));
    expect(weekWhere.updatedAt.value).toEqual(todayWhere.updatedAt.value);
  });

  it('handles week and month crossing into the previous year', async () => {
    // Thursday, 1 Jan 2026 08:00 local time
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 8, 0, 0));
    const { service, leadRepository } = makeService();

    await service.getMyStats('op-1');

    const weekWhere = leadRepository.count.mock.calls[1][0].where;
    const monthWhere = leadRepository.count.mock.calls[2][0].where;

    expect(weekWhere.updatedAt.value).toEqual(new Date(2025, 11, 29, 0, 0, 0, 0));
    expect(monthWhere.updatedAt.value).toEqual(new Date(2026, 0, 1, 0, 0, 0, 0));
  });
});

describe('date.util local boundaries', () => {
  it('localDayStart zeroes time without UTC shift', () => {
    const d = localDayStart(new Date(2026, 11, 21, 23, 59, 59, 999));
    expect(d).toEqual(new Date(2026, 11, 21, 0, 0, 0, 0));
    expect(d.getDate()).toBe(21);
  });

  it('localWeekStart returns Monday for every weekday', () => {
    const expectedMonday = new Date(2026, 11, 14, 0, 0, 0, 0);
    for (let day = 14; day <= 20; day++) {
      const start = localWeekStart(new Date(2026, 11, day, 12, 0, 0));
      expect(start).toEqual(expectedMonday);
      expect(start.getDay()).toBe(1);
    }
    // Next Monday starts a new week
    expect(localWeekStart(new Date(2026, 11, 21, 0, 0, 0))).toEqual(
      new Date(2026, 11, 21, 0, 0, 0, 0),
    );
  });

  it('localMonthStartDate returns the first local day of month', () => {
    const d = localMonthStartDate(new Date(2026, 2, 31, 18, 0, 0));
    expect(d).toEqual(new Date(2026, 2, 1, 0, 0, 0, 0));
  });
});
