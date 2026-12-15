const { Job, LikeJob } = require('../models');
const { extractToken, resolveUserFromToken } = require('../middleware/auth');

/**
 * POST /api/get-likes-count
 */
async function getLikesByJob(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(501).json(false);
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json(false);
    }

    const jobs = await Job.find({ employer_id: user._id });
    const likes = [];

    for (const job of jobs) {
      const jobData = job.toJSON();
      const likeCount = await LikeJob.countDocuments({ job_id: job._id });
      jobData.likes = likeCount;
      likes.push(jobData);
    }

    return res.status(201).json(likes);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

module.exports = { getLikesByJob };
