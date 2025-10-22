import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
import { resolve } from 'path';

export default defineConfig({
    out: './drizzle',
    schema: resolve('./db/schema'),
    dialect: 'postgresql',
    dbCredentials: {
        url: process.env.DATABASE_URL!,
    },
});
