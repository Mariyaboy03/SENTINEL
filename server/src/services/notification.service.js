
import ActivityLog from '../models/ActivityLog.js';
import Notification from '../models/Notification.js';
import Hero from '../models/Hero.js';
import User from '../models/User.js';

export async function createActivityLog(params) {
  await ActivityLog.create({
    missionId: params.missionId ?? null,
    actorName: params.actorName,
    action: params.action,
    details: params.details ?? '',
  });
}

export async function notifyUser(params) {
  await Notification.create({
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type ?? 'INFO',
    link: params.link ?? null,
  });
}

export async function notifyHeroIfLinked(params) {
  const hero = await Hero.findById(params.heroId).select('userId');

  if (hero?.userId) {
    await notifyUser({
      userId: hero.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link,
    });
  }
}

export async function notifyCommanders(params) {
  const commanders = await User.find({
    role: { $in: ['COMMANDER', 'ADMIN'] },
    active: true,
  }).select('_id');

  if (commanders.length === 0) {
    return;
  }

  await Notification.insertMany(
    commanders.map((commander) => ({
      userId: commander._id,
      title: params.title,
      message: params.message,
      type: params.type ?? 'INFO',
      link: params.link ?? null,
    }))
  );
}
