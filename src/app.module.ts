import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { DatabaseModule } from './database/database.module';
import configuration from './config/configuration';
import { AuthModule } from './modules/auth/auth.module';
import { CeoModule } from './modules/ceo/ceo.module';
import { UserPanelModule } from './modules/user-panel/user-panel.module';
import { SeedModule } from './seed/seed.module';
import {
  AdminModule,
  OperatorModule,
  PublicModule,
  RopModule,
  FilesModule,
} from './modules';
import { GatewayModule } from './modules/core/gateway';
import { AsteriskModule } from './modules/asterisk';
import { TelegramBackupModule } from './modules/telegram-backup';
import { TelegramBotModule } from './modules/telegram-bot';
import { GermanyLiveModule } from './modules/germany-live';
import { RemindersModule } from './modules/reminders/reminders.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      serveRoot: '/bot',
      serveStaticOptions: {
        index: ['index.html'],
        fallthrough: true,
      },
    }),

    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ([
        {
          ttl: config.get('THROTTLE_TTL', 60000),
          limit: config.get('THROTTLE_LIMIT', 100),
        },
      ]),
    }),

    DatabaseModule,
    GatewayModule,
    AsteriskModule,
    AuthModule,
    CeoModule,
    RopModule,
    AdminModule,
    OperatorModule,
    UserPanelModule,
    PublicModule,
    SeedModule,
    TelegramBotModule,
    TelegramBackupModule,
    GermanyLiveModule,
    RemindersModule,
    FilesModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ClassSerializerInterceptor,
    },
  ],
})
export class AppModule {}
