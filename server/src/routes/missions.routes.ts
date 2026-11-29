import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { recalculateHeroStatus } from '../services/availability.service';
import { createActivityLog, notifyHeroIfLinked } from '../services/notification.service';

const router = Router();

const missionCreateSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(3000),
  location: z.string().max(160).optional().default('New York Sector'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  deadline: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid deadline is required'),
  scheduleStart: z.string().nullable().optional(),
  scheduleEnd: z.string().nullable().optional(),
  requiredAbilityIds: z.array(z.string()).optional().default([]),
});

const missionUpdateSchema = missionCreateSchema.partial();

const statusChangeSchema = z.object({
  status: z.enum(['PENDING', 'ONGOING', 'COMPLETED']),
  progressNotes: z.string().max(2000).optional(),
  completionNotes: z.string().max(2000).optional(),
});

function formatMission(m: any) {
  return {
    id: m.id,
    code: m.code,
    title: m.title,
    description: m.description,
    location: m.location,
    priority: m.priority,
    status: m.status,
    deadline: m.deadline,
    scheduleStart: m.scheduleStart,
    scheduleEnd: m.scheduleEnd,
    progressNotes: m.progressNotes,
    completionNotes: m.completionNotes,
    completedAt: m.completedAt,
    createdById: m.createdById,
    createdBy: m.createdBy
      ? { id: m.createdBy.id, name: m.createdBy.name, role: m.createdBy.role }
      : null,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    requiredAbilities: (m.requiredAbilities || []).map((ra: any) => ({
      id: ra.ability.id,
      name: ra.ability.name,
      category: ra.ability.category,
    })),
    assignedHeroes: (m.assignments || []).map((a: any) => ({
      assignmentId: a.id,
      heroId: a.hero.id,
      code: a.hero.code,
      name: a.hero.name,
      alias: a.hero.alias,
      avatarUrl: a.hero.avatarUrl,
      status: a.hero.status,
      roleInMission: a.roleInMission,
      assignedAt: a.assignedAt,
      abilities: (a.hero.abilities || []).map((ha: any) => ha.ability.name),
    })),
    activityLogs: m.activityLogs || [],
  };
}

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const priority = req.query.priority as string | undefined;
    const heroId = req.query.heroId as string | undefined;
    const search = (req.query.search as string | undefined)?.trim().toLowerCase();
    const deadlineFilter = req.query.deadlineFilter as string | undefined;

    const where: any = {};

    if (status && ['PENDING', 'ONGOING', 'COMPLETED'].includes(status)) {
      where.status = status;
    }
    if (priority && ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
      where.priority = priority;
    }
    if (heroId) {
      where.assignments = { some: { heroId } };
    }

    // If user is a HERO and asks for mine=true, filter to their heroId
    if (req.query.mine === 'true' && req.user!.heroId) {
      where.assignments = { some: { heroId: req.user!.heroId } };
    }

    const now = new Date();
    if (deadlineFilter === 'overdue') {
      where.deadline = { lt: now };
      where.status = { not: 'COMPLETED' };
    } else if (deadlineFilter === 'upcoming') {
      const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      where.deadline = { gte: now, lte: next7Days };
      where.status = { not: 'COMPLETED' };
    }

    const missions = await prisma.mission.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        requiredAbilities: { include: { ability: true } },
        assignments: {
          include: {
            hero: {
              include: { abilities: { include: { ability: true } } },
            },
          },
        },
      },
      orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
    });

    let formatted = missions.map(formatMission);
    if (search) {
      formatted = formatted.filter(
        (m) =>
          m.title.toLowerCase().includes(search) ||
          m.code.toLowerCase().includes(search) ||
          m.description.toLowerCase().includes(search) ||
          m.location.toLowerCase().includes(search) ||
          m.assignedHeroes.some((h: any) => h.name.toLowerCase().includes(search))
      );
    }

    res.json({ missions: formatted });
  } catch (err) {
    console.error('List missions error:', err);
    res.status(500).json({ error: 'Failed to load missions.' });
  }
});

