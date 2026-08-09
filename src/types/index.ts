// types.ts
export interface User {
    id: string;
    createdAt: Date;        // Change from string to Date
    updatedAt: Date;        // Change from string to Date
    email: string;
    emailVerified: boolean;
    name: string;
    image?: string | null;
    banned?: boolean | null;
    role?: string | null;
    banReason?: string | null;
    banExpires?: Date | null;
    phoneNumber?: string | null;
    phoneNumberVerified?: boolean | null;
} 

export interface UserProfile {
  userId: string;
  goal: "cut" | "bulk" | "recomp" | "strength" | "endurance";
  experience: "beginner" | "intermediate" | "advanced";
  daysPerWeek: number;
  sessionLength: number;
  equipment: "full_gym" | "home" | "dumbbells";
  injuries?: string;
  preferredSplit: "full_body" | "upper_lower" | "ppl" | "custom";
  updatedAt: string;
}


export interface PlanOverview {
  goal: string;
  frequency: string;
  split: string;
  notes: string;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  rpe: number;
  notes?: string;
  alternatives?: string[];
}

export interface DaySchedule {
  day: string;
  focus: string;
  exercises: Exercise[];
}

export interface TrainingPlan {
  id: string;
  userId: string;
  overview: PlanOverview;
  weeklySchedule: DaySchedule[];
  progression: string;
  version: number;
  createdAt: string;
}