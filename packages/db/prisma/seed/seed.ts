import { DEPARTMENTS, QUEUES, ALL_PERMISSIONS } from '@it011/contracts';
import { createPrismaClient } from '../../src/index';
import { ROLE_DEFINITIONS, ROLE_PERMISSION_MATRIX } from '../../src/role-permission-matrix';
import type { PermissionScope } from '@it011/contracts';

/**
 * M1 seed - Authentication + RBAC.
 *
 * IDEMPOTENTAN: svaki upis koristi `upsert`, pa se seed moze pokrenuti vise puta
 * bez duplikata i bez gubitka postojecih podataka.
 *
 * SADRZAJ (06-MVP-IMPLEMENTATION-PLAN.md par. 8, 09 par. 18):
 *   - canonical permissions iz 03-ROLES-AND-PERMISSIONS.md par. 14;
 *   - osnovne role iz par. 3;
 *   - role -> permission -> scope mapping iz par. 27;
 *   - sektori iz par. 31;
 *   - queue-ovi iz 05 par. 18;
 *   - tehnicki minimum aplikacionih podesavanja.
 *
 * NE SADRZI:
 *   - stvarne zaposlene;
 *   - production naloge;
 *   - poslovne podatke (klijenti, ugovori, usluge, tiketi).
 *
 * Korisnici se ne seed-uju jer 08-SECURITY-AND-OPERATIONS.md par. 7 zabranjuje
 * auto-provisioning: lokalni nalog mora biti kreiran svesnom administrativnom
 * akcijom, sa poznatim Entra `oid`.
 */

const DEPARTMENT_DEFINITIONS: readonly { code: string; name: string }[] = [
  { code: DEPARTMENTS.NOC, name: 'NOC' },
  { code: DEPARTMENTS.SERVICE, name: 'Servis' },
  { code: DEPARTMENTS.SALES, name: 'Prodaja' },
  { code: DEPARTMENTS.MANAGEMENT, name: 'Management' },
  { code: DEPARTMENTS.HR_ADMIN, name: 'HR / Administracija' },
  { code: DEPARTMENTS.FINANCE, name: 'Finance / Racunovodstvo' },
];

const QUEUE_DEFINITIONS: readonly { code: string; name: string }[] = [
  { code: QUEUES.NOC, name: 'NOC' },
  { code: QUEUES.SERVICE_DESK, name: 'Service Desk' },
  { code: QUEUES.INFRASTRUCTURE, name: 'Infrastructure' },
];

/**
 * Tehnicki minimum podesavanja.
 *
 * Tajne NIKADA ne idu ovde (08 par. 25, par. 104).
 */
const APPLICATION_SETTINGS: readonly { key: string; value: unknown; description: string }[] = [
  {
    key: 'core.default_timezone',
    value: 'Europe/Belgrade',
    description: 'Default aplikaciona timezone (OQ-26). SLA policy moze imati svoju.',
  },
  {
    key: 'core.schema_milestone',
    value: 'M1',
    description: 'Poslednji primenjen funkcionalni milestone schema-e.',
  },
];

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL nije postavljen. Seed se ne moze pokrenuti.');
  }

  const prisma = createPrismaClient({ connectionString: databaseUrl });

  try {
    // --- sektori ------------------------------------------------------------
    for (const department of DEPARTMENT_DEFINITIONS) {
      await prisma.department.upsert({
        where: { code: department.code },
        update: { name: department.name },
        create: { code: department.code, name: department.name },
      });
    }
    console.warn('seed: sektori = ' + String(DEPARTMENT_DEFINITIONS.length));

    // --- queue-ovi ----------------------------------------------------------
    for (const queue of QUEUE_DEFINITIONS) {
      await prisma.queue.upsert({
        where: { code: queue.code },
        update: { name: queue.name },
        create: { code: queue.code, name: queue.name },
      });
    }
    console.warn('seed: queue-ovi = ' + String(QUEUE_DEFINITIONS.length));

    // --- canonical permissions ---------------------------------------------
    for (const code of ALL_PERMISSIONS) {
      await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code },
      });
    }
    console.warn('seed: permissions = ' + String(ALL_PERMISSIONS.length));

    // --- role ---------------------------------------------------------------
    for (const role of ROLE_DEFINITIONS) {
      await prisma.role.upsert({
        where: { code: role.code },
        update: { name: role.name, description: role.description, isSystem: true },
        create: {
          code: role.code,
          name: role.name,
          description: role.description,
          isSystem: true,
        },
      });
    }
    console.warn('seed: role = ' + String(ROLE_DEFINITIONS.length));

    // --- role -> permission -> scope ---------------------------------------
    const permissionIdByCode = new Map<string, string>();
    for (const permission of await prisma.permission.findMany({
      select: { id: true, code: true },
    })) {
      permissionIdByCode.set(permission.code, permission.id);
    }

    let mappingCount = 0;

    for (const [roleCode, permissionMap] of Object.entries(ROLE_PERMISSION_MATRIX)) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
      const desired = permissionMap as Record<string, PermissionScope>;

      for (const [permissionCode, scope] of Object.entries(desired)) {
        const permissionId = permissionIdByCode.get(permissionCode);
        if (!permissionId) {
          throw new Error(
            'Permission "' +
              permissionCode +
              '" iz role ' +
              roleCode +
              ' ne postoji u canonical listi. Uskladi 03-ROLES-AND-PERMISSIONS.md par. 14.',
          );
        }

        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: { scope },
          create: { roleId: role.id, permissionId, scope },
        });
        mappingCount += 1;
      }

      // Idempotentnost u oba smera: dozvola uklonjena iz matrice mora nestati
      // i iz baze, inace bi seed samo dodavao i nikada ne bi oduzimao prava.
      const desiredIds = new Set(
        Object.keys(desired).map((code) => permissionIdByCode.get(code)),
      );
      await prisma.rolePermission.deleteMany({
        where: {
          roleId: role.id,
          permissionId: { notIn: [...desiredIds].filter((id): id is string => Boolean(id)) },
        },
      });
    }
    console.warn('seed: role-permission mapiranja = ' + String(mappingCount));

    // --- aplikaciona podesavanja -------------------------------------------
    for (const setting of APPLICATION_SETTINGS) {
      await prisma.applicationSetting.upsert({
        where: { key: setting.key },
        update: { value: setting.value as object, description: setting.description },
        create: {
          key: setting.key,
          value: setting.value as object,
          description: setting.description,
        },
      });
    }
    console.warn('seed: podesavanja = ' + String(APPLICATION_SETTINGS.length));

    console.warn('seed: zavrseno bez gresaka.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('seed: neuspesno', error);
  process.exitCode = 1;
});
