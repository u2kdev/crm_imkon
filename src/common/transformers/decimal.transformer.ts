import { ValueTransformer } from 'typeorm';

/**
 * BUG-13: PostgreSQL returns `decimal`/`numeric` columns as strings via `pg`.
 * This transformer converts them to numbers on read so arithmetic and JSON
 * output are consistent, while passing values through unchanged on write.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | string | null) => value,
  from: (value?: string | number | null) => {
    if (value === null || value === undefined || value === '') return value;
    const num = Number(value);
    return Number.isNaN(num) ? value : num;
  },
};
