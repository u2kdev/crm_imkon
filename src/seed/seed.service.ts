import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import {
  Country,
  Job,
  Questionnaire,
} from '../modules/core/lead-form/entities';
import { User } from '../modules/core/users/entities';
import { Lead } from '../modules/core/leads/entities';
import { Role } from '../common/constants/roles.constant';
import { LeadStatus } from '../common/constants/lead-status.constant';

// P5: local test phones so phone login works right after a fresh seed.
// Keep them in the local +998 90 000 00 XX range (never real numbers).
const SEED_TEST_PHONES: Record<string, string> = {
  'ceo@test.com': '+998900000001',
  'rop@test.com': '+998900000002',
  'admin@test.com': '+998900000003',
  'admin2@test.com': '+998900000004',
  'operator@test.com': '+998900000005',
  'operator2@test.com': '+998900000006',
};

@Injectable()
export class SeedService {
  constructor(
    private configService: ConfigService,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(Job)
    private jobRepository: Repository<Job>,
    @InjectRepository(Questionnaire)
    private questionnaireRepository: Repository<Questionnaire>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
  ) {}

  async seed(force = false) {
    const nodeEnv = this.configService.get('NODE_ENV', 'development');
    if (force && nodeEnv === 'production') {
      throw new Error('Force mode is not allowed in production environment');
    }

    console.log('🌱 Starting database seeding...');

    // Force mode - eski datani tozalash
    if (force) {
      console.log('⚠️ Force mode - clearing existing data...');
      // Clear in correct order due to foreign keys
      await this.leadRepository
        .createQueryBuilder()
        .delete()
        .from('leads')
        .execute();
      await this.userRepository
        .createQueryBuilder()
        .delete()
        .from('users')
        .execute();
      await this.questionnaireRepository
        .createQueryBuilder()
        .delete()
        .from('questionnaires')
        .execute();
      await this.jobRepository
        .createQueryBuilder()
        .delete()
        .from('jobs')
        .execute();
      await this.countryRepository
        .createQueryBuilder()
        .delete()
        .from('countries')
        .execute();
      console.log('✅ Old data cleared');
    }

    // 1. Seed Countries
    const countries = await this.countryRepository.find();
    if (countries.length === 0) {
      console.log('➕ Adding countries...');
      const newCountries = [
        {
          name: 'Germaniya',
          code: 'DE',
          flagUrl: 'https://flagcdn.com/w80/de.png',
          isActive: true,
          sortOrder: 1,
        },
        {
          name: 'Polsha',
          code: 'PL',
          flagUrl: 'https://flagcdn.com/w80/pl.png',
          isActive: true,
          sortOrder: 2,
        },
        {
          name: 'Chekhiya',
          code: 'CZ',
          flagUrl: 'https://flagcdn.com/w80/cz.png',
          isActive: true,
          sortOrder: 3,
        },
      ];
      await this.countryRepository.insert(newCountries);
      console.log('✅ Countries added');
    }

    // 2. Seed Jobs
    const jobs = await this.jobRepository.find();
    if (jobs.length === 0) {
      console.log('➕ Adding jobs...');
      const germany = await this.countryRepository.findOne({
        where: { code: 'DE' },
      });

      if (!germany) {
        throw new Error('Germany country not found');
      }

      const newJobs = [
        {
          countryId: germany.id,
          title: 'Warehouse Worker',
          description: 'Omborada ishlash',
          isActive: true,
          sortOrder: 1,
        },
        {
          countryId: germany.id,
          title: 'Production Worker',
          description: 'Manufakturada ishlash',
          isActive: true,
          sortOrder: 2,
        },
      ];
      await this.jobRepository.insert(newJobs);
      console.log('✅ Jobs added');
    }

    const questionnaires = await this.questionnaireRepository.find();
    if (questionnaires.length === 0) {
      console.log('➕ Adding questionnaires...');
      const warehouseJob = await this.jobRepository.findOne({
        where: { title: 'Warehouse Worker' },
      });
      const productionJob = await this.jobRepository.findOne({
        where: { title: 'Production Worker' },
      });

      if (!warehouseJob || !productionJob) {
        throw new Error('Jobs not found');
      }

      const newQuestionnaires = [
        {
          jobId: warehouseJob.id,
          question: 'Ish tajribasi',
          fieldType: 'select',
          options: ['1-2 yil', '3-5 yil', '5+ yil'],
          isRequired: true,
          sortOrder: 1,
          isActive: true,
        },
        {
          jobId: warehouseJob.id,
          question: 'Qanday tilarni bilasiz?',
          fieldType: 'select',
          options: ['Ingliz', 'German', 'Rus'],
          isRequired: false,
          sortOrder: 2,
          isActive: true,
        },
        {
          jobId: warehouseJob.id,
          question: "Ixtisosiy ma'lumotingiz",
          fieldType: 'textarea',
          isRequired: false,
          sortOrder: 3,
          isActive: true,
        },
        // For Production Worker
        {
          jobId: productionJob.id,
          question: "Texnik ta'lim darajasi",
          fieldType: 'select',
          options: ["Orta ta'lim", "Texnik ta'lim", "Oliy ta'lim"],
          isRequired: true,
          sortOrder: 1,
          isActive: true,
        },
        {
          jobId: productionJob.id,
          question: 'Jamoaviy ishlash tajribasi',
          fieldType: 'radio',
          options: ['Ha', "Yo'q"],
          isRequired: false,
          sortOrder: 2,
          isActive: true,
        },
      ];
      await this.questionnaireRepository.insert(newQuestionnaires);
      console.log('✅ Questionnaires added');
    }

    // 4. Seed Users
    await this.seedUsers();

    // 5. Seed Leads
    await this.seedLeads();

    console.log('✨ Database seeding completed!');
    return { success: true, message: 'Database seeded successfully' };
  }

