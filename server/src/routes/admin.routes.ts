import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { createActivityLog } from '../services/notification.service';

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['COMMANDER', 'HERO', 'ADMIN']),
  heroId: z.string().nullable().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['COMMANDER', 'HERO', 'ADMIN']).optional(),
  active: z.boolean().optional(),
  heroId: z.string().nullable().optional(),
});

const updateSettingsSchema = z.object({
  settings: z.array(
    z.object({
      key: z.string().min(1),
      value: z.string().min(1),
    })
  ),
});

router.get('/users', requireAuth, requireRole('ADMIN'), async (_req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        hero: { select: { id: true, code: true, name: true, status: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ users });
  } catch (err) {
    console.error('Admin list users error:', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

router.post('/users', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user data.', details: parsed.error.flatten() });
      return;
    }

    const { name, email, password, role, heroId } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      res.status(409).json({ error: 'Email already registered.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase(),
        passwordHash,
        role,
      },
    });

    if (heroId) {
      await prisma.hero.update({
        where: { id: heroId },
        data: { userId: user.id },
      });
    }

    await createActivityLog({
      actorName: req.user!.name,
      action: 'USER_CREATED',
      details: `Created ${role} account for ${user.email}`,
    });

    res.status(201).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
      },
    });
  } catch (err) {
    console.error('Admin create user error:', err);
    res.status(500).json({ error: 'Failed to create user.' });
  }
});

router.patch('/users/:id', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user update payload.' });
      return;
    }

    const { name, role, active, heroId } = parsed.data;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: name.trim() } : {}),
          ...(role !== undefined ? { role } : {}),
          ...(active !== undefined ? { active } : {}),
        },
      });

      if (heroId !== undefined) {
        // Clear previous hero link for this user
        await tx.hero.updateMany({
          where: { userId: id },
          data: { userId: null },
        });
        if (heroId) {
          await tx.hero.update({
            where: { id: heroId },
            data: { userId: id },
          });
        }
      }
    });

    const updated = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        hero: { select: { id: true, code: true, name: true } },
      },
    });

    res.json({ user: updated });
  } catch (err) {
    console.error('Admin update user error:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

router.get('/settings', requireAuth, async (_req: Request, res: Response) => {
  try {
    const settings = await prisma.systemSetting.findMany({
      orderBy: { key: 'asc' },
    });
    res.json({ settings });
  } catch (err) {
    console.error('Get settings error:', err);
    res.status(500).json({ error: 'Failed to load settings.' });
  }
});

router.put('/settings', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }

    for (const item of parsed.data.settings) {
      await prisma.systemSetting.upsert({
        where: { key: item.key },
        update: { value: item.value },
        create: { key: item.key, value: item.value },
      });
    }

    await createActivityLog({
      actorName: req.user!.name,
      action: 'SETTINGS_UPDATED',
      details: `Updated operational settings`,
    });

    const settings = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ settings });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

export default router;
