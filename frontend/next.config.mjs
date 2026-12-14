/** @type {import('next').NextConfig} */
const config = process.env.VERCEL === '1' && !process.env.NEXT_PUBLIC_API_URL
  ? { env: { NEXT_PUBLIC_API_URL: '/api' } }
  : {};

export default config;
