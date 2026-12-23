import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
const adapter = new PrismaPg(
  {
    connectionString: Deno.env.get('MORROW_DB'),
    max: 2,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: { rejectUnauthorized: true, ca: atob(Deno.env.get('MORROW_CA')) },
  },
  { schema: 'morrow' },
)
export const prisma = new PrismaClient({ adapter })
