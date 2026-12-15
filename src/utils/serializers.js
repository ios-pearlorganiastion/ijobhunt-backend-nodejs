const LikeJob = require('../models/LikeJob');
const Rating = require('../models/Rating');

/**
 * Populates `myCompany` and `myUser` on jobs and attaches `myLike: boolean`
 * for the given user ID (mirrors Laravel `Job::getLike($jobs, $userId)`).
 */
async function formatJobsWithLikes(jobs, userId) {
  if (!Array.isArray(jobs) || jobs.length === 0) {
    return [];
  }

  const jobIds = jobs.map((j) => j._id);
  const userLikes = userId
    ? await LikeJob.find({ user_id: userId, job_id: { $in: jobIds } }).select('job_id')
    : [];

  const likedJobSet = new Set(userLikes.map((l) => l.job_id.toString()));

  return jobs.map((job) => {
    const obj = typeof job.toJSON === 'function' ? job.toJSON() : { ...job };
    obj.myLike = likedJobSet.has(String(obj._id || obj.id));
    return obj;
  });
}

/**
 * Computes average rating per company from `ratings` collection
 * (mirrors Laravel `Company::getRatingAttribute()`).
 */
async function attachRatingsToCompanies(companies) {
  const list = Array.isArray(companies) ? companies : [companies];
  if (list.length === 0) return [];

  const companyIds = list.filter(Boolean).map((c) => c._id);
  const ratings = await Rating.aggregate([
    { $match: { company_id: { $in: companyIds } } },
    {
      $group: {
        _id: '$company_id',
        total: { $sum: '$rating_count' },
        count: { $sum: 1 },
      },
    },
  ]);

  const ratingMap = new Map(
    ratings.map((r) => [r._id.toString(), r.count > 0 ? r.total / r.count : 0])
  );

  return list.filter(Boolean).map((company) => {
    const obj = typeof company.toJSON === 'function' ? company.toJSON() : { ...company };
    const idStr = String(obj._id || obj.id);
    obj.rating = ratingMap.has(idStr) ? ratingMap.get(idStr) : 0;
    return obj;
  });
}

module.exports = {
  formatJobsWithLikes,
  attachRatingsToCompanies,
};
