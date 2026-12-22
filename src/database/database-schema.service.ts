import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Production runs with TypeORM synchronize: false and there is no migration
 * runner yet. This service applies the small, idempotent schema additions
 * required for Telegram employee login at startup.
 */
@Injectable()
export class DatabaseSchemaService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseSchemaService.name);

  private readonly statements: Array<{ name: string; sql: string }> = [
    {
      name: 'users.telegram_id',
      sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_id BIGINT',
    },
    {
      name: 'uq_users_telegram_id',
      sql: 'CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_telegram_id" ON users (telegram_id) WHERE telegram_id IS NOT NULL AND deleted_at IS NULL',
    },
    {
      name: 'telegram_link_codes',
      sql: `CREATE TABLE IF NOT EXISTS telegram_link_codes (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL,
        code_hash character varying NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
    },
    {
      name: 'uq_users_sip_extension_active',
      sql: `CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_sip_extension_active" ON users (sip_extension) WHERE is_active = true AND deleted_at IS NULL AND sip_extension IS NOT NULL`,
    },
    {
      // B2: legacy Kanban columns had no owner. Assign the owner of the leads
      // currently standing in the column, otherwise the first active admin.
      name: 'backfill_admin_kanban_stages_created_by_id',
      sql: `UPDATE admin_kanban_stages s
        SET created_by_id = COALESCE(
          (SELECT l.admin_id FROM leads l
            WHERE l.admin_stage = s.slug AND l.admin_id IS NOT NULL
            GROUP BY l.admin_id
            ORDER BY COUNT(*) DESC, l.admin_id ASC
            LIMIT 1),
          (SELECT u.id FROM users u
            WHERE u.role = 'admin' AND u.is_active = true AND u.deleted_at IS NULL
            ORDER BY u.created_at ASC
            LIMIT 1)
        )
        WHERE s.created_by_id IS NULL`,
    },
    {
      name: 'idx_telegram_link_codes_user_id',
      sql: 'CREATE INDEX IF NOT EXISTS "idx_telegram_link_codes_user_id" ON telegram_link_codes (user_id)',
    },
    {
      name: 'idx_telegram_link_codes_expires_at',
      sql: 'CREATE INDEX IF NOT EXISTS "idx_telegram_link_codes_expires_at" ON telegram_link_codes (expires_at)',
    },
  ];

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    for (const statement of this.statements) {
      try {
        await this.dataSource.query(statement.sql);
      } catch (err) {
        this.logger.warn(
          `Schema step ${statement.name} failed: ${(err as Error).message}`,
        );
      }
    }
  }
}
