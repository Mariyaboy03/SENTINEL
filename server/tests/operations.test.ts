import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Baxter Building: Fantastic Force API Integration Tests', () => {
  let commanderToken = '';
  let heroToken = '';
  let createdHeroId = '';
  let restingHeroId = '';
  let missionAId = '';
  let missionBId = '';

  beforeAll(async () => {
    const cmdRes = await request(app).post('/api/auth/login').send({
      email: 'commander@baxter.org',
      password: 'Baxter2026!',
    });
    expect(cmdRes.status).toBe(200);
    commanderToken = cmdRes.body.token;

    const heroRes = await request(app).post('/api/auth/login').send({
      email: 'reed@baxter.org',
      password: 'Baxter2026!',
    });
    expect(heroRes.status).toBe(200);
    heroToken = heroRes.body.token;
  });

  afterAll(async () => {
    if (missionAId) {
      await prisma.mission.deleteMany({ where: { id: missionAId } });
    }
    if (missionBId) {
      await prisma.mission.deleteMany({ where: { id: missionBId } });
    }
    if (createdHeroId) {
      await prisma.hero.deleteMany({ where: { id: createdHeroId } });
    }
    if (restingHeroId) {
      await prisma.hero.deleteMany({ where: { id: restingHeroId } });
    }
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and enforces role-based access', async () => {
    const unauth = await request(app).get('/api/heroes');
    expect(unauth.status).toBe(401);

    const forbiddenMission = await request(app)
      .post('/api/missions')
      .set('Authorization', `Bearer ${heroToken}`)
      .send({
        title: 'Unauthorized Mission',
        description: 'Should be blocked for HERO role',
        priority: 'LOW',
        deadline: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(forbiddenMission.status).toBe(403);
  });

  it('creates heroes, manages availability, and blocks invalid resting transition', async () => {
    const abilitiesRes = await request(app)
      .get('/api/abilities')
      .set('Authorization', `Bearer ${commanderToken}`);
    expect(abilitiesRes.status).toBe(200);
    const science = abilitiesRes.body.abilities.find((a: any) => a.name === 'Science');
    expect(science).toBeDefined();

    const h1 = await request(app)
      .post('/api/heroes')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({
        name: 'Test Operative Alpha',
        alias: 'Alpha',
        expertise: 'Quantum Containment',
        status: 'AVAILABLE',
        abilityIds: [science.id],
      });
    expect(h1.status).toBe(201);
    createdHeroId = h1.body.hero.id;
    expect(h1.body.hero.status).toBe('AVAILABLE');

    const h2 = await request(app)
      .post('/api/heroes')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({
        name: 'Test Operative Resting',
        alias: 'Beta',
        status: 'RESTING',
        abilityIds: [science.id],
      });
    expect(h2.status).toBe(201);
    restingHeroId = h2.body.hero.id;
    expect(h2.body.hero.status).toBe('RESTING');
  });

  it('creates missions, validates assignments, blocks resting/overlap/duplicates, and recalculates availability on completion', async () => {
    const now = Date.now();
    const start = new Date(now + 3600 * 1000).toISOString();
    const end = new Date(now + 5 * 3600 * 1000).toISOString();
    const deadline = new Date(now + 24 * 3600 * 1000).toISOString();

    const mA = await request(app)
      .post('/api/missions')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({
        title: 'Test Portal Breach A',
        description: 'Integration test mission A',
        priority: 'CRITICAL',
        deadline,
        scheduleStart: start,
        scheduleEnd: end,
      });
    expect(mA.status).toBe(201);
    missionAId = mA.body.mission.id;

    // Overlapping Mission B
    const mB = await request(app)
      .post('/api/missions')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({
        title: 'Test Portal Breach B (Overlap)',
        description: 'Overlaps Mission A',
        priority: 'HIGH',
        deadline,
        scheduleStart: new Date(now + 2 * 3600 * 1000).toISOString(),
        scheduleEnd: new Date(now + 6 * 3600 * 1000).toISOString(),
      });
    expect(mB.status).toBe(201);
    missionBId = mB.body.mission.id;

    // 1. Block assigning RESTING hero
    const assignResting = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ missionId: missionAId, heroIds: [restingHeroId] });
    expect(assignResting.status).toBe(409);

    // 2. Assign AVAILABLE hero to Mission A
    const assignAvail = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ missionId: missionAId, heroIds: [createdHeroId] });
    expect(assignAvail.status).toBe(201);

    // 3. Block duplicate assignment to Mission A
    const assignDup = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ missionId: missionAId, heroIds: [createdHeroId] });
    expect(assignDup.status).toBe(409);

    // 4. Block overlapping assignment to Mission B
    const assignOverlap = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ missionId: missionBId, heroIds: [createdHeroId] });
    expect(assignOverlap.status).toBe(409);

    // 5. Block direct PENDING -> COMPLETED transition
    const invalidComplete = await request(app)
      .patch(`/api/missions/${missionAId}/status`)
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ status: 'COMPLETED' });
    expect(invalidComplete.status).toBe(400);

    // 6. Start Mission A (PENDING -> ONGOING) -> hero becomes ON_MISSION
    const startRes = await request(app)
      .patch(`/api/missions/${missionAId}/status`)
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ status: 'ONGOING' });
    expect(startRes.status).toBe(200);

    const heroCheck1 = await request(app)
      .get(`/api/heroes/${createdHeroId}`)
      .set('Authorization', `Bearer ${commanderToken}`);
    expect(heroCheck1.body.hero.status).toBe('ON_MISSION');

    // 7. Block marking ON_MISSION hero as RESTING
    const blockRest = await request(app)
      .patch(`/api/heroes/${createdHeroId}/status`)
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ status: 'RESTING' });
    expect(blockRest.status).toBe(400);

    // 8. Complete Mission A -> hero recalculates back to AVAILABLE & mission appears in history
    const completeRes = await request(app)
      .patch(`/api/missions/${missionAId}/status`)
      .set('Authorization', `Bearer ${commanderToken}`)
      .send({ status: 'COMPLETED', completionNotes: 'Test complete' });
    expect(completeRes.status).toBe(200);

    const heroCheck2 = await request(app)
      .get(`/api/heroes/${createdHeroId}`)
      .set('Authorization', `Bearer ${commanderToken}`);
    expect(heroCheck2.body.hero.status).toBe('AVAILABLE');

    const historyRes = await request(app)
      .get('/api/missions/history')
      .set('Authorization', `Bearer ${commanderToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.missions.some((m: any) => m.id === missionAId)).toBe(true);
  });

  it('returns real dashboard stats, analytics, and best-fit recommendations', async () => {
    const [statsRes, analyticsRes, recRes] = await Promise.all([
      request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${commanderToken}`),
      request(app)
        .get('/api/dashboard/analytics')
        .set('Authorization', `Bearer ${commanderToken}`),
      request(app)
        .get(`/api/assignments/recommendations/${missionBId}`)
        .set('Authorization', `Bearer ${commanderToken}`),
    ]);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.missionStats.total).toBeGreaterThan(0);
    expect(statsRes.body.heroStats.total).toBeGreaterThan(0);

    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalMissions).toBeGreaterThan(0);

    expect(recRes.status).toBe(200);
    expect(Array.isArray(recRes.body.recommendations)).toBe(true);
  });
});
