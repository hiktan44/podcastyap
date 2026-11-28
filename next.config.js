/** @type {import('next').NextConfig} */
const nextConfig = {
  // Eski koddan kalan lint hataları üretim derlemesini durdurmasın; `npm run lint` ile
  // ayrıca görülebilir. Tip kontrolü derlemede açık kalır (typescript.ignoreBuildErrors YOK).
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

module.exports = nextConfig; 