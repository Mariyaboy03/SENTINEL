import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import {
  getMissionRecommendations,
  recalculateHeroStatus,
  validateHeroAssignment,
} from '../services/availability.service';
import { createActivityLog, notifyHeroIfLinked } from '../services/notification.service';

const router = Router();

const assignSchema = z.object({
  missionId: z.string().min(1),
  heroIds: z.array(z.string().min(1)).min(1),
  roleInMission: z.string().max(80).optional().default('Operative'),
});

const validateSchema = z.object({
  missionId: z.string().min(1),
  heroIds: z.array(z.string().min(1)),
});

router.get('/recommendations/:missionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const missionId = String(req.params.missionId);
    const recommendations = await getMissionRecommendations(missionId);
    res.json({ recommendations });
  } catch (err: any) {
    if (err.message === 'Mission not found') {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }
    console.error('Recommendations error:', err);
    res.status(500).json({ error: 'Failed to generate hero recommendations.' });
  }
});

router.post(
  '/validate',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const parsed = validateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid validation payload.' });
        return;
      }

      const results: Record<string, any> = {};
      for (const heroId of parsed.data.heroIds) {
        results[heroId] = await validateHeroAssignment(parsed.data.missionId, heroId);
      }

      res.json({ results });
    } catch (err) {
      console.error('Validate assignment error:', err);
      res.status(500).json({ error: 'Failed to validate assignments.' });
    }
  }
);

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const parsed = assignSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid assignment payload.', details: parsed.error.flatten() });
        return;
      }

      const { missionId, heroIds, roleInMission } = parsed.data;
      const mission = await prisma.mission.findUnique({ where: { id: missionId } });
      if (!mission) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      // Validate every hero before committing
      const validations = await Promise.all(
        heroIds.map(async (heroId) => ({
          heroId,
          result: await validateHeroAssignment(missionId, heroId),
        }))
      );

      const failed = validations.filter((v) => !v.result.valid);
      if (failed.length > 0) {
        const errorMessages = failed.flatMap((f) => f.result.hardConflicts);
        res.status(409).json({
          error: errorMessages[0] || 'Assignment validation failed.',
          conflicts: errorMessages,
        });
        return;
      }

      await prisma.$transaction(async (tx) => {
        for (const heroId of heroIds) {
          await tx.missionAssignment.create({
            data: {
              missionId,
              heroId,
              roleInMission,
            },
          });
        }
      });

      const assignedNames: string[] = [];
      for (const heroId of heroIds) {
        await recalculateHeroStatus(heroId);
        const hero = await prisma.hero.findUnique({
          where: { id: heroId },
          select: { name: true },
        });
        if (hero) assignedNames.push(hero.name);

        await notifyHeroIfLinked({
          heroId,
          title: `New Assignment: ${mission.code}`,
          message: `You have been assigned to "${mission.title}" (${mission.priority} priority).`,
          type: 'ASSIGNMENT',
          link: `/missions/${mission.id}`,
        });
      }

      await createActivityLog({
        missionId,
        actorName: req.user!.name,
        action: 'HERO_ASSIGNED',
        details: `Assigned ${assignedNames.join(', ')} to ${mission.code} (${mission.title})`,
      });

      res.status(201).json({
        message: 'Heroes assigned successfully.',
        warnings: validations.flatMap((v) => v.result.softWarnings),
      });
    } catch (err) {
      console.error('Assign hero error:', err);
      res.status(500).json({ error: 'Failed to assign hero(es).' });
    }
  }
);

router.delete(
  '/:missionId/:heroId',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const missionId = String(req.params.missionId);
      const heroId = String(req.params.heroId);

      const assignment = await prisma.missionAssignment.findUnique({
        where: { missionId_heroId: { missionId, heroId } },
        include: {
          mission: { select: { code: true, title: true } },
          hero: { select: { name: true } },
        },
      });

      if (!assignment) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
      }

      await prisma.missionAssignment.delete({
        where: { missionId_heroId: { missionId, heroId } },
      });

      await recalculateHeroStatus(heroId);

      await notifyHeroIfLinked({
        heroId,
        title: `Unassigned from ${assignment.mission.code}`,
        message: `You were removed from "${assignment.mission.title}".`,
        type: 'INFO',
        link: `/missions/${missionId}`,
      });

      await createActivityLog({
        missionId,
        actorName: req.user!.name,
        action: 'HERO_UNASSIGNED',
        details: `Removed ${assignment.hero.name} from ${assignment.mission.code}`,
      });

      res.json({ message: 'Hero removed from mission.' });
    } catch (err) {
      console.error('Remove assignment error:', err);
      res.status(500).json({ error: 'Failed to remove assignment.' });
    }
  }
);

export default router;