router.get('/history', requireAuth, async (req: Request, res: Response) => {
  try {
    const priority = req.query.priority as string | undefined;
    const heroId = req.query.heroId as string | undefined;
    const search = (req.query.search as string | undefined)?.trim().toLowerCase();

    const where: any = { status: 'COMPLETED' };
    if (priority && ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
      where.priority = priority;
    }
    if (heroId) {
      where.assignments = { some: { heroId } };
    }
    if (req.user!.role === 'HERO' && req.query.mine === 'true' && req.user!.heroId) {
      where.assignments = { some: { heroId: req.user!.heroId } };
    }

    const missions = await prisma.mission.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        requiredAbilities: { include: { ability: true } },
        assignments: {
          include: {
            hero: {
              include: { abilities: { include: { ability: true } } },
            },
          },
        },
      },
      orderBy: { completedAt: 'desc' },
    });

    let formatted = missions.map(formatMission);
    if (search) {
      formatted = formatted.filter(
        (m) =>
          m.title.toLowerCase().includes(search) ||
          m.code.toLowerCase().includes(search) ||
          m.location.toLowerCase().includes(search) ||
          m.assignedHeroes.some((h: any) => h.name.toLowerCase().includes(search))
      );
    }

    res.json({ missions: formatted });
  } catch (err) {
    console.error('Mission history error:', err);
    res.status(500).json({ error: 'Failed to load mission history.' });
  }
});

router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const mission = await prisma.mission.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        requiredAbilities: { include: { ability: true } },
        assignments: {
          include: {
            hero: {
              include: { abilities: { include: { ability: true } } },
            },
          },
        },
        activityLogs: {
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
      },
    });

    if (!mission) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }

    res.json({ mission: formatMission(mission) });
  } catch (err) {
    console.error('Get mission error:', err);
    res.status(500).json({ error: 'Failed to load mission.' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const parsed = missionCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid mission data.', details: parsed.error.flatten() });
        return;
      }

      const data = parsed.data;
      const deadline = new Date(data.deadline);
      const scheduleStart = data.scheduleStart ? new Date(data.scheduleStart) : null;
      const scheduleEnd = data.scheduleEnd ? new Date(data.scheduleEnd) : null;

      if (scheduleStart && scheduleEnd && scheduleEnd <= scheduleStart) {
        res.status(400).json({ error: 'Scheduled end time must be after scheduled start time.' });
        return;
      }

      const count = await prisma.mission.count();
      const code = `MSN-${String(count + 1).padStart(3, '0')}`;

      const mission = await prisma.mission.create({
        data: {
          code,
          title: data.title.trim(),
          description: data.description.trim(),
          location: data.location.trim(),
          priority: data.priority,
          status: 'PENDING',
          deadline,
          scheduleStart,
          scheduleEnd,
          createdById: req.user!.id,
          requiredAbilities: {
            create: data.requiredAbilityIds.map((abilityId) => ({ abilityId })),
          },
        },
        include: {
          createdBy: { select: { id: true, name: true, role: true } },
          requiredAbilities: { include: { ability: true } },
          assignments: {
            include: { hero: { include: { abilities: { include: { ability: true } } } } },
          },
        },
      });

      await createActivityLog({
        missionId: mission.id,
        actorName: req.user!.name,
        action: 'MISSION_CREATED',
        details: `Created ${mission.priority} priority mission "${mission.title}" (${mission.code})`,
      });

      res.status(201).json({ mission: formatMission(mission) });
    } catch (err) {
      console.error('Create mission error:', err);
      res.status(500).json({ error: 'Failed to create mission.' });
    }
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const parsed = missionUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid mission update data.', details: parsed.error.flatten() });
        return;
      }

      const existing = await prisma.mission.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const data = parsed.data;
      const scheduleStart =
        data.scheduleStart !== undefined
          ? data.scheduleStart
            ? new Date(data.scheduleStart)
            : null
          : existing.scheduleStart;
      const scheduleEnd =
        data.scheduleEnd !== undefined
          ? data.scheduleEnd
            ? new Date(data.scheduleEnd)
            : null
          : existing.scheduleEnd;

      if (scheduleStart && scheduleEnd && scheduleEnd <= scheduleStart) {
        res.status(400).json({ error: 'Scheduled end time must be after scheduled start time.' });
        return;
      }

      await prisma.$transaction(async (tx) => {
        if (data.requiredAbilityIds !== undefined) {
          await tx.missionAbility.deleteMany({ where: { missionId: id } });
          if (data.requiredAbilityIds.length > 0) {
            await tx.missionAbility.createMany({
              data: data.requiredAbilityIds.map((abilityId) => ({
                missionId: id,
                abilityId,
              })),
            });
          }
        }

        await tx.mission.update({
          where: { id },
          data: {
            ...(data.title !== undefined ? { title: data.title.trim() } : {}),
            ...(data.description !== undefined ? { description: data.description.trim() } : {}),
            ...(data.location !== undefined ? { location: data.location.trim() } : {}),
            ...(data.priority !== undefined ? { priority: data.priority } : {}),
            ...(data.deadline !== undefined ? { deadline: new Date(data.deadline) } : {}),
            scheduleStart,
            scheduleEnd,
          },
        });
      });

      await createActivityLog({
        missionId: id,
        actorName: req.user!.name,
        action: 'MISSION_UPDATED',
        details: `Updated mission details for ${existing.code}`,
      });

      const updated = await prisma.mission.findUnique({
        where: { id },
        include: {
          createdBy: { select: { id: true, name: true, role: true } },
          requiredAbilities: { include: { ability: true } },
          assignments: {
            include: { hero: { include: { abilities: { include: { ability: true } } } } },
          },
        },
      });

      res.json({ mission: formatMission(updated) });
    } catch (err) {
      console.error('Update mission error:', err);
      res.status(500).json({ error: 'Failed to update mission.' });
    }
  }
);

router.patch('/:id/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const parsed = statusChangeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status transition payload.' });
      return;
    }

    const mission = await prisma.mission.findUnique({
      where: { id },
      include: { assignments: true },
    });
    if (!mission) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }

    const isCommanderOrAdmin =
      req.user!.role === 'COMMANDER' || req.user!.role === 'ADMIN';
    const isAssignedHero =
      req.user!.role === 'HERO' &&
      req.user!.heroId &&
      mission.assignments.some((a) => a.heroId === req.user!.heroId);

    if (!isCommanderOrAdmin && !isAssignedHero) {
      res.status(403).json({ error: 'You are not authorized to update this mission status.' });
      return;
    }

    const nextStatus = parsed.data.status;

    // Heroes can only start a PENDING mission (PENDING -> ONGOING) or update progressNotes on ONGOING
    if (!isCommanderOrAdmin) {
      if (nextStatus === 'COMPLETED') {
        res.status(403).json({
          error: 'Only a Mission Commander or Admin can mark a mission as Completed.',
        });
        return;
      }
      if (mission.status === 'COMPLETED') {
        res.status(400).json({ error: 'Cannot reopen a completed mission.' });
        return;
      }
    }

    // Valid transition check: prevent jumping directly PENDING -> COMPLETED without going ONGOING unless Commander confirms,
    // actually let's allow PENDING -> ONGOING, ONGOING -> COMPLETED, ONGOING -> PENDING, and COMPLETED -> PENDING (reopen) for Commanders.
    // Prevent PENDING -> COMPLETED directly to enforce realistic workflow!
    if (mission.status === 'PENDING' && nextStatus === 'COMPLETED') {
      res.status(400).json({
        error: 'A Pending mission must be moved to Ongoing before it can be marked Completed.',
      });
      return;
    }

    const completedAt =
      nextStatus === 'COMPLETED'
        ? new Date()
        : nextStatus === 'PENDING' || nextStatus === 'ONGOING'
        ? null
        : mission.completedAt;

    await prisma.mission.update({
      where: { id },
      data: {
        status: nextStatus,
        completedAt,
        ...(parsed.data.progressNotes !== undefined
          ? { progressNotes: parsed.data.progressNotes }
          : {}),
        ...(parsed.data.completionNotes !== undefined
          ? { completionNotes: parsed.data.completionNotes }
          : {}),
      },
    });

    // Recalculate availability for all assigned heroes
    for (const assignment of mission.assignments) {
      await recalculateHeroStatus(assignment.heroId);
      await notifyHeroIfLinked({
        heroId: assignment.heroId,
        title: `Mission ${mission.code} ${nextStatus}`,
        message: `"${mission.title}" status changed to ${nextStatus}.`,
        type: 'STATUS',
        link: `/missions/${mission.id}`,
      });
    }

    await createActivityLog({
      missionId: id,
      actorName: req.user!.name,
      action: 'MISSION_STATUS_CHANGED',
      details: `${mission.code} transitioned from ${mission.status} to ${nextStatus}`,
    });

    const updated = await prisma.mission.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        requiredAbilities: { include: { ability: true } },
        assignments: {
          include: { hero: { include: { abilities: { include: { ability: true } } } } },
        },
        activityLogs: { orderBy: { createdAt: 'desc' }, take: 25 },
      },
    });

    res.json({ mission: formatMission(updated) });
  } catch (err) {
    console.error('Status change error:', err);
    res.status(500).json({ error: 'Failed to update mission status.' });
  }
});

router.delete(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const mission = await prisma.mission.findUnique({
        where: { id },
        include: { assignments: true },
      });
      if (!mission) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const heroIds = mission.assignments.map((a) => a.heroId);
      await prisma.mission.delete({ where: { id } });

      for (const heroId of heroIds) {
        await recalculateHeroStatus(heroId);
      }

      await createActivityLog({
        actorName: req.user!.name,
        action: 'MISSION_DELETED',
        details: `Deleted mission ${mission.code} (${mission.title})`,
      });

      res.json({ message: 'Mission deleted.' });
    } catch (err) {
      console.error('Delete mission error:', err);
      res.status(500).json({ error: 'Failed to delete mission.' });
    }
  }
);

export default router;
