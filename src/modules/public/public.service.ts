import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Lead, LeadHistory } from '../core/leads/entities/lead.entity';
import {
  Country,
  Job,
  Questionnaire,
  JobType,
} from '../core/lead-form/entities/lead-form.entity';
import {
  Vacancy,
  VacancyLink,
  VacancyQuestion,
} from '../core/vacancy/entities/vacancy.entity';
import {
  LeadStatus,
  LEAD_SOURCE,
} from '../../common/constants/lead-status.constant';
import {
  SubmitLeadViaGlobalLinkDto,
  SubmitLeadViaVacancyLinkDto,
  GlobalLinkFormConfigDto,
  VacancyLinkFormConfigDto,
  LeadSubmissionResponseDto,
} from './dto/public.dto';

// in-memory cache
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const cache = new Map<string, CacheEntry<any>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache<T>(key: string, data: T, ttl = CACHE_TTL): void {
  cache.set(key, { data, expiresAt: Date.now() + ttl });
}

@Injectable()
export class PublicService {
  private readonly logger = new Logger(PublicService.name);

  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
    @InjectRepository(LeadHistory)
    private leadHistoryRepository: Repository<LeadHistory>,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(Job)
    private jobRepository: Repository<Job>,
    @InjectRepository(Questionnaire)
    private questionnaireRepository: Repository<Questionnaire>,
    @InjectRepository(Vacancy)
    private vacancyRepository: Repository<Vacancy>,
    @InjectRepository(VacancyLink)
    private vacancyLinkRepository: Repository<VacancyLink>,
    @InjectRepository(VacancyQuestion)
    private vacancyQuestionRepository: Repository<VacancyQuestion>,
    @InjectRepository(JobType)
    private jobTypeRepository: Repository<JobType>,
  ) {}

  // no cache — always fresh
  async getGlobalLinkFormConfig(): Promise<GlobalLinkFormConfigDto> {
    const [countries, jobs, questionnaires] = await Promise.all([
      this.countryRepository.find({
        where: { isActive: true },
        select: ['id', 'name', 'code'],
        order: { name: 'ASC' },
      }),
      this.jobRepository.find({
        where: { isActive: true },
        relations: ['country'],
        select: [
          'id',
          'title',
          'description',
          'requirements',
          'salaryFrom',
          'salaryTo',
          'currency',
        ],
        order: { title: 'ASC' },
      }),
      this.questionnaireRepository.find({
        where: { isActive: true },
        select: [
          'id',
          'question',
          'fieldType',
          'options',
          'isRequired',
          'jobId',
          'sortOrder',
        ],
        order: { sortOrder: 'ASC' },
      }),
    ]);

    const result: GlobalLinkFormConfigDto = {
      countries: countries.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
      })),
      jobs: jobs.map((j) => ({
        id: j.id,
        title: j.title,
        description: j.description,
        requirements: j.requirements,
        salaryFrom: j.salaryFrom,
        salaryTo: j.salaryTo,
        currency: j.currency,
        countryId: j.country?.id || '',
        countryName: j.country?.name || '',
      })),
      questionnaires: questionnaires.map((q) => ({
        id: q.id,
        question: q.question,
        fieldType: q.fieldType,
        options: q.options,
        isRequired: q.isRequired,
        countryId: undefined,
        jobId: q.jobId,
      })),
    };

    return result;
  }

  async submitLeadViaGlobalLink(
    dto: SubmitLeadViaGlobalLinkDto,
  ): Promise<LeadSubmissionResponseDto> {
    // Mavjud telefon raqamini tekshirish
    const existingLead = await this.leadRepository.findOne({
      where: { phone: dto.phone },
    });

    if (existingLead) {
      this.logger.warn(`Duplicate lead submission attempt: ${dto.phone}`);
      throw new BadRequestException(
        "Kechirasiz, bu raqam allaqachon ro'yxatdan o'tgan. Iltimos, boshqa raqam kiriting yoki operatorga murojaat qiling.",
      );
    }

    // Country va Job tekshirish
    const [country, job] = await Promise.all([
      this.countryRepository.findOne({ where: { id: dto.targetCountryId } }),
      this.jobRepository.findOne({ where: { id: dto.targetJobId } }),
    ]);

    if (!country) {
      throw new BadRequestException('Tanlangan davlat topilmadi');
    }

    if (!job) {
      throw new BadRequestException('Tanlangan ish topilmadi');
    }

    // Resolve job type titles
    const resolvedJobTypes = await this.resolveJobTypeNames(
      job.id,
      dto.selectedJobTypeIds,
    );

    // Yangi lead yaratish
    const lead = this.leadRepository.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      middleName: dto.middleName,
      email: dto.email,
      phone: dto.phone,
      additionalPhone: dto.additionalPhone,
      birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
      countryId: country.id,
      jobId: job.id,
      targetCountry: country.name,
      targetJob: job.title,
      status: LeadStatus.NEW,
      sourceType: LEAD_SOURCE.GLOBAL_LINK,
      questionnaireAnswers: dto.questionnaireAnswers || undefined,
      selectedJobTypes: resolvedJobTypes || undefined,
      utmSource: dto.utmSource,
      utmMedium: dto.utmMedium,
      utmCampaign: dto.utmCampaign,
    });

    let savedLead: Lead;
    try {
      savedLead = await this.leadRepository.save(lead);
    } catch (error) {
      this.logger.error(`Failed to save lead: ${error.message}`, error.stack);
      throw new BadRequestException(
        "Ma'lumotlarni saqlashda xatolik yuz berdi. Iltimos qayta urinib ko'ring.",
      );
    }

    // History yozish
    try {
      await this.leadHistoryRepository.save({
        leadId: savedLead.id,
        toStatus: LeadStatus.NEW,
        metadata: {
          action: 'CREATED',
          sourceType: LEAD_SOURCE.GLOBAL_LINK,
          country: country.name,
          job: job.title,
        },
      });
    } catch (error) {
      this.logger.warn(`Failed to save lead history: ${error.message}`);
    }

    this.logger.log(`New lead created via Global Link: ${savedLead.id}`);

    return {
      success: true,
      message:
        "Arizangiz muvaffaqiyatli qabul qilindi! Tez orada siz bilan bog'lanamiz.",
      leadId: savedLead.id,
    };
  }

  async getVacancyLinkFormConfig(
    code: string,
  ): Promise<VacancyLinkFormConfigDto> {
    const vacancyLink = await this.vacancyLinkRepository.findOne({
      where: { code, isActive: true },
      relations: ['vacancy', 'vacancy.country', 'vacancy.job', 'createdBy'],
    });

    if (!vacancyLink) {
      throw new NotFoundException("Havola topilmadi yoki muddati o'tgan");
    }

    // Link expiry tekshirish
    if (vacancyLink.expiresAt && new Date(vacancyLink.expiresAt) < new Date()) {
      throw new BadRequestException("Havola muddati o'tgan");
    }

    const vacancy = vacancyLink.vacancy;

    // Link faol bo'lsa, vakansiya isActive holatidan qat'iy nazar apply ochilsin —
    // foydalanuvchi linkni qo'lda yoqib qo'ygan bo'lsa, uni hurmat qilamiz.
    if (!vacancy) {
      throw new NotFoundException("Vakansiya ma'lumotlari topilmadi");
    }

    // View count yangilash
    vacancyLink.totalViews = (vacancyLink.totalViews || 0) + 1;
    await this.vacancyLinkRepository.save(vacancyLink);

    // Vacancy-specific savollarni olish
    const questions = await this.vacancyQuestionRepository.find({
      where: { vacancy: { id: vacancy.id } },
    });

    // Sort by sortOrder
    questions.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    // Salary string yaratish
    let salaryStr: string | undefined;
    if (vacancy.salaryFrom && vacancy.salaryTo) {
      salaryStr = `${vacancy.salaryFrom} - ${vacancy.salaryTo} ${vacancy.currency || 'USD'}`;
    } else if (vacancy.salaryFrom) {
      salaryStr = `${vacancy.salaryFrom}+ ${vacancy.currency || 'USD'}`;
    }

    // Global link: jobId yo'q bo'lsa - shu davlat uchun barcha ishlarni olish
    const isGlobal = !vacancy.jobId;
    let availableJobs:
      | {
          id: string;
          title: string;
          jobTypes?: { id: string; title: string }[];
        }[]
      | undefined;
    if (isGlobal && vacancy.countryId) {
      let jobs: any[];
      try {
        jobs = await this.jobRepository.find({
          where: { countryId: vacancy.countryId, isActive: true },
          relations: ['jobTypes'],
          order: { title: 'ASC' },
        });
      } catch {
        // jobTypes relation may not exist yet — fallback without relation
        jobs = await this.jobRepository.find({
          where: { countryId: vacancy.countryId, isActive: true },
          order: { title: 'ASC' },
        });
      }
      availableJobs = jobs.map((j) => ({
        id: j.id,
        title: j.title,
        description: j.description,
        requirements: j.requirements,
        salaryFrom: j.salaryFrom,
        salaryTo: j.salaryTo,
        currency: j.currency,
        jobTypes: (j.jobTypes || [])
          .filter((jt: any) => jt.isActive)
          .sort(
            (a: any, b: any) =>
              a.sortOrder - b.sortOrder || a.title.localeCompare(b.title),
          )
          .map((jt: any) => ({ id: jt.id, title: jt.title })),
      }));
    }

    // Admin sorovnomalari va ish turlarini olish (aniq kasb bo'lsa)
    let adminQuestionnaires:
      | {
          id: string;
          question: string;
          fieldType: string;
          options?: string[];
          isRequired: boolean;
        }[]
      | undefined;
    let jobTypesResult: { id: string; title: string }[] | undefined;
    const resolvedJobId = vacancy.jobId;

    if (resolvedJobId) {
      // Kasbga bog'langan + global sorovnomalar
      const questionnairesForJob = await this.questionnaireRepository.find({
        where: [
          { job: { id: resolvedJobId }, isActive: true },
          { jobId: IsNull(), isActive: true },
        ],
        order: { sortOrder: 'ASC' },
      });
      if (questionnairesForJob.length > 0) {
        adminQuestionnaires = questionnairesForJob.map((q) => ({
          id: q.id,
          question: q.question,
          fieldType: q.fieldType,
          options: q.options,
          isRequired: q.isRequired,
        }));
      }

      // Kasbga bog'langan ish turlari
      try {
        const jobTypesForJob = await this.jobTypeRepository.find({
          where: { jobId: resolvedJobId, isActive: true },
          order: { sortOrder: 'ASC', title: 'ASC' },
        });
        if (jobTypesForJob.length > 0) {
          jobTypesResult = jobTypesForJob.map((jt) => ({
            id: jt.id,
            title: jt.title,
          }));
        }
      } catch {
        // job_types table may not exist yet
      }
    }

    return {
      vacancy: {
        id: vacancy.id,
        title: vacancy.title,
        description: vacancy.description || '',
        country: vacancy.country?.name || '',
        countryId: vacancy.country?.id,
        countryCode: vacancy.country?.code || '',
        targetJob: vacancy.job?.title || '',
        requirements: vacancy.requirements ? [vacancy.requirements] : [],
        requiredDocuments: vacancy.requiredDocuments || [],
        salary: salaryStr,
        workingHours: vacancy.additionalConditions?.workingHours,
        benefits: vacancy.additionalConditions?.benefits || [],
        isGlobal,
      },
      questions: questions.map((q) => ({
        id: q.id,
        question: q.question,
        fieldType: q.fieldType,
        options: q.options,
        isRequired: q.isRequired,
      })),
      linkInfo: {
        code: vacancyLink.code,
        name: vacancyLink.name,
        platform: (vacancyLink as any).platform || null,
        utmSource: vacancyLink.utmSource,
        utmMedium: vacancyLink.utmMedium,
        utmCampaign: vacancyLink.utmCampaign,
      },
      availableJobs,
      adminQuestionnaires,
      jobTypes: jobTypesResult,
    };
  }

  async submitLeadViaVacancyLink(
    code: string,
    dto: SubmitLeadViaVacancyLinkDto,
  ): Promise<LeadSubmissionResponseDto> {
    // Link va vacancy olish
    const vacancyLink = await this.vacancyLinkRepository.findOne({
      where: { code, isActive: true },
      relations: ['vacancy', 'vacancy.country', 'vacancy.job', 'createdBy'],
    });

    if (!vacancyLink) {
      throw new NotFoundException("Havola topilmadi yoki muddati o'tgan");
    }

    // Expiry tekshirish
    if (vacancyLink.expiresAt && new Date(vacancyLink.expiresAt) < new Date()) {
      throw new BadRequestException("Havola muddati o'tgan");
    }

    const vacancy = vacancyLink.vacancy;

    if (!vacancy) {
      throw new NotFoundException("Vakansiya ma'lumotlari topilmadi");
    }

    // Mavjud telefon raqamini tekshirish
    const existingLead = await this.leadRepository.findOne({
      where: { phone: dto.phone },
    });

    // Agar mavjud lead BLOCKED bo'lsa — rad etish
    if (existingLead && existingLead.status === LeadStatus.BLOCKED) {
      throw new BadRequestException(
        "Sizning so'rovingiz allaqachon qayd etilgan. Iltimos, qayta urinmang.",
      );
    }

    // Agar mavjud lead hali boshlang'ich bosqichda bo'lsa — yangilash
    const earlyStatuses = [
      LeadStatus.NEW,
      LeadStatus.ASSIGNED_TO_OPERATOR,
      LeadStatus.NO_ANSWER,
      LeadStatus.REPROCESS,
    ];
    if (
      existingLead &&
      earlyStatuses.includes(existingLead.status as LeadStatus)
    ) {
      // Mavjud leadni yangilash
      if (dto.firstName) existingLead.firstName = dto.firstName;
      if (dto.lastName) existingLead.lastName = dto.lastName;
      if (dto.middleName) existingLead.middleName = dto.middleName;
      if (dto.email) existingLead.email = dto.email;
      if (dto.additionalPhone)
        existingLead.additionalPhone = dto.additionalPhone;
      if (dto.birthDate) existingLead.birthDate = new Date(dto.birthDate);
      if (dto.questionnaireAnswers)
        existingLead.questionnaireAnswers = dto.questionnaireAnswers;

      // Vacancy dan country yangilash
      if (vacancy.country?.id) existingLead.countryId = vacancy.country.id;
      if (vacancy.country?.name)
        existingLead.targetCountry = vacancy.country.name;

      // Global link: selectedJobId bo'lsa — uni ishlat, aks holda vacancy.job
      let existingResolvedJob: Job | null = null;
      if (dto.selectedJobId) {
        existingResolvedJob = await this.jobRepository.findOne({
          where: { id: dto.selectedJobId },
        });
      }
      if (!existingResolvedJob && vacancy.job?.id) {
        existingResolvedJob = vacancy.job;
      }
      if (existingResolvedJob?.id) existingLead.jobId = existingResolvedJob.id;
      if (existingResolvedJob?.title)
        existingLead.targetJob = existingResolvedJob.title;

      await this.leadRepository.save(existingLead);

      await this.leadHistoryRepository.save({
        leadId: existingLead.id,
        toStatus: existingLead.status || LeadStatus.NEW,
        comment: `Qayta yuborildi (Vacancy Link: ${vacancyLink.name})`,
        metadata: {
          action: 'RESUBMITTED',
          vacancyId: vacancy.id,
          linkCode: code,
        },
      });

      return {
        success: true,
        message:
          "Ma'lumotlaringiz yangilandi. Tez orada siz bilan bog'lanamiz.",
        leadId: existingLead.id,
      };
    }
    // Agar mavjud lead ilg'or bosqichda (success, admin, rejected va h.k.) — YANGI lead yaratish
    // existingLead bo'lmasligi ham mumkin — bu holda ham yangi lead yaratiladi

    // Yangi lead yaratish
    // Global link: selectedJobId bo'lsa — uni ishlat, aks holda vacancy.job
    let resolvedJob: Job | null = null;
    if (dto.selectedJobId) {
      resolvedJob = await this.jobRepository.findOne({
        where: { id: dto.selectedJobId },
      });
    }
    if (!resolvedJob && vacancy.job?.id) {
      resolvedJob = vacancy.job;
    }

    const lead = this.leadRepository.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      middleName: dto.middleName,
      email: dto.email,
      phone: dto.phone,
      additionalPhone: dto.additionalPhone,
      birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
      countryId: vacancy.country?.id || undefined,
      jobId: resolvedJob?.id || undefined,
      targetCountry: vacancy.country?.name || '',
      targetJob: resolvedJob?.title || '',
      status: LeadStatus.NEW,
      sourceType: LEAD_SOURCE.VACANCY_LINK,
      vacancyId: vacancy.id,
      vacancyLinkId: vacancyLink.id,
      questionnaireAnswers: dto.questionnaireAnswers,
      selectedJobTypes: await this.resolveJobTypeNames(
        resolvedJob?.id,
        dto.selectedJobTypeIds,
      ),
      utmSource: dto.utmSource || vacancyLink.utmSource,
      utmMedium: dto.utmMedium || vacancyLink.utmMedium,
      utmCampaign: dto.utmCampaign || vacancyLink.utmCampaign,
    });

    const savedLead = await this.leadRepository.save(lead);

    // Link statistikasini yangilash
    vacancyLink.totalSubmissions = (vacancyLink.totalSubmissions || 0) + 1;
    await this.vacancyLinkRepository.save(vacancyLink);

    // History yozish
    await this.leadHistoryRepository.save({
      leadId: savedLead.id,
      toStatus: LeadStatus.NEW,
      metadata: {
        action: 'CREATED',
        sourceType: LEAD_SOURCE.VACANCY_LINK,
        vacancyId: vacancy.id,
        vacancyLinkId: vacancyLink.id,
        linkCode: code,
        country: vacancy.country?.name,
        job: vacancy.job?.title,
      },
    });

    this.logger.log(
      `New lead created via Vacancy Link: ${savedLead.id}, Link: ${vacancyLink.name}`,
    );

    return {
      success: true,
      message:
        "Arizangiz muvaffaqiyatli qabul qilindi! Tez orada siz bilan bog'lanamiz.",
      leadId: savedLead.id,
    };
  }

  // no cache — always fresh
  async getJobsByCountry(
    countryId: string,
  ): Promise<Record<string, unknown>[]> {
    const jobs = await this.jobRepository.find({
      where: { country: { id: countryId }, isActive: true },
      select: [
        'id',
        'title',
        'description',
        'requirements',
        'salaryFrom',
        'salaryTo',
        'currency',
      ],
      relations: ['jobTypes'],
      order: { title: 'ASC' },
    });

    return jobs.map((j) => ({
      id: j.id,
      title: j.title,
      description: j.description,
      requirements: j.requirements,
      salaryFrom: j.salaryFrom,
      salaryTo: j.salaryTo,
      currency: j.currency,
      jobTypes: (j.jobTypes || [])
        .filter((jt) => jt.isActive)
        .sort(
          (a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title),
        )
        .map((jt) => ({ id: jt.id, title: jt.title })),
    }));
  }

  // no cache — always fresh
  async getQuestionnairesByJob(
    jobId: string,
  ): Promise<Record<string, unknown>[]> {
    const questionnaires = await this.questionnaireRepository.find({
      where: [
        { job: { id: jobId }, isActive: true },
        { jobId: IsNull(), isActive: true },
      ],
      select: [
        'id',
        'question',
        'fieldType',
        'options',
        'isRequired',
        'sortOrder',
      ],
      order: { sortOrder: 'ASC' },
    });

    return questionnaires.map((q) => ({
      id: q.id,
      question: q.question,
      fieldType: q.fieldType,
      options: q.options,
      isRequired: q.isRequired,
    }));
  }

  async getActiveVacancies(): Promise<Record<string, unknown>[]> {
    const vacancies = await this.vacancyRepository.find({
      where: { isActive: true },
      relations: ['country', 'job'],
      order: { createdAt: 'DESC' },
      take: 20,
    });

    return vacancies.map((v) => {
      let salaryStr: string | undefined;
      if (v.salaryFrom && v.salaryTo) {
        salaryStr = `${v.salaryFrom} - ${v.salaryTo} ${v.currency || 'USD'}`;
      } else if (v.salaryFrom) {
        salaryStr = `${v.salaryFrom}+ ${v.currency || 'USD'}`;
      }

      return {
        id: v.id,
        title: v.title,
        country: v.country?.name || '',
        targetJob: v.job?.title || '',
        salary: salaryStr,
        description: v.description?.substring(0, 200),
      };
    });
  }

  /**
   * JobType ID larini title larga resolve qilish
   */
  private async resolveJobTypeNames(
    jobId: string | undefined,
    selectedJobTypeIds: string[] | undefined,
  ): Promise<string[] | undefined> {
    if (!selectedJobTypeIds?.length || !jobId) return undefined;
    try {
      const jobTypes = await this.jobTypeRepository.find({
        where: { jobId, isActive: true },
      });
      const resolved = selectedJobTypeIds
        .map((id) => jobTypes.find((jt) => jt.id === id)?.title)
        .filter(Boolean) as string[];
      return resolved.length > 0 ? resolved : undefined;
    } catch {
      return undefined;
    }
  }
}
