import 'dotenv/config';
import { PrismaClient, SystemRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const organisation = await prisma.processus.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: { id: '00000000-0000-4000-8000-000000000001', name: 'Organisation ProcessLab' }
  });
  const email = process.env.ADMIN_EMAIL || 'admin@processlab.local';
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const hash = await bcrypt.hash(password, 12);
  const member = await prisma.membre.upsert({
    where: { email },
    update: { name: 'Administrateur', role: SystemRole.ADMIN },
    create: { name: 'Administrateur', email, role: SystemRole.ADMIN, processusId: organisation.id }
  });
  await prisma.compte.upsert({
    where: { email },
    update: { passwordHash: hash, active: true },
    create: { email, passwordHash: hash, membreId: member.id }
  });
}
main().finally(() => prisma.$disconnect());
