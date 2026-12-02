export type UserRole = 'COMMANDER' | 'HERO' | 'ADMIN';
export type HeroStatus = 'AVAILABLE' | 'ON_MISSION' | 'RESTING';
export type MissionStatus = 'PENDING' | 'ONGOING' | 'COMPLETED';
export type MissionPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active?: boolean;
  heroId?: string | null;
  hero?: {
    id: string;
    code: string;
    name: string;
    status: HeroStatus;
    avatarUrl?: string;
  } | null;
}

export interface Ability {
  id: string;
  name: string;
  category: string;
  description?: string;
  level?: number;
  _count?: {
    heroes: number;
    missions: number;
  };
}

export interface HeroMissionSummary {
  id: string;
  code: string;
  title: string;
  priority: MissionPriority;
  status: MissionStatus;
  deadline: string;
  scheduleStart?: string | null;
  scheduleEnd?: string | null;
  completedAt?: string | null;
  roleInMission: string;
}

export interface Hero {
  id: string;
  code: string;
  name: string;
  alias: string;
  description: string;
  avatarUrl: string;
  expertise: string;
  status: HeroStatus;
  manualRest: boolean;
  userId?: string | null;
  abilities: Ability[];
  workload: {
    activeCount: number;
    ongoingCount: number;
    pendingCount: number;
    completedCount: number;
  };
  currentMissions: HeroMissionSummary[];
  missionHistory: HeroMissionSummary[];
}

export interface AssignedHero {
  assignmentId: string;
  heroId: string;
  code: string;
  name: string;
  alias: string;
  avatarUrl: string;
  status: HeroStatus;
  roleInMission: string;
  assignedAt: string;
  abilities: string[];
}

export interface ActivityLog {
  id: string;
  missionId?: string | null;
  actorName: string;
  action: string;
  details: string;
  createdAt: string;
  mission?: {
    id: string;
    code: string;
    title: string;
  } | null;
}

export interface Mission {
  id: string;
  code: string;
  title: string;
  description: string;
  location: string;
  priority: MissionPriority;
  status: MissionStatus;
  deadline: string;
  scheduleStart?: string | null;
  scheduleEnd?: string | null;
  progressNotes: string;
  completionNotes: string;
  completedAt?: string | null;
  createdById: string;
  createdBy?: {
    id: string;
    name: string;
    role: UserRole;
  } | null;
  createdAt: string;
  updatedAt: string;
  requiredAbilities: Ability[];
  assignedHeroes: AssignedHero[];
  activityLogs?: ActivityLog[];
}

export interface HeroRecommendation {
  heroId: string;
  code: string;
  name: string;
  alias: string;
  avatarUrl: string;
  status: HeroStatus;
  eligible: boolean;
  score: number;
  activeMissionCount: number;
  matchingAbilities: string[];
  missingAbilities: string[];
  hardConflicts: string[];
  softWarnings: string[];
  explanation: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'ASSIGNMENT' | 'STATUS' | 'DEADLINE';
  read: boolean;
  link: string;
  createdAt: string;
}

export interface DashboardStats {
  missionStats: {
    total: number;
    pending: number;
    ongoing: number;
    completed: number;
    critical: number;
    highPriority: number;
    overdue: number;
  };
  heroStats: {
    total: number;
    available: number;
    onMission: number;
    resting: number;
  };
  heroWorkload: Array<{
    id: string;
    code: string;
    name: string;
    alias: string;
    status: HeroStatus;
    activeMissions: number;
    ongoingMissions: number;
    completedMissions: number;
    fatigued: boolean;
  }>;
  priorityDistribution: Array<{ priority: MissionPriority; count: number }>;
  upcomingDeadlines: Array<{
    id: string;
    code: string;
    title: string;
    priority: MissionPriority;
    status: MissionStatus;
    deadline: string;
    assignedCount: number;
    overdue: boolean;
  }>;
  recentActivity: ActivityLog[];
  fatigueThreshold: number;
}
