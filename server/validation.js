import { z } from 'zod';
import { areas, jobTypes, trades } from '../shared/catalog.js';

export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

export const short = z.string().trim().min(2).max(100);
export const email = z.string().trim().toLowerCase().email().max(254);
export const phone = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/).optional(),
);
export const area = z.enum(Object.keys(areas));
export const trade = z.enum(Object.keys(trades));
export const jobType = z.enum(Object.keys(jobTypes));
export const experience = z.coerce.number().int().min(0).max(60);
export const skills = z.array(z.string().trim().min(1).max(35)).max(8).transform((values) => [...new Set(values)]);
export const workerProfile = z.object({ name: short, trade, area, experience, skills, available: z.boolean(), phone });
export const companyProfile = z.object({ name: short, area, phone });
