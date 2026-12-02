
import { Router } from 'express';
import mongoose from 'mongoose';

import Notification from '../models/Notification.js';

import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/notifications

router.get('/', requireAuth, async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const formattedNotifications = notifications.map(
      (notification) => ({
        id: notification._id.toString(),
        userId: notification.userId.toString(),
        title: notification.title,
        message: notification.message,
        type: notification.type,
        read: notification.read,
        link: notification.link,
        createdAt: notification.createdAt,
        updatedAt: notification.updatedAt,
      })
    );

    const unreadCount = notifications.filter(
      (notification) => !notification.read
    ).length;

    res.json({
      notifications: formattedNotifications,
      unreadCount,
    });
  } catch (error) {
    console.error('List notifications error:', error);

    res.status(500).json({
      error: 'Failed to load notifications.',
    });
  }
});

// PATCH /api/notifications/:id/read

router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      res.status(404).json({
        error: 'Notification not found.',
      });
      return;
    }

    const notification = await Notification.findOne({
      _id: id,
      userId: req.user.id,
    });

    if (!notification) {
      res.status(404).json({
        error: 'Notification not found.',
      });
      return;
    }

    notification.read = true;

    await notification.save();

    res.json({
      message: 'Marked as read.',
    });
  } catch (error) {
    console.error('Mark notification read error:', error);

    res.status(500).json({
      error: 'Failed to update notification.',
    });
  }
});

// PATCH /api/notifications/read-all

router.patch('/read-all', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany(
      {
        userId: req.user.id,
        read: false,
      },
      {
        $set: { read: true },
      }
    );

    res.json({
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    console.error('Mark all read error:', error);

    res.status(500).json({
      error: 'Failed to update notifications.',
    });
  }
});

export default router;
