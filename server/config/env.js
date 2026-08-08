import dotenv from 'dotenv';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const requiredInProduction = [
  'MONGO_URI',
  'JWT_SECRET',
  'CLIENT_URL',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

if (process.env.NODE_ENV === 'production') {
  const missing = requiredInProduction.filter((key) => !process.env[key]);

  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`
    );
  }

  if (String(process.env.JWT_SECRET).trim().length < 32) {
    throw new Error(
      'JWT_SECRET must contain at least 32 characters in production.'
    );
  }

  const clientOrigins = String(process.env.CLIENT_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (
    !clientOrigins.length ||
    clientOrigins.some((origin) => {
      try {
        const url = new URL(origin);

        return (
          !['http:', 'https:'].includes(url.protocol) ||
          url.origin !== origin.replace(/\/$/, '')
        );
      } catch {
        return true;
      }
    })
  ) {
    throw new Error(
      'CLIENT_URL must contain valid comma-separated HTTP(S) origins.'
    );
  }
}