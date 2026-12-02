
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

import connectDB from './lib/db.js';

import User from './models/User.js';
import Ability from './models/Ability.js';
import Hero from './models/Hero.js';
import HeroAbility from './models/HeroAbility.js';
import Mission from './models/Mission.js';
import MissionAssignment from './models/MissionAssignment.js';
import Notification from './models/Notification.js';
import ActivityLog from './models/ActivityLog.js';
import SystemSetting from './models/SystemSetting.js';




async function main() {
  console.log('Seeding Baxter Building: Fantastic Force database...');

  await connectDB();

  // Clear existing data in dependency order
  await ActivityLog.deleteMany({});
  await Notification.deleteMany({});
  await MissionAssignment.deleteMany({});
  await HeroAbility.deleteMany({});
  await Mission.deleteMany({});
  await Hero.deleteMany({});
  await Ability.deleteMany({});
  await User.deleteMany({});
  await SystemSetting.deleteMany({});

  // 1. System Settings
  await SystemSetting.insertMany([
    {
      key: 'max_active_missions_warning',
      value: '2',
      description:
        'Number of active/pending missions before a hero triggers a fatigue warning.',
    },
    {
      key: 'baxter_alert_level',
      value: 'ELEVATED',
      description: 'Current Baxter Building operational alert status.',
    },
  ]);

  console.log('System settings created successfully.');

  // 2. Users
  const passwordHash = await bcrypt.hash('Baxter2026!', 10);

  const commander = await User.create({
    name: 'Commander Nick Fury',
    email: 'commander@baxter.org',
    passwordHash,
    role: 'COMMANDER',
  });

  const reedUser = await User.create({
    name: 'Reed Richards',
    email: 'reed@baxter.org',
    passwordHash,
    role: 'HERO',
  });

  const sueUser = await User.create({
    name: 'Susan Storm',
    email: 'sue@baxter.org',
    passwordHash,
    role: 'HERO',
  });

  const adminUser = await User.create({
    name: 'H.E.R.B.I.E. Admin',
    email: 'admin@baxter.org',
    passwordHash,
    role: 'ADMIN',
  });

  // 3. Abilities
  const abilityDefs = [
    { name: 'Science', category: 'Research', description: 'Physics, dimensional mechanics, and lab analysis' },
    { name: 'Technology', category: 'Engineering', description: 'Advanced robotics, cybernetics, and Stark/Baxter tech' },
    { name: 'Defence', category: 'Protection', description: 'Force fields, shielding, and perimeter containment' },
    { name: 'Fire Power', category: 'Offense', description: 'Thermal projection, plasma bursts, and aerial heat' },
    { name: 'Strength', category: 'Physical', description: 'Heavy lifting, structural bracing, and brute force' },
    { name: 'Rescue', category: 'Operations', description: 'Civilian evacuation, hazard extraction, and rapid response' },
    { name: 'Intelligence', category: 'Tactical', description: 'Reconnaissance, infiltration, and strategic analysis' },
    { name: 'Combat', category: 'Tactical', description: 'Close-quarters martial prowess and threat neutralization' },
    { name: 'Leadership', category: 'Command', description: 'Field coordination and multi-unit command' },
    { name: 'Medical Support', category: 'Support', description: 'Field triage, trauma stabilization, and bio-support' },
  ];

  const abilityMap = {};

  for (const def of abilityDefs) {
    const created = await Ability.create(def);
    abilityMap[def.name] = created._id;
  }

  console.log('4 demo users and 10 abilities created successfully.');

  // 4. Heroes
  const heroDefs = [
    {
      code: 'FF-001',
      name: 'Mister Fantastic',
      alias: 'Reed Richards',
      description: 'Leader of the Fantastic Four and foremost authority on dimensional physics, quantum engineering, and cosmic anomalies.',
      expertise: 'Dimensional Physics, Quantum Engineering, Tactical Command',
      status: 'ON_MISSION',
      manualRest: false,
      userId: reedUser._id,
      abilities: [
        { name: 'Science', level: 5 },
        { name: 'Technology', level: 5 },
        { name: 'Intelligence', level: 5 },
        { name: 'Leadership', level: 5 },
      ],
    },
    {
      code: 'FF-002',
      name: 'Invisible Woman',
      alias: 'Susan Storm',
      description: 'Master of psionic force fields and light manipulation. Excels at civilian protection, stealth recon, and containment.',
      expertise: 'Psionic Containment, Stealth Recon, Crisis Leadership',
      status: 'ON_MISSION',
      manualRest: false,
      userId: sueUser._id,
      abilities: [
        { name: 'Defence', level: 5 },
        { name: 'Rescue', level: 5 },
        { name: 'Leadership', level: 4 },
        { name: 'Intelligence', level: 4 },
      ],
    },
    {
      code: 'FF-003',
      name: 'Human Torch',
      alias: 'Johnny Storm',
      description: 'High-altitude thermal striker capable of Nova-level plasma output and rapid aerial intercept.',
      expertise: 'Aerial Intercept, Thermal Suppression, Rapid Extraction',
      status: 'AVAILABLE',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Fire Power', level: 5 },
        { name: 'Rescue', level: 4 },
        { name: 'Combat', level: 4 },
      ],
    },
    {
      code: 'FF-004',
      name: 'The Thing',
      alias: 'Ben Grimm',
      description: 'Unstoppable cosmic-rock powerhouse and veteran astronaut. Currently recovering in Baxter Med-Bay after seismic stabilization.',
      expertise: 'Heavy Containment, Structural Demolitions, Aerospace Piloting',
      status: 'RESTING',
      manualRest: true,
      userId: null,
      abilities: [
        { name: 'Strength', level: 5 },
        { name: 'Defence', level: 4 },
        { name: 'Combat', level: 5 },
        { name: 'Rescue', level: 4 },
      ],
    },
    {
      code: 'FF-005',
      name: 'Silver Surfer',
      alias: 'Norrin Radd',
      description: 'Wielder of the Power Cosmic. Unmatched deep-space reconnaissance, energy absorption, and planetary defense.',
      expertise: 'Cosmic Navigation, Energy Manipulation, High-Speed Rescue',
      status: 'AVAILABLE',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Science', level: 4 },
        { name: 'Defence', level: 5 },
        { name: 'Fire Power', level: 4 },
        { name: 'Rescue', level: 5 },
      ],
    },
    {
      code: 'FF-006',
      name: 'She-Hulk',
      alias: 'Jennifer Walters',
      description: 'Gamma-powered powerhouse and former Fantastic Four reserve. Combines immense strength with sharp tactical judgment.',
      expertise: 'Heavy Assault, Urban Rescue, Legal & Diplomatic Liaison',
      status: 'AVAILABLE',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Strength', level: 5 },
        { name: 'Combat', level: 5 },
        { name: 'Leadership', level: 4 },
        { name: 'Rescue', level: 4 },
      ],
    },
    {
      code: 'FF-007',
      name: 'Spider-Man',
      alias: 'Peter Parker',
      description: 'Future Foundation ally with genius-level biophysics acumen and unmatched urban search-and-rescue agility.',
      expertise: 'Urban Search & Rescue, Biophysics, Rapid Containment',
      status: 'ON_MISSION',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Science', level: 4 },
        { name: 'Rescue', level: 5 },
        { name: 'Combat', level: 4 },
        { name: 'Intelligence', level: 4 },
      ],
    },
    {
      code: 'FF-008',
      name: 'Ironheart',
      alias: 'Riri Williams',
      description: 'MIT prodigy operating next-gen Stark-compatible armor with orbital telemetry and field medical drones.',
      expertise: 'Armored Engineering, Cyber Defense, Field Triage',
      status: 'AVAILABLE',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Technology', level: 5 },
        { name: 'Science', level: 4 },
        { name: 'Fire Power', level: 4 },
        { name: 'Medical Support', level: 3 },
      ],
    },
    {
      code: 'FF-009',
      name: 'Medusa',
      alias: 'Medusalith Amaquelin',
      description: 'Inhuman royal strategist with prehensile hair kinetics and crisis diplomacy experience.',
      expertise: 'Tactical Diplomacy, Perimeter Control, Command Support',
      status: 'RESTING',
      manualRest: true,
      userId: null,
      abilities: [
        { name: 'Leadership', level: 5 },
        { name: 'Combat', level: 4 },
        { name: 'Intelligence', level: 4 },
      ],
    },
    {
      code: 'FF-010',
      name: 'Crystal',
      alias: 'Crystalia Amaquelin',
      description: 'Elemental manipulator capable of controlling fire, water, earth, and air for disaster mitigation and medical evacuation.',
      expertise: 'Elemental Mitigation, Disaster Relief, Medical Evacuation',
      status: 'AVAILABLE',
      manualRest: false,
      userId: null,
      abilities: [
        { name: 'Fire Power', level: 4 },
        { name: 'Rescue', level: 5 },
        { name: 'Medical Support', level: 4 },
        { name: 'Defence', level: 3 },
      ],
    },
  ];

  const heroMap = {};

  for (const h of heroDefs) {
    const created = await Hero.create({
      code: h.code,
      name: h.name,
      alias: h.alias,
      description: h.description,
      avatarUrl: '',
      expertise: h.expertise,
      status: h.status,
      manualRest: h.manualRest,
      userId: h.userId,
    });

    heroMap[h.name] = created._id;

    const heroAbilities = h.abilities.map((ab) => ({
      heroId: created._id,
      abilityId: abilityMap[ab.name],
      level: ab.level,
    }));

    await HeroAbility.insertMany(heroAbilities);
  }

  console.log('10 heroes and their abilities created successfully.');

  // Helper dates relative to now
  const now = new Date();

  const hoursFromNow = (h) =>
    new Date(now.getTime() + h * 3600 * 1000);

  const daysFromNow = (d) =>
    new Date(now.getTime() + d * 24 * 3600 * 1000);

  // 5. Missions
  const missionsData = [
    // ONGOING (4)
    {
      code: 'MSN-001',
      title: 'Negative Zone Portal Stabilization',
      description: 'Containment field fluctuation detected on Sub-Level 42. Stabilize the Negative Zone bridge before Annihilus scouts breach Manhattan.',
      location: 'Baxter Building Sub-Level 42',
      priority: 'CRITICAL',
      status: 'ONGOING',
      deadline: hoursFromNow(8),
      scheduleStart: hoursFromNow(-2),
      scheduleEnd: hoursFromNow(6),
      progressNotes: 'Primary tachyon dampeners online. Force-field perimeter holding at 94%.',
      requiredAbilities: ['Science', 'Technology', 'Defence'],
      assignedHeroes: [
        { name: 'Mister Fantastic', role: 'Lead Scientist' },
        { name: 'Invisible Woman', role: 'Containment Shield' },
      ],
    },
    {
      code: 'MSN-002',
      title: 'Queens Subterranean Rail Rescue',
      description: 'Mole Man subterranean tremor collapsed a commuter tunnel under Queens Boulevard. Extract 42 civilians and reinforce tunnel walls.',
      location: 'Queens Sector 7',
      priority: 'HIGH',
      status: 'ONGOING',
      deadline: hoursFromNow(14),
      scheduleStart: hoursFromNow(-1),
      scheduleEnd: hoursFromNow(5),
      progressNotes: '28 civilians evacuated. Shoring up north support arch.',
      requiredAbilities: ['Rescue', 'Intelligence', 'Science'],
      assignedHeroes: [
        { name: 'Spider-Man', role: 'Extraction Lead' },
      ],
    },
    {
      code: 'MSN-003',
      title: 'Orbital Solar Flare Shielding',
      description: 'Coronal mass ejection heading toward Earth low-orbit satellites. Deploy temporary cosmic-energy deflection.',
      location: 'Low Earth Orbit',
      priority: 'HIGH',
      status: 'ONGOING',
      deadline: daysFromNow(1),
      scheduleStart: hoursFromNow(-3),
      scheduleEnd: hoursFromNow(9),
      progressNotes: 'Telemetry linked to Baxter orbital array.',
      requiredAbilities: ['Defence', 'Science'],
      assignedHeroes: [],
    },
    {
      code: 'MSN-004',
      title: 'Latverian Embassy Cyber Intrusion',
      description: 'Encrypted Doombots probing Baxter firewall nodes. Trace origin vectors and isolate compromised relays.',
      location: 'Midtown Manhattan',
      priority: 'MEDIUM',
      status: 'ONGOING',
      deadline: daysFromNow(2),
      scheduleStart: hoursFromNow(1),
      scheduleEnd: hoursFromNow(10),
      progressNotes: 'Honeypot subnet deployed to capture Doombot telemetry.',
      requiredAbilities: ['Technology', 'Intelligence'],
      assignedHeroes: [],
    },

    // PENDING (4)
    {
      code: 'MSN-005',
      title: 'Hudson River Bio-Containment',
      description: 'Unidentified AIM bio-pod ruptured near Pier 84. Neutralize chemical plume and provide medical triage to dock workers.',
      location: 'Hudson Pier 84',
      priority: 'CRITICAL',
      status: 'PENDING',
      deadline: hoursFromNow(18),
      scheduleStart: hoursFromNow(2),
      scheduleEnd: hoursFromNow(8),
      progressNotes: '',
      requiredAbilities: ['Medical Support', 'Rescue', 'Science'],
      assignedHeroes: [],
    },
    {
      code: 'MSN-006',
      title: 'Savage Land Seismic Survey',
      description: 'Abnormal vibranium-adjacent tremors in the Savage Land basin. Deploy aerial recon and thermal mapping.',
      location: 'Savage Land Basin',
      priority: 'MEDIUM',
      status: 'PENDING',
      deadline: daysFromNow(4),
      scheduleStart: daysFromNow(2),
      scheduleEnd: daysFromNow(3),
      progressNotes: '',
      requiredAbilities: ['Fire Power', 'Rescue', 'Science'],
      assignedHeroes: [],
    },
    {
      code: 'MSN-007',
      title: 'Stark-Baxter Satellite Calibration',
      description: 'Upgrade deep-space early warning sensors for Galactus-class gravitational anomalies.',
      location: 'Baxter Rooftop Launchpad',
      priority: 'LOW',
      status: 'PENDING',
      deadline: daysFromNow(6),
      scheduleStart: daysFromNow(4),
      scheduleEnd: daysFromNow(5),
      progressNotes: '',
      requiredAbilities: ['Technology', 'Science'],
      assignedHeroes: [],
    },
    {
      code: 'MSN-008',
      title: 'Wakandan Diplomatic Escort',
      description: 'Provide perimeter security and rapid-response escort for visiting Wakandan science delegation.',
      location: 'UN Plaza, NYC',
      priority: 'HIGH',
      status: 'PENDING',
      deadline: daysFromNow(3),
      scheduleStart: daysFromNow(1),
      scheduleEnd: daysFromNow(2),
      progressNotes: '',
      requiredAbilities: ['Leadership', 'Defence', 'Combat'],
      assignedHeroes: [],
    },

    // COMPLETED (4)
    {
      code: 'MSN-009',
      title: 'Yancy Street Sinkhole Containment',
      description: 'Prevented apartment block collapse caused by Moloid tunneling beneath Yancy Street.',
      location: 'Lower East Side',
      priority: 'HIGH',
      status: 'COMPLETED',
      deadline: daysFromNow(-2),
      scheduleStart: daysFromNow(-3),
      scheduleEnd: daysFromNow(-2),
      completedAt: daysFromNow(-2),
      completionNotes: 'All 60 residents safely evacuated; bedrock reinforced with unstable-molecule polymers.',
      requiredAbilities: ['Strength', 'Rescue', 'Defence'],
      assignedHeroes: [
        { name: 'The Thing', role: 'Structural Anchor' },
        { name: 'Invisible Woman', role: 'Evacuation Shield' },
      ],
    },
    {
      code: 'MSN-010',
      title: 'Skrull Infiltrator Sweep: Helicarrier',
      description: 'Identified and neutralized three shapeshifting infiltrators aboard S.H.I.E.L.D. orbital platform.',
      location: 'S.H.I.E.L.D. Helicarrier',
      priority: 'CRITICAL',
      status: 'COMPLETED',
      deadline: daysFromNow(-5),
      scheduleStart: daysFromNow(-6),
      scheduleEnd: daysFromNow(-5),
      completedAt: daysFromNow(-5),
      completionNotes: 'Quantum bioscanners deployed. Zero casualties.',
      requiredAbilities: ['Intelligence', 'Combat', 'Technology'],
      assignedHeroes: [
        { name: 'Mister Fantastic', role: 'Scanner Tech' },
        { name: 'Spider-Man', role: 'Recon' },
        { name: 'She-Hulk', role: 'Containment' },
      ],
    },
    {
      code: 'MSN-011',
      title: 'Atlantic Thermal Anomaly Suppression',
      description: 'Extinguished rogue Hydra underwater reactor meltdown before oceanic radiation leak.',
      location: 'North Atlantic Trench',
      priority: 'HIGH',
      status: 'COMPLETED',
      deadline: daysFromNow(-9),
      scheduleStart: daysFromNow(-10),
      scheduleEnd: daysFromNow(-9),
      completedAt: daysFromNow(-9),
      completionNotes: 'Core cooled and towed to containment vault.',
      requiredAbilities: ['Fire Power', 'Science', 'Rescue'],
      assignedHeroes: [
        { name: 'Human Torch', role: 'Thermal Absorption' },
        { name: 'Crystal', role: 'Water Containment' },
      ],
    },
    {
      code: 'MSN-012',
      title: 'Lunar Blue Area Beacon Repair',
      description: 'Restored Watcher-sector distress relay on the Moon.',
      location: 'Blue Area of the Moon',
      priority: 'LOW',
      status: 'COMPLETED',
      deadline: daysFromNow(-14),
      scheduleStart: daysFromNow(-15),
      scheduleEnd: daysFromNow(-14),
      completedAt: daysFromNow(-14),
      completionNotes: 'Relay calibrated and operational.',
      requiredAbilities: ['Technology', 'Science'],
      assignedHeroes: [
        { name: 'Silver Surfer', role: 'Cosmic Transport' },
        { name: 'Ironheart', role: 'Hardware Repair' },
      ],
    },
  ];

  // Create missions and their relationships
  const missionMap = {};

  for (const m of missionsData) {
    const created = await Mission.create({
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
      completionNotes: m.completionNotes ?? '',
      completedAt: m.completedAt ?? null,
      createdById: commander._id,
      requiredAbilities: m.requiredAbilities.map(
        (name) => abilityMap[name]
      ),
    });

    missionMap[m.code] = created._id;

    if (m.assignedHeroes.length > 0) {
      const assignments = m.assignedHeroes.map((ah) => ({
        missionId: created._id,
        heroId: heroMap[ah.name],
        roleInMission: ah.role,
      }));

      await MissionAssignment.insertMany(assignments);
    }
  }

  console.log('12 missions and their assignments created successfully.');

  // 6. Activity Logs
  await ActivityLog.insertMany([
    {
      missionId: missionMap['MSN-001'],
      actorName: commander.name,
      action: 'MISSION_STATUS_CHANGED',
      details: 'MSN-001 escalated to ONGOING. Mister Fantastic & Invisible Woman deployed.',
    },
    {
      missionId: missionMap['MSN-002'],
      actorName: commander.name,
      action: 'HERO_ASSIGNED',
      details: 'Assigned Spider-Man to MSN-002 (Queens Subterranean Rail Rescue).',
    },
    {
      missionId: missionMap['MSN-009'],
      actorName: commander.name,
      action: 'MISSION_COMPLETED',
      details: 'MSN-009 completed. The Thing placed on medical rest.',
    },
    {
      actorName: adminUser.name,
      action: 'SYSTEM_INITIALIZED',
      details: 'Baxter Building Fantastic Force Operations Hub online.',
    },
  ]);

  console.log('4 activity logs created successfully.');
  
  // 7. Notifications
  await Notification.insertMany([
    {
      userId: commander._id,
      title: 'Critical Deadline Approaching: MSN-001',
      message: 'Negative Zone Portal Stabilization is due in 8 hours.',
      type: 'DEADLINE',
      link: `/missions/${missionMap['MSN-001']}`,
    },
    {
      userId: commander._id,
      title: 'Unassigned Ongoing Missions',
      message: 'MSN-003 and MSN-004 are Ongoing without assigned heroes.',
      type: 'WARNING',
      link: '/board',
    },
    {
      userId: reedUser._id,
      title: 'Active Assignment: MSN-001',
      message: 'You are Lead Scientist on Negative Zone Portal Stabilization.',
      type: 'ASSIGNMENT',
      link: `/missions/${missionMap['MSN-001']}`,
    },
    {
      userId: sueUser._id,
      title: 'Active Assignment: MSN-001',
      message: 'You are Containment Shield on Negative Zone Portal Stabilization.',
      type: 'ASSIGNMENT',
      link: `/missions/${missionMap['MSN-001']}`,
    },
  ]);

  console.log('4 notifications created successfully.');
  console.log('Seed completed successfully!');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });


