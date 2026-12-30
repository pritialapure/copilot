import bcryptjs from 'bcryptjs';
import { getAll, getOne, create, upsert } from './repository.js';
import { memoryStore } from './memoryStore.js';
import { seedInternships } from '../data/seedInternships.js';
import { dbState } from '../config/db.js';
import { env } from '../config/env.js';

const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@careerpilot.ai',
  password: 'Password@123',
};

export async function seedInitialData() {
  try {
    // Only seed sample catalog internships when explicitly enabled via SEED_SAMPLE_DATA=true.
    // By default CareerPilot displays placement drives ingested from college emails only.
    if (env.SEED_SAMPLE_DATA) {
      for (const internship of seedInternships) {
        await upsert(
          'internships',
          { title: internship.title, company: internship.company, applyLink: internship.applyLink },
          internship,
          internship
        );
      }
      console.log('✅ Sample catalog internships seeded (SEED_SAMPLE_DATA=true)');
    }

    // Seed demo user only in memory mode
    if (dbState.mode === 'memory') {
      seedDemoUser();
    }
  } catch (err) {
    console.error('❌ Seed data error:', err.message);
  }
}

export function seedDemoUser() {
  const hashedPassword = bcryptjs.hashSync(DEMO_USER.password, 10);
  const user = memoryStore.getOne('users', { email: DEMO_USER.email });
  
  if (!user) {
    const newUser = memoryStore.create('users', {
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      password: hashedPassword,
    });

    memoryStore.create('profiles', {
      userId: newUser._id,
      fullName: DEMO_USER.name,
      prn: '',
      collegeEmail: '',
      phone: '',
      degree: '',
      branch: '',
      graduationYear: null,
      cgpa: null,
      activeBacklogs: null,
      totalBacklogs: null,
      placementStatus: 'UNPLACED',
      skills: [],
      technicalAchievements: [],
      personalAchievements: [],
      projects: [],
      internships: [],
      experience: [],
      education: [],
      links: {
        github: '',
        leetcode: '',
        hackerrank: '',
        linkedin: '',
        portfolio: '',
      },
      resumes: [],
      preferences: {
        roles: [],
        location: '',
        workMode: '',
        stipendRange: '',
      },
      resumeText: '',
      embedding: [],
    });

    console.log('✅ Demo user seeded: demo@careerpilot.ai / Password@123');
  }
}

export default {
  seedInitialData,
  seedDemoUser,
};
