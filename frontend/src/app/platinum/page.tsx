import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PlatinumCardStack } from '@/components/ui/PlatinumCardStack';

export const metadata: Metadata = {
  title: 'IMKON Platinum',
  description: 'Platinum card stack reveal — original CSS 3D interaction.',
};

export default function PlatinumPage() {
  return (
    <main
      className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-5 py-10"
      style={{
        background:
          'radial-gradient(80% 60% at 50% 0%, #17181b 0%, #08080a 54%, #030304 100%)',
        color: '#f5f5f7',
      }}
    >
      <Link
        href="/login"
        className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
        style={{
          color: 'rgba(245,245,247,0.62)',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        IMKON CRM
      </Link>

      <PlatinumCardStack />

      <p
        className="mt-10 text-center text-[10px] uppercase tracking-[0.22em]"
        style={{ color: 'rgba(245,245,247,0.28)' }}
      >
        Original CSS 3D interaction · Open UI ref 1442569173
      </p>
    </main>
  );
}
