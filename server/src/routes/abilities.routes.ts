import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

const abilitySchema = z.object({
  name: z.string().min(2).max(60),
  category: z.string().min(2).max(40).optional().default('General'),
  description: z.string().max(240).optional().default(''),
});

router.get('/', requireAuth, async (_req: Request, res: Response) => {
  try {
    const abilities = await prisma.ability.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { heroes: true, missions: true },
        },
      },
    });
    res.json({ abilities });
  } catch (err) {
    console.error('List abilities error:', err);
    res.status(500).json({ error: 'Failed to fetch abilities.' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const parsed = abilitySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid ability data.', details: parsed.error.flatten() });
        return;
      }

      const existing = await prisma.ability.findUnique({
        where: { name: parsed.data.name.trim() },
      });
      if (existing) {
        res.status(409).json({ error: 'Ability already exists.' });
        return;
      }

      const ability = await prisma.ability.create({
        data: {
          name: parsed.data.name.trim(),
          category: parsed.data.category.trim(),
          description: parsed.data.description.trim(),
        },
      });
      res.status(201).json({ ability });
    } catch (err) {
      console.error('Create ability error:', err);
      res.status(500).json({ error: 'Failed to create ability.' });
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await prisma.ability.delete({ where: { id } });
      res.json({ message: 'Ability deleted.' });
    } catch (err) {
      console.error('Delete ability error:', err);
      res.status(500).json({ error: 'Failed to delete ability.' });
    }
  }
);

export default router;
