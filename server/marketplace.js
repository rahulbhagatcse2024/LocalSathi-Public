import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { areas as areaCatalog, trades as tradeCatalog } from '../shared/catalog.js';
import { allowRole } from './auth.js';
import { ApiError, area, experience, jobType, short, skills, trade } from './validation.js';

const id = z.string().min(1).max(80);
const pageSize = 12;
const search = z.object({
  query: z.string().trim().max(100).optional(), area: area.optional(), trade: trade.optional(),
  experience: experience.optional(), page: z.coerce.number().int().min(1).max(10000).default(1),
});
const money = z.coerce.number().int().min(1).max(1_000_000);
const jobFields = {
  title: short, trade, area, type: jobType, experience, payMin: money, payMax: money,
  skills, urgent: z.boolean(), description: z.string().trim().min(10).max(1800),
};
const jobInput = z.object(jobFields).refine((job) => job.payMax >= job.payMin, { path: ['payMax'] });
const jobPatchInput = z.object({ ...jobFields, open: z.boolean() }).partial().refine((value) => Object.keys(value).length > 0);
const reviewInput = z.object({ stars: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(500) });
const employerTransitions = {
  submitted: ['shortlisted', 'hired', 'declined'],
  shortlisted: ['hired', 'declined'],
  hired: ['completed', 'declined'],
};
const workerTransitions = {
  invited: ['submitted', 'declined'],
  submitted: ['withdrawn'],
};
const workerFields = { name: 1, trade: 1, area: 1, experience: 1, skills: 1, demo: 1, available: 1 };