  private async seedUsers() {
    const existingUsers = await this.userRepository.find();
    if (existingUsers.length > 0) {
      // P5: safe backfill for already-seeded local test accounts whose phone
      // is still empty (never overrides an existing phone, never in production).
      const nodeEnv = this.configService.get('NODE_ENV', 'development');
      if (nodeEnv !== 'production') {
        let patched = 0;
        for (const [email, phone] of Object.entries(SEED_TEST_PHONES)) {
          const existing = existingUsers.find(
            (u) => (u.email || '').toLowerCase() === email,
          );
          if (existing && !(existing.phone || '').trim()) {
            existing.phone = phone;
            await this.userRepository.save(existing);
            patched++;
          }
        }
        if (patched > 0) {
          console.log(`Test phone numbers backfilled for ${patched} user(s)`);
        }
      }
      console.log('ℹ️ Users already exist, skipping...');
      return;
    }

    console.log('➕ Adding test users...');
    const passwordHash = await bcrypt.hash('123456', 10);

    const users = [
      {
        email: 'ceo@test.com',
        phone: SEED_TEST_PHONES['ceo@test.com'],
        firstName: 'CEO',
        lastName: 'Admin',
        role: Role.CEO,
      },
      {
        email: 'rop@test.com',
        phone: SEED_TEST_PHONES['rop@test.com'],
        firstName: 'ROP',
        lastName: 'Boshqaruvchi',
        role: Role.ROP,
      },
      {
        email: 'admin@test.com',
        phone: SEED_TEST_PHONES['admin@test.com'],
        firstName: 'Admin',
        lastName: 'User',
        role: Role.ADMIN,
      },
      {
        email: 'admin2@test.com',
        phone: SEED_TEST_PHONES['admin2@test.com'],
        firstName: 'Admin',
        lastName: 'Two',
        role: Role.ADMIN,
      },
      {
        email: 'operator@test.com',
        phone: SEED_TEST_PHONES['operator@test.com'],
        firstName: 'Operator',
        lastName: 'User',
        role: Role.OPERATOR,
      },
      {
        email: 'operator2@test.com',
        phone: SEED_TEST_PHONES['operator2@test.com'],
        firstName: 'Operator',
        lastName: 'Two',
        role: Role.OPERATOR,
      },
    ];

    for (const userData of users) {
      const user = this.userRepository.create({
        ...userData,
        password: passwordHash,
        isActive: true,
      });
      await this.userRepository.save(user);
    }

    console.log('✅ Test users added (passwords are generated)');
  }

