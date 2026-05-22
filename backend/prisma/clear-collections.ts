/**
 * Delete all merchandising rails (collections) for a tenant.
 * Usage: npm run db:clear-collections
 * Optional: DEMO_TENANT_KEY=demo npm run db:clear-collections
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const tenantKey = process.env.DEMO_TENANT_KEY ?? 'demo'

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { key: tenantKey } })
  if (!tenant) {
    console.error(`Tenant "${tenantKey}" not found.`)
    process.exit(1)
  }
  await prisma.contentCollection.deleteMany({
    where: { collection: { tenantId: tenant.id } },
  })
  await prisma.collectionLiveChannelItem.deleteMany({
    where: { collection: { tenantId: tenant.id } },
  })
  const r = await prisma.collection.deleteMany({ where: { tenantId: tenant.id } })
  console.log(`Deleted ${r.count} collection(s) for tenant "${tenantKey}".`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
