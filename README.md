# CRM Backend - NestJS

## 📋 Loyiha Tuzilishi

Bu CRM tizimi TZ ga muvofiq quyidagi rollar uchun mo'ljallangan:

### Rollar va Vazifalari:

| Rol              | Vazifasi                                                                |
| ---------------- | ----------------------------------------------------------------------- |
| **CEO**          | Moliyaviy hisobotlar, xodimlar boshqaruvi, oylik belgilash, analytics   |
| **ROP**          | Lead taqsimlash (operatorga), muvaffaqiyatli leadlarni adminga yuborish |
| **Admin**        | Lead yakunlash, User Panel yaratish, hujjatlar boshqaruvi               |
| **Operator**     | Leadlarni qayta ishlash, status o'zgartirish, qo'ng'iroq natijalari     |
| **User (Mijoz)** | User Panel orqali hujjat yuklash, viza holatini ko'rish                 |

### Lead Workflow:

```
NEW → ASSIGNED_TO_OPERATOR → SUCCESS_BY_OPERATOR → ASSIGNED_TO_ADMIN
→ IN_PROGRESS → WAITING_DOCUMENTS → SUCCESSFULLY
```

## 🗂 Folder Structure

```
src/
├── common/
│   ├── constants/
│   │   ├── roles.constant.ts          # Rollar
│   │   └── lead-status.constant.ts    # Lead statuslari
│   ├── decorators/
│   │   └── roles.decorator.ts         # Roles decorator
│   └── guards/
│       └── roles.guard.ts             # Roles guard
├── database/
│   └── database.module.ts             # TypeORM konfiguratsiyasi
├── modules/
│   ├── core/                          # Asosiy entitylar
│   │   ├── users/entities/            # User entity
│   │   ├── leads/entities/            # Lead, LeadHistory, LeadNote
│   │   ├── lead-form/entities/        # Country, Job, Questionnaire
│   │   └── shared/entities/           # Reminder, Notification, ActivityLog
│   ├── auth/                          # Autentifikatsiya
│   ├── ceo/                           # CEO module
│   ├── rop/                           # ROP module
│   ├── admin/                         # Admin module
│   ├── operator/                      # Operator module
│   ├── user-panel/                    # User Panel module (mijozlar)
│   └── public/                        # Public API (lead form)
└── app.module.ts
```

## 🚀 Ishga tushirish

### 1. Dependencies o'rnatish

```bash
npm install
```

### 2. Environment variables

`.env` fayl yarating:

```env
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your-password
DB_NAME=imkon_crm

# JWT
JWT_ACCESS_SECRET=your-super-secret-access-key-min-32-chars
JWT_REFRESH_SECRET=your-super-secret-refresh-key-min-32-chars
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
```

### 3. Database yaratish

PostgreSQL da `imkon_crm` database yarating.

### 4. Loyihani ishga tushirish

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

## 📡 API Endpoints

### Public (Autentifikatsiyasiz)

- `GET /public/form-config` - Forma konfiguratsiyasi
- `POST /public/submit-lead` - Lead yuborish
- `GET /public/check-status?phone=xxx` - Status tekshirish

### Auth

- `POST /auth/login` - Login
- `POST /auth/refresh` - Token yangilash
- `POST /auth/logout` - Logout

### CEO (`/ceo`)

- Dashboard, xodimlar CRUD, moliya, analytics

### ROP (`/rop`)

- Dashboard, leadlar, operator tayinlash, admin ga yuborish

### Admin (`/admin`)

- Lead yakunlash, User Panel yaratish, hujjatlar boshqaruvi

### Operator (`/operator`)

- Leadlar bilan ishlash, status o'zgartirish

### User Panel (`/user-panel`)

- Dashboard, hujjatlar, xabarlar, profil
  $ npm run test

# e2e tests

$ npm run test:e2e

# test coverage

$ npm run test:cov

````

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g mau
$ mau deploy
````

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