  private async seedLeads() {
    const existingLeads = await this.leadRepository.find();
    if (existingLeads.length > 0) {
      console.log('ℹ️ Leads already exist, skipping...');
      return;
    }

    console.log('➕ Adding test leads...');

    // Get users (TZ v2.0 - faqat mavjud rollar)
    const operator = await this.userRepository.findOne({
      where: { email: 'operator@test.com' },
    });
    const operator2 = await this.userRepository.findOne({
      where: { email: 'operator2@test.com' },
    });
    const admin = await this.userRepository.findOne({
      where: { email: 'admin@test.com' },
    });

    // Get countries and jobs
    const allCountries = await this.countryRepository.find({
      order: { sortOrder: 'ASC' },
    });
    const allJobs = await this.jobRepository.find({
      relations: ['country'],
      order: { sortOrder: 'ASC' },
    });
    const germany =
      allCountries.find((c) => c.code === 'DE') || allCountries[0];

    if (!operator || !admin || !germany || allCountries.length === 0) {
      console.log('❌ Required users or country not found');
      return;
    }

    const pickCountryJob = (i: number) => {
      const country = allCountries[i % allCountries.length];
      const countryJobs = allJobs.filter((j) => j.countryId === country.id);
      const job =
        countryJobs.length > 0
          ? countryJobs[i % countryJobs.length]
          : allJobs[i % allJobs.length];
      return {
        countryId: country.id,
        targetCountry: country.name,
        jobId: job?.id,
        targetJob: job?.title,
      };
    };

    const leads: Partial<Lead>[] = [
      ...Array.from({ length: 5 }, (_, i) => ({
        firstName: 'Yangi',
        lastName: `Lead ${i + 1}`,
        phone: `+99890100${1000 + i}`,
        email: `newlead${i + 1}@test.com`,
        status: LeadStatus.NEW,
        source: 'web_form',
        ...pickCountryJob(i),
      })),

      // ASSIGNED_TO_OPERATOR - Operatorga tayinlangan
      ...Array.from({ length: 8 }, (_, i) => ({
        firstName: 'Operator',
        lastName: `Lead ${i + 1}`,
        phone: `+99890101${1000 + i}`,
        email: `oplead${i + 1}@test.com`,
        status: LeadStatus.ASSIGNED_TO_OPERATOR,
        source: 'web_form',
        ...pickCountryJob(i + 5),
        operatorId: operator.id,
        assignedToOperatorAt: new Date(),
      })),

      // ASSIGNED_TO_ADMIN - Adminga tayinlangan (BU MUHIM!)
      ...Array.from({ length: 10 }, (_, i) => ({
        firstName: 'Admin',
        lastName: `Lead ${i + 1}`,
        phone: `+99890102${1000 + i}`,
        email: `adminlead${i + 1}@test.com`,
        status: LeadStatus.ASSIGNED_TO_ADMIN,
        source: 'web_form',
        ...pickCountryJob(i),
        operatorId: operator.id,
        adminId: admin.id,
        assignedToOperatorAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        assignedToAdminAt: new Date(),
      })),

      // IN_PROGRESS - Admin ishlayapti
      ...Array.from({ length: 6 }, (_, i) => ({
        firstName: 'InProgress',
        lastName: `Lead ${i + 1}`,
        phone: `+99890103${1000 + i}`,
        email: `inprogresslead${i + 1}@test.com`,
        status: LeadStatus.IN_PROGRESS,
        source: 'web_form',
        ...pickCountryJob(i + 3),
        operatorId: operator.id,
        adminId: admin.id,
        assignedToOperatorAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        assignedToAdminAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      })),

      // WAITING_DOCUMENTS - Hujjat kutilmoqda
      ...Array.from({ length: 4 }, (_, i) => ({
        firstName: 'Waiting',
        lastName: `Doc ${i + 1}`,
        phone: `+99890104${1000 + i}`,
        email: `waitingdoc${i + 1}@test.com`,
        status: LeadStatus.WAITING_DOCUMENTS,
        source: 'web_form',
        ...pickCountryJob(i + 6),
        operatorId: operator.id,
        adminId: admin.id,
        assignedToOperatorAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        assignedToAdminAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      })),

      // REPROCESS
      ...Array.from({ length: 3 }, (_, i) => ({
        firstName: 'Reprocess',
        lastName: `Lead ${i + 1}`,
        phone: `+99890105${1000 + i}`,
        email: `reprocess${i + 1}@test.com`,
        status: LeadStatus.REPROCESS,
        source: 'web_form',
        ...pickCountryJob(i + 2),
        operatorId: operator?.id,
        nextContactDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        reprocessCount: 1,
      })),

      // NO_ANSWER
      ...Array.from({ length: 4 }, (_, i) => ({
        firstName: 'NoAnswer',
        lastName: `Lead ${i + 1}`,
        phone: `+99890106${1000 + i}`,
        email: `noanswer${i + 1}@test.com`,
        status: LeadStatus.NO_ANSWER,
        source: 'web_form',
        ...pickCountryJob(i + 4),
        operatorId: operator2?.id,
        nextContactDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
      })),

      // SUCCESSFULLY
      ...Array.from({ length: 3 }, (_, i) => ({
        firstName: 'Success',
        lastName: `Lead ${i + 1}`,
        phone: `+99890107${1000 + i}`,
        email: `success${i + 1}@test.com`,
        status: LeadStatus.SUCCESSFULLY,
        source: 'web_form',
        ...pickCountryJob(i + 1),
        operatorId: operator.id,
        adminId: admin.id,
        completedAt: new Date(),
      })),

      // BLOCKED
      ...Array.from({ length: 2 }, (_, i) => ({
        firstName: 'Blocked',
        lastName: `Lead ${i + 1}`,
        phone: `+99890108${1000 + i}`,
        email: `blocked${i + 1}@test.com`,
        status: LeadStatus.BLOCKED,
        source: 'web_form',
        ...pickCountryJob(i + 7),
      })),

      // REJECT_BY_ADMIN
      ...Array.from({ length: 2 }, (_, i) => ({
        firstName: 'Rejected',
        lastName: `Lead ${i + 1}`,
        phone: `+99890109${1000 + i}`,
        email: `rejected${i + 1}@test.com`,
        status: LeadStatus.REJECT_BY_ADMIN,
        source: 'web_form',
        ...pickCountryJob(i + 8),
        operatorId: operator.id,
        adminId: admin.id,
      })),
    ];

    for (const leadData of leads) {
      const lead = this.leadRepository.create(leadData);
      await this.leadRepository.save(lead);
    }

    console.log(`✅ ${leads.length} test leads added`);
  }
}