function queryText(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function addSearch(filter, input, textFields, comparison, { includeTrade = true } = {}) {
  if (input.area) filter.area = input.area;
  if (includeTrade && input.trade) filter.trade = input.trade;
  if (input.experience !== undefined) filter.experience = { [comparison]: input.experience };
  if (input.query) {
    const value = queryText(input.query);
    filter.$or = textFields.map((field) => ({ [field]: value }));
    const matchingTrades = Object.entries(tradeCatalog).filter(([, labels]) => labels.some((label) => value.test(label))).map(([key]) => key);
    if (matchingTrades.length) filter.$or.push({ trade: { $in: matchingTrades } });
    const matchingAreas = Object.entries(areaCatalog).filter(([, labels]) => labels.some((label) => value.test(label))).map(([key]) => key);
    if (matchingAreas.length) filter.$or.push({ area: { $in: matchingAreas } });
  }
  return filter;
}

export function createMarketplace(db, requireUser, demo) {
  const router = Router();
  const users = db.collection('users');
  const jobs = db.collection('jobs');
  const applications = db.collection('applications');
  const sampleFilter = demo ? {} : { demo: { $ne: true } };
  const company = allowRole('company');
  const worker = allowRole('worker');

  router.get('/jobs', async (request, response) => {
    const input = search.extend({ type: jobType.optional() }).parse(request.query);
    const filter = addSearch({ open: true, ...sampleFilter }, input, ['title', 'company', 'skills', 'trade', 'description'], '$lte');
    if (input.type) filter.type = input.type;
    const [items, total] = await Promise.all([
      jobs.find(filter).sort({ postedAt: -1, _id: 1 }).skip((input.page - 1) * pageSize).limit(pageSize).toArray(), jobs.countDocuments(filter),
    ]);
    response.json({ items, total, pageSize });
  });

  router.get('/jobs/:id', async (request, response) => {
    const job = await jobs.findOne({ _id: id.parse(request.params.id), ...sampleFilter });
    if (!job) throw new ApiError(404, 'jobMissing');
    response.json({ job });
  });

  router.get('/workers', async (request, response) => {
    const input = search.parse(request.query);
    const pool = { role: 'worker', available: true, ...sampleFilter };
    const filterWithoutTrade = addSearch({ ...pool }, input, ['name', 'skills', 'trade'], '$gte', { includeTrade: false });
    const filter = input.trade ? { ...filterWithoutTrade, trade: input.trade } : filterWithoutTrade;
    const [items, total, trades] = await Promise.all([
      users.find(filter, { projection: workerFields }).sort({ joinedAt: -1, _id: 1 }).skip((input.page - 1) * pageSize).limit(pageSize).toArray(),
      users.countDocuments(filter),
      users.aggregate([{ $match: filterWithoutTrade }, { $group: { _id: '$trade', total: { $sum: 1 } } }, { $sort: { total: -1, _id: 1 } }]).toArray(),
    ]);
    const scores = await applications.aggregate([
      { $match: { workerId: { $in: items.map((item) => item._id) }, review: { $exists: true } } },
      { $sort: { 'review.createdAt': -1 } },
      {
        $group: {
          _id: '$workerId',
          average: { $avg: '$review.stars' },
          count: { $sum: 1 },
          comments: { $push: { stars: '$review.stars', comment: '$review.comment', createdAt: '$review.createdAt' } },
        },
      },
    ]).toArray();
    const scoresByWorker = new Map(scores.map(({ _id, average, count, comments }) => [
      _id,
      {
        rating: { average, count },
        recentComments: (comments || []).filter((entry) => entry.comment).slice(0, 2),
      },
    ]));
    response.json({
      items: items.map((item) => {
        const score = scoresByWorker.get(item._id);
        return { ...item, rating: score?.rating ?? null, recentComments: score?.recentComments ?? [] };
      }),
      total,
      pageSize,
      trades,
    });
  });

  router.get('/updates', async (request, response) => {
    const latest = await jobs.find({ open: true, ...sampleFilter }).sort({ postedAt: -1 }).limit(8).toArray();
    response.json({ items: latest });
  });

  router.post('/jobs', requireUser, company, async (request, response) => {
    const job = {
      ...jobInput.parse(request.body), _id: randomUUID(), company: request.user.name, employerId: request.user._id,
      postedAt: new Date(), open: true,
    };
    await jobs.insertOne(job);
    response.status(201).json({ job });
  });

  router.patch('/jobs/:id', requireUser, company, async (request, response) => {
    const patch = jobPatchInput.parse(request.body);
    const jobId = id.parse(request.params.id);
    const existing = await jobs.findOne({ _id: jobId, employerId: request.user._id });
    if (!existing) throw new ApiError(404, 'jobMissing');
    const nextPayMin = patch.payMin ?? existing.payMin;
    const nextPayMax = patch.payMax ?? existing.payMax;
    if (nextPayMax < nextPayMin) {
      throw new z.ZodError([{ code: 'custom', path: ['payMax'], message: 'payMax must be at least payMin' }]);
    }
    const job = await jobs.findOneAndUpdate({ _id: jobId, employerId: request.user._id }, { $set: patch }, { returnDocument: 'after' });
    response.json({ job });
  });

  async function addApplication(job, user, state) {
    if (job.demo) throw new ApiError(409, 'sampleJob');
    if (!job.open) throw new ApiError(409, 'jobClosed');
    if (user.trade !== job.trade || user.experience < job.experience) throw new ApiError(409, 'notEligible');
    const timestamp = new Date();
    const application = {
      _id: randomUUID(), jobId: job._id, employerId: job.employerId, workerId: user._id, state,
      createdAt: timestamp, updatedAt: timestamp,
    };
    try {
      await applications.insertOne(application);
      return application;
    } catch (error) {
      if (error.code !== 11000) throw error;
      const reopened = await applications.findOneAndUpdate(
        { jobId: job._id, workerId: user._id, state: { $in: ['declined', 'withdrawn'] } },
        { $set: { state, updatedAt: timestamp } },
        { returnDocument: 'after' },
      );
      if (!reopened) throw new ApiError(409, 'alreadyApplied');
      return reopened;
    }
  }

  router.post('/jobs/:id/apply', requireUser, worker, async (request, response) => {
    const job = await jobs.findOne({ _id: id.parse(request.params.id), ...sampleFilter });
    if (!job) throw new ApiError(404, 'jobMissing');
    response.status(201).json({ application: await addApplication(job, request.user, 'submitted') });
  });

  router.post('/jobs/:id/invite', requireUser, company, async (request, response) => {
    const { workerId } = z.object({ workerId: id }).parse(request.body);
    const [job, target] = await Promise.all([
      jobs.findOne({ _id: id.parse(request.params.id), employerId: request.user._id }),
      users.findOne({ _id: workerId, role: 'worker', available: true, demo: { $ne: true } }),
    ]);
    if (!job) throw new ApiError(404, 'jobMissing');
    if (!target) throw new ApiError(404, 'workerMissing');
    response.status(201).json({ application: await addApplication(job, target, 'invited') });
  });

  router.get('/dashboard', requireUser, async (request, response) => {
    const { _id, role } = request.user;
    const owner = role === 'company' ? 'employerId' : 'workerId';
    const [items, ownJobs] = await Promise.all([
      applications.find({ [owner]: _id }).sort({ updatedAt: -1 }).limit(100).toArray(),
      role === 'company' ? jobs.find({ employerId: _id }).sort({ postedAt: -1 }).limit(100).toArray() : [],
    ]);
    const [linkedJobs, people] = await Promise.all([
      role === 'company' ? ownJobs : jobs.find({ _id: { $in: items.map((item) => item.jobId) } }).toArray(),
      users.find({ _id: { $in: items.map((item) => role === 'company' ? item.workerId : item.employerId) } }, { projection: { name: 1, email: 1, phone: 1 } }).toArray(),
    ]);
    const byJob = new Map(linkedJobs.map((job) => [job._id, job]));
    const byPerson = new Map(people.map((person) => [person._id, person]));
    const records = items.map((item) => {
      const person = byPerson.get(role === 'company' ? item.workerId : item.employerId);
      const shareContact = ['hired', 'completed'].includes(item.state);
      return {
        ...item,
        job: byJob.get(item.jobId),
        person: person?.name,
        contact: shareContact ? person?.email : undefined,
        contactPhone: shareContact && person?.phone ? person.phone : undefined,
      };
    });
    response.json({ items: records, jobs: ownJobs });
  });

  router.patch('/applications/:id', requireUser, async (request, response) => {
    const { state } = z.object({ state: z.enum(['submitted', 'shortlisted', 'hired', 'completed', 'declined', 'withdrawn']) }).parse(request.body);
    const asCompany = request.user.role === 'company';
    const owner = asCompany ? 'employerId' : 'workerId';
    const filter = { _id: id.parse(request.params.id), [owner]: request.user._id };
    const application = await applications.findOne(filter);
    if (!application) throw new ApiError(404, 'applicationMissing');
    const allowed = asCompany ? employerTransitions : workerTransitions;
    if (!allowed[application.state]?.includes(state)) throw new ApiError(409, 'invalidStatus');
    if (state === 'submitted') {
      const job = await jobs.findOne({ _id: application.jobId });
      if (!job?.open) throw new ApiError(409, 'jobClosed');
      if (job.trade !== request.user.trade || request.user.experience < job.experience) throw new ApiError(409, 'notEligible');
    }
    const updated = await applications.findOneAndUpdate({ ...filter, state: application.state }, { $set: { state, updatedAt: new Date() } }, { returnDocument: 'after' });
    if (!updated) throw new ApiError(409, 'invalidStatus');
    response.json({ application: updated });
  });

  router.post('/applications/:id/review', requireUser, company, async (request, response) => {
    const review = { ...reviewInput.parse(request.body), createdAt: new Date() };
    const application = await applications.findOneAndUpdate(
      { _id: id.parse(request.params.id), employerId: request.user._id, state: 'completed', review: { $exists: false } },
      { $set: { review, updatedAt: new Date() } }, { returnDocument: 'after' },
    );
    if (!application) throw new ApiError(409, 'reviewUnavailable');
    response.status(201).json({ application });
  });

  return router;
}
