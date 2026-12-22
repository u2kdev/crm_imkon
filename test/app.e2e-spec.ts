import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/api/v1/auth/login (GET) - should return 404 for GET', () => {
    return request(app.getHttpServer())
      .get('/api/v1/auth/login')
      .expect(404);
  });

  it('/api/v1/asterisk/route-lookup (GET) - should return 401 without auth', () => {
    return request(app.getHttpServer())
      .get('/api/v1/asterisk/route-lookup')
      .expect(401);
  });

  afterAll(async () => {
    await app.close();
  });
});