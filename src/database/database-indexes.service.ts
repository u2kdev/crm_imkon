import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * BUG-15: production runs with TypeORM synchronize: false and there is no
 * migration runner yet, so missing indexes are created explicitly at startup.
 * Each statement uses CREATE INDEX CONCURRENTLY (outside a transaction) to
 * avoid locking large tables while the index is being built.
 */
@Injectable()
export class DatabaseIndexesService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseIndexesService.name);

  private readonly indexes: Array<{ name: string; sql: string }> = [
    {
      name: 'idx_reminders_completed_date',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reminders_completed_date ON reminders (is_completed, reminder_date)',
    },
    {
      name: 'idx_notifications_category_entity',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_category_entity ON notifications (category, entity_id)',
    },
    {
      name: 'idx_lead_history_status_created',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_lead_history_status_created ON lead_history (to_status, created_at)',
    },
    {
      name: 'idx_call_records_status_created',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_call_records_status_created ON call_records (status, created_at)',
    },
    // Functional indexes so `right(phone, 9) = :last9` lookups avoid Seq Scan
    {
      name: 'idx_leads_phone_right9',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_phone_right9 ON leads (right(phone, 9))',
    },
    {
      name: 'idx_call_records_lead_phone_right9',
      sql: 'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_call_records_lead_phone_right9 ON call_records (right(lead_phone, 9))',
    },
    // Phone login: employees can sign in with their phone number, so the
    // normalized lookup (`right(regexp_replace(phone, '\\D', '', 'g'), 9)`)
    // needs the same kind of functional index.
    {
      name: 'idx_users_phone_right9',
      sql: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_phone_right9 ON users (right(regexp_replace(phone, '\\D', '', 'g'), 9))",
    },
  ];

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    for (const index of this.indexes) {
      try {
        await this.dataSource.query(index.sql);
      } catch (err) {
        // Never crash startup because of an index (e.g. missing table on a
        // fresh database before schema creation).
        this.logger.warn(
          `Index ${index.name} could not be created: ${(err as Error).message}`,
        );
      }
    }
  }
}
