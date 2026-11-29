import { prisma } from '../lib/prisma';

export async function createActivityLog(params: {
  missionId?: string | null;
  actorName: string;
  action: string;
  details?: string;
}): Promise<void> {
  await prisma.activityLog.create({
    data: {
      missionId: params.missionId ?? null,
      actorName: params.actorName,
      action: params.action,
      details: params.details ?? '',
    },
  });
}

export async function notifyUser(params: {
  userId: string;
  title: string;
  message: string;
  type?: 'INFO' | 'WARNING' | 'ASSIGNMENT' | 'STATUS' | 'DEADLINE';
  link?: string;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type ?? 'INFO',
      link: params.link ?? '',
    },
  });
}

export async function notifyHeroIfLinked(params: {
  heroId: string;
  title: string;
  message: string;
  type?: 'INFO' | 'WARNING' | 'ASSIGNMENT' | 'STATUS' | 'DEADLINE';
  link?: string;
}): Promise<void> {
  const hero = await prisma.hero.findUnique({
    where: { id: params.heroId },
    select: { userId: true },
  });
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

export async function notifyCommanders(params: {
  title: string;
  message: string;
  type?: 'INFO' | 'WARNING' | 'ASSIGNMENT' | 'STATUS' | 'DEADLINE';
  link?: string;
}): Promise<void> {
  const commanders = await prisma.user.findMany({
    where: { role: { in: ['COMMANDER', 'ADMIN'] }, active: true },
    select: { id: true },
  });
  if (commanders.length === 0) return;

  await prisma.notification.createMany({
    data: commanders.map((c) => ({
      userId: c.id,
      title: params.title,
      message: params.message,
      type: params.type ?? 'INFO',
      link: params.link ?? '',
    })),
  });
}
