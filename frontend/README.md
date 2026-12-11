# CRM Frontend

Modern CRM tizimi uchun Next.js + React frontend.

## Texnologiyalar

- **Next.js 14** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **React Hook Form + Zod** - Form validation
- **Recharts** - Charts
- **Lucide React** - Icons
- **Axios** - HTTP client

## Ranglar

### Light Mode

- Background: `#F8FAFC`
- Card: `#FFFFFF`
- Text Primary: `#0F172A`
- Text Muted: `#475569`
- Border: `#E2E8F0`
- Brand: `#2563EB`
- Brand Hover: `#1D4ED8`

### Dark Mode

- Background: `#0B1220`
- Card: `#111827`
- Text Primary: `#E5E7EB`
- Text Muted: `#9CA3AF`
- Border: `#1F2937`
- Brand: `#3B82F6`
- Brand Hover: `#2563EB`

### Semantic Colors

- Success: `#16A34A`
- Warning: `#F59E0B`
- Error: `#DC2626`
- Info: `#0EA5E9`

## O'rnatish

```bash
cd frontend
npm install
```

## Ishga tushirish

```bash
# Development
npm run dev

# Production build
npm run build
npm start
```

Frontend `http://localhost:3001` da ishga tushadi.

## Sahifalar

- `/login` - Kirish sahifasi
- `/dashboard` - Bosh sahifa
- `/branches` - Filiallar
- `/employees` - Xodimlar
- `/clients` - Mijozlar
- `/applications` - Arizalar
- `/reports` - Hisobotlar
- `/profile` - Profil
- `/settings` - Sozlamalar

## API

Backend API `http://localhost:3000/api/v1` da ishlaydi.
Swagger dokumentatsiyasi: `http://localhost:3000/api/docs`

## Struktura

```
frontend/
├── src/
│   ├── app/           # Next.js App Router sahifalari
│   ├── components/    # React komponentlar
│   │   ├── ui/        # UI komponentlar
│   │   └── layout/    # Layout komponentlar
│   ├── lib/           # Utility va API
│   └── store/         # Zustand store
├── public/            # Static fayllar
├── tailwind.config.ts # Tailwind config
└── package.json
```
