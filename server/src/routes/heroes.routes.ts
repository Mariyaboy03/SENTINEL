import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { recalculateHeroStatus } from '../services/availability.service';
import { createActivityLog } from '../services/notification.service';

const router = Router();

const heroCreateSchema = z.object({
  name: z.string().min(2).max(100),
  alias: z.string().max(100).optional().default(''),
  description: z.string().max(1000).optional().default(''),
  avatarUrl: z.string().max(500).optional().default(''),
  expertise: z.string().max(300).optional().default(''),
  status: z.enum(['AVAILABLE', 'ON_MISSION', 'RESTING']).optional().default('AVAILABLE'),
  abilityIds: z.array(z.string()).optional().default([]),
  userId: z.string().nullable().optional(),
});

const heroUpdateSchema = heroCreateSchema.partial();

const statusUpdateSchema = z.object({
  status: z.enum(['AVAILABLE', 'ON_MISSION', 'RESTING']),
});

function formatHero(hero: any) {
  const activeAssignments = (hero.assignments || []).filter(
    (a: any) => a.mission.status !== 'COMPLETED'
  );
  const ongoingCount = activeAssignments.filter(
    (a: any) => a.mission.status === 'ONGOING'
  ).length;
  const pendingCount = activeAssignments.filter(
    (a: any) => a.mission.status === 'PENDING'
  ).length;
  const completedCount = (hero.assignments || []).filter(
    (a: any) => a.mission.status === 'COMPLETED'
  ).length;

  return {
    id: hero.id,
    code: hero.code,
    name: hero.name,
    alias: hero.alias,
    description: hero.description,
    avatarUrl: hero.avatarUrl,
    expertise: hero.expertise,
    status: hero.status,
    manualRest: hero.manualRest,
    userId: hero.userId,
    createdAt: hero.createdAt,
    updatedAt: hero.updatedAt,
    abilities: (hero.abilities || []).map((ha: any) => ({
      id: ha.ability.id,
      name: ha.ability.name,
      category: ha.ability.category,
      level: ha.level,
    })),
    workload: {
      activeCount: activeAssignments.length,
      ongoingCount,
      pendingCount,
      completedCount,
    },
    currentMissions: activeAssignments.map((a: any) => ({
      id: a.mission.id,
      code: a.mission.code,
      title: a.mission.title,
      priority: a.mission.priority,
      status: a.mission.status,
      deadline: a.mission.deadline,
      scheduleStart: a.mission.scheduleStart,
      scheduleEnd: a.mission.scheduleEnd,
      roleInMission: a.roleInMission,
    })),
    missionHistory: (hero.assignments || [])
      .filter((a: any) => a.mission.status === 'COMPLETED')
      .map((a: any) => ({
        id: a.mission.id,
        code: a.mission.code,
        title: a.mission.title,
        priority: a.mission.priority,
        status: a.mission.status,
        completedAt: a.mission.completedAt,
        deadline: a.mission.deadline,
        roleInMission: a.roleInMission,
      })),
  };
}

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const search = (req.query.search as string | undefined)?.trim().toLowerCase();
    const status = req.query.status as string | undefined;
    const abilityId = req.query.abilityId as string | undefined;

    const heroes = await prisma.hero.findMany({
      where: {
        ...(status && ['AVAILABLE', 'ON_MISSION', 'RESTING'].includes(status)
          ? { status }
          : {}),
        ...(abilityId
          ? {
              abilities: {
                some: { abilityId },
              },
            }
          : {}),
      },
      include: {
        abilities: { include: { ability: true } },
        assignments: {
          include: {
            mission: true,
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
      orderBy: { code: 'asc' },
    });

    let formatted = heroes.map(formatHero);

    if (search) {
      formatted = formatted.filter(
        (h) =>
          h.name.toLowerCase().includes(search) ||
          h.alias.toLowerCase().includes(search) ||
          h.code.toLowerCase().includes(search) ||
          h.expertise.toLowerCase().includes(search) ||
          h.abilities.some((a: any) => a.name.toLowerCase().includes(search))
      );
    }

    res.json({ heroes: formatted });
  } catch (err) {
    console.error('List heroes error:', err);
    res.status(500).json({ error: 'Failed to load heroes.' });
  }
});

