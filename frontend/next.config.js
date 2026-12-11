/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Faster compilation
  swcMinify: true,
  // Skip ESLint during production build
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Skip TypeScript errors during build
  typescript: {
    ignoreBuildErrors: true,
  },
  // Optimize package imports — tree-shake heavy libs
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
  },
  // Reduce image overhead
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: '/favicon.ico',
        destination: '/logo.svg',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3000/api/:path*',
      },
      {
        source: '/uploads/:path*',
        destination: 'http://localhost:3000/uploads/:path*',
      },
      {
        source: '/proxy/flags/:path*',
        destination: 'https://flagcdn.com/:path*',
      },
      {
        source: '/proxy/geocode/:path*',
        destination: 'https://nominatim.openstreetmap.org/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
