
import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

import User from '../models/User.js';
import Hero from '../models/Hero.js';
import SystemSetting from '../models/SystemSetting.js';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { createActivityLog } from '../services/notification.service.js';

const router = Router();

// Validation schemas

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

// GET /api/admin/users

router.get('/users', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  try {
    const users = await User.find()
      .select('name email role active createdAt')
      .sort({ createdAt: 1 })
      .lean();

    const userIds = users.map((user) => user._id);

    const heroes = await Hero.find({
      userId: { $in: userIds },
    })
      .select('userId code name status')
      .lean();

    const heroMap = new Map(
      heroes.map((hero) => [
        hero.userId.toString(),
        {
          id: hero._id.toString(),
          code: hero.code,
          name: hero.name,
          status: hero.status,
        },
      ])
    );

    const formattedUsers = users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      createdAt: user.createdAt,
      hero: heroMap.get(user._id.toString()) || null,
    }));

    res.json({ users: formattedUsers });
  } catch (error) {
    console.error('Admin list users error:', error);

    res.status(500).json({
      error: 'Failed to load users.',
    });
  }
});

// POST /api/admin/users

router.post('/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid user data.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { name, email, password, role, heroId } = parsed.data;

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({
      email: normalizedEmail,
    });

    if (existing) {
      res.status(409).json({
        error: 'Email already registered.',
      });
      return;
    }

    if (heroId && !mongoose.isValidObjectId(heroId)) {
      res.status(400).json({
        error: 'Invalid hero ID.',
      });
      return;
    }

    if (heroId) {
      const hero = await Hero.findById(heroId);

      if (!hero) {
        res.status(404).json({
          error: 'Hero not found.',
        });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
    });

    if (heroId) {
      await Hero.findByIdAndUpdate(heroId, {
        userId: user._id,
      });
    }

    await createActivityLog({
      actorName: req.user.name,
      action: 'USER_CREATED',
      details: `Created ${role} account for ${user.email}`,
    });

    res.status(201).json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
      },
    });
  } catch (error) {
    console.error('Admin create user error:', error);

    res.status(500).json({
      error: 'Failed to create user.',
    });
  }
});

// PATCH /api/admin/users/:id

router.patch('/users/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      res.status(404).json({
        error: 'User not found.',
      });
      return;
    }

    const parsed = updateUserSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid user update payload.',
      });
      return;
    }

    const { name, role, active, heroId } = parsed.data;

    const user = await User.findById(id);

    if (!user) {
      res.status(404).json({
        error: 'User not found.',
      });
      return;
    }

    if (heroId) {
      if (!mongoose.isValidObjectId(heroId)) {
        res.status(400).json({
          error: 'Invalid hero ID.',
        });
        return;
      }

      const targetHero = await Hero.findById(heroId);

      if (!targetHero) {
        res.status(404).json({
          error: 'Hero not found.',
        });
        return;
      }
    }

    if (name !== undefined) user.name = name.trim();
    if (role !== undefined) user.role = role;
    if (active !== undefined) user.active = active;

    await user.save();

    if (heroId !== undefined) {
      // Remove the user's previous hero connection.

      await Hero.updateMany(
        { userId: user._id },
        { $set: { userId: null } }
      );

      // Connect the new hero if an ID was provided.

      if (heroId) {
        await Hero.findByIdAndUpdate(heroId, {
          userId: user._id,
        });
      }
    }

    const updated = await User.findById(id)
      .select('name email role active')
      .lean();

    const linkedHero = await Hero.findOne({
      userId: user._id,
    })
      .select('code name')
      .lean();

    res.json({
      user: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        role: updated.role,
        active: updated.active,
        hero: linkedHero
          ? {
              id: linkedHero._id.toString(),
              code: linkedHero.code,
              name: linkedHero.name,
            }
          : null,
      },
    });
  } catch (error) {
    console.error('Admin update user error:', error);

    res.status(500).json({
      error: 'Failed to update user.',
    });
  }
});

// GET /api/admin/settings

router.get('/settings', requireAuth, async (_req, res) => {
  try {
    const settings = await SystemSetting.find()
      .sort({ key: 1 })
      .lean();

    const formattedSettings = settings.map((setting) => ({
      key: setting.key,
      value: setting.value,
      description: setting.description,
      updatedAt: setting.updatedAt,
    }));

    res.json({ settings: formattedSettings });
  } catch (error) {
    console.error('Get settings error:', error);

    res.status(500).json({
      error: 'Failed to load settings.',
    });
  }
});

// PUT /api/admin/settings

router.put('/settings', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid settings payload.',
      });
      return;
    }

    for (const item of parsed.data.settings) {
      await SystemSetting.findOneAndUpdate(
        { key: item.key },
        {
          $set: { value: item.value },
          $setOnInsert: { key: item.key },
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
        }
      );
    }

    await createActivityLog({
      actorName: req.user.name,
      action: 'SETTINGS_UPDATED',
      details: 'Updated operational settings',
    });

    const settings = await SystemSetting.find()
      .sort({ key: 1 })
      .lean();

    res.json({ settings });
  } catch (error) {
    console.error('Update settings error:', error);

    res.status(500).json({
      error: 'Failed to update settings.',
    });
  }
});

export default router;