router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const hero = await prisma.hero.findUnique({
      where: { id },
      include: {
        abilities: { include: { ability: true } },
        assignments: {
          include: {
            mission: {
              include: {
                requiredAbilities: { include: { ability: true } },
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });

    if (!hero) {
      res.status(404).json({ error: 'Hero not found.' });
      return;
    }

    res.json({ hero: formatHero(hero) });
  } catch (err) {
    console.error('Get hero error:', err);
    res.status(500).json({ error: 'Failed to load hero.' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const parsed = heroCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid hero data.', details: parsed.error.flatten() });
        return;
      }

      const data = parsed.data;
      const count = await prisma.hero.count();
      const code = `FF-${String(count + 1).padStart(3, '0')}`;

      const hero = await prisma.hero.create({
        data: {
          code,
          name: data.name.trim(),
          alias: data.alias.trim(),
          description: data.description.trim(),
          avatarUrl: data.avatarUrl.trim(),
          expertise: data.expertise.trim(),
          status: data.status === 'RESTING' ? 'RESTING' : 'AVAILABLE',
          manualRest: data.status === 'RESTING',
          userId: data.userId ?? null,
          abilities: {
            create: data.abilityIds.map((abilityId) => ({
              abilityId,
              level: 4,
            })),
          },
        },
        include: {
          abilities: { include: { ability: true } },
          assignments: { include: { mission: true } },
        },
      });

      await createActivityLog({
        actorName: req.user!.name,
        action: 'HERO_CREATED',
        details: `Registered hero ${hero.name} (${hero.code})`,
      });

      res.status(201).json({ hero: formatHero(hero) });
    } catch (err) {
      console.error('Create hero error:', err);
      res.status(500).json({ error: 'Failed to create hero.' });
    }
  }
);

router.put(
  '/:id',
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const isCommanderOrAdmin =
        req.user!.role === 'COMMANDER' || req.user!.role === 'ADMIN';
      const isOwnHero = req.user!.heroId === id;

      if (!isCommanderOrAdmin && !isOwnHero) {
        res.status(403).json({ error: 'You do not have permission to edit this hero.' });
        return;
      }

      const parsed = heroUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid hero update data.', details: parsed.error.flatten() });
        return;
      }

      const data = parsed.data;
      const existing = await prisma.hero.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Hero not found.' });
        return;
      }

      await prisma.$transaction(async (tx) => {
        if (data.abilityIds !== undefined && isCommanderOrAdmin) {
          await tx.heroAbility.deleteMany({ where: { heroId: id } });
          if (data.abilityIds.length > 0) {
            await tx.heroAbility.createMany({
              data: data.abilityIds.map((abilityId) => ({
                heroId: id,
                abilityId,
                level: 4,
              })),
            });
          }
        }

        await tx.hero.update({
          where: { id },
          data: {
            ...(data.name !== undefined && isCommanderOrAdmin ? { name: data.name.trim() } : {}),
            ...(data.alias !== undefined ? { alias: data.alias.trim() } : {}),
            ...(data.description !== undefined ? { description: data.description.trim() } : {}),
            ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl.trim() } : {}),
            ...(data.expertise !== undefined ? { expertise: data.expertise.trim() } : {}),
            ...(data.userId !== undefined && req.user!.role === 'ADMIN'
              ? { userId: data.userId }
              : {}),
          },
        });
      });

      const updated = await prisma.hero.findUnique({
        where: { id },
        include: {
          abilities: { include: { ability: true } },
          assignments: { include: { mission: true } },
        },
      });

      res.json({ hero: formatHero(updated) });
    } catch (err) {
      console.error('Update hero error:', err);
      res.status(500).json({ error: 'Failed to update hero.' });
    }
  }
);

router.patch(
  '/:id/status',
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const isCommanderOrAdmin =
        req.user!.role === 'COMMANDER' || req.user!.role === 'ADMIN';
      const isOwnHero = req.user!.heroId === id;

      if (!isCommanderOrAdmin && !isOwnHero) {
        res.status(403).json({ error: 'Not authorized to update this hero availability.' });
        return;
      }

      const parsed = statusUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status. Must be AVAILABLE, ON_MISSION, or RESTING.' });
        return;
      }

      const hero = await prisma.hero.findUnique({
        where: { id },
        include: {
          assignments: {
            include: { mission: { select: { status: true, title: true } } },
          },
        },
      });

      if (!hero) {
        res.status(404).json({ error: 'Hero not found.' });
        return;
      }

      const ongoingMissions = hero.assignments.filter(
        (a) => a.mission.status === 'ONGOING'
      );

      const requested = parsed.data.status;

      if (requested === 'RESTING' && ongoingMissions.length > 0) {
        res.status(400).json({
          error: `Cannot mark ${hero.name} as Resting while assigned to ${ongoingMissions.length} ongoing mission(s). Complete or unassign active missions first.`,
        });
        return;
      }

      if (requested === 'ON_MISSION' && ongoingMissions.length === 0) {
        res.status(400).json({
          error: `${hero.name} has no ongoing missions. Assign them to an active mission to mark On Mission.`,
        });
        return;
      }

      if (requested === 'AVAILABLE' && ongoingMissions.length > 0) {
        res.status(400).json({
          error: `${hero.name} is currently assigned to ongoing mission(s) and must remain On Mission until they complete.`,
        });
        return;
      }

      await prisma.hero.update({
        where: { id },
        data: {
          status: requested,
          manualRest: requested === 'RESTING',
        },
      });

      await recalculateHeroStatus(id);

      const updated = await prisma.hero.findUnique({
        where: { id },
        include: {
          abilities: { include: { ability: true } },
          assignments: { include: { mission: true } },
        },
      });

      await createActivityLog({
        actorName: req.user!.name,
        action: 'HERO_STATUS_UPDATED',
        details: `${hero.name} availability set to ${updated!.status}`,
      });

      res.json({ hero: formatHero(updated) });
    } catch (err) {
      console.error('Update hero status error:', err);
      res.status(500).json({ error: 'Failed to update hero status.' });
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const hero = await prisma.hero.findUnique({ where: { id } });
      if (!hero) {
        res.status(404).json({ error: 'Hero not found.' });
        return;
      }

      await prisma.hero.delete({ where: { id } });
      await createActivityLog({
        actorName: req.user!.name,
        action: 'HERO_DELETED',
        details: `Removed hero ${hero.name} (${hero.code})`,
      });
      res.json({ message: 'Hero removed.' });
    } catch (err) {
      console.error('Delete hero error:', err);
      res.status(500).json({ error: 'Failed to delete hero.' });
    }
  }
);

export default router;
