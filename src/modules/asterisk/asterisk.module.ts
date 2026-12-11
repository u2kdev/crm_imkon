import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtModule } from '@nestjs/jwt';
import { AsteriskService } from './asterisk.service';
import { AsteriskController } from './asterisk.controller';
import { CallRecordService } from './call-record.service';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { Lead } from '../core/leads/entities';
import { User } from '../core/users/entities/user.entity';

@Module({
  imports: [
    ConfigModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([CallRecord, Lead, User]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('jwt.accessSecret'),
      }),
    }),
  ],
  controllers: [AsteriskController],
  providers: [AsteriskService, CallRecordService],
  exports: [AsteriskService, CallRecordService],
})
export class AsteriskModule {}
