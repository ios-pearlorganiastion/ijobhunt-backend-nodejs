const mongoose = require('mongoose');
const {
  User,
  PersonalAccessToken,
  Company,
  Job,
  LikeJob,
  Country,
  Rating,
  Otp,
  Contact,
  EmployeeKeyword,
  EmployerKeyword,
} = require('../models');
const { hashPassword, verifyPassword } = require('../utils/password');
const { computePaymentStatus, formatDisplayDate, formatSqlDateTime } = require('../utils/payment');
const { uploadImage } = require('../services/cloudinaryService');
const { escapeRegex } = require('../utils/regex');
const { formatJobsWithLikes, attachRatingsToCompanies } = require('../utils/serializers');
const { sendWelcomeEmail, sendOtpEmail, renderMailTemplate } = require('../services/mailService');
const { sendPushNotification, notifyEmployeesOnJobCreated } = require('../services/fcmService');
const { createCheckoutOrder } = require('../services/paypalService');
const { extractToken, resolveUserFromToken } = require('../middleware/auth');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function requireTokenUser(req, res) {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ status: false, message: 'Token is required' });
    return null;
  }
  const user = await resolveUserFromToken(token);
  if (!user) {
    res.status(401).json({ status: false, message: 'Invalid token' });
    return null;
  }
  return user;
}

/**
 * POST /api/signup
 */
async function signup(req, res) {
  try {
    const { name, email, phone, user_type, password, device_token } = req.body;
    const hashedPassword = await hashPassword(password || '');
    const profilePhotoFile =
      req.file ||
      (req.files &&
        ((req.files.profile_photo && req.files.profile_photo[0]) ||
          (req.files.image && req.files.image[0])));
    const profilePhotoBase64 = req.body.profile_photo || req.body.image;
    const profilePhotoUrl =
      profilePhotoFile || profilePhotoBase64
        ? await uploadImage({
            file: profilePhotoFile,
            base64: profilePhotoBase64,
            imageExt: req.body.image_ext,
            folder: 'ijobhunt/users',
          })
        : null;

    const userData = {
      name,
      email,
      user_type,
      password: hashedPassword,
      device_token: device_token || null,
      image: profilePhotoUrl,
    };
    if (phone) {
      userData.phone = phone;
    }

    const user = await User.create(userData);
    if (user) {
      try {
        await sendWelcomeEmail({ to: email, name });
      } catch (_mailErr) {
        // Ignore email errors just like Laravel's empty catch block
      }

      return res.status(201).json({
        message: 'welcome mail sent',
        status: true,
        profile_photo: profilePhotoUrl,
        image: profilePhotoUrl,
      });
    }
    return res.status(301).json(false);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Email or phone already exists',
        status: false,
      });
    }
    return res.status(500).json({ message: err.message, status: false });
  }
}

/**
 * POST /api/get-user
 */
async function getUser(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(422).json({ message: 'The token field is required.', status: false });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ message: 'Invalid token', status: false });
    }
    return res.status(201).json({
      user,
      status: true,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/login
 */
async function login(req, res) {
  try {
    const { token: socialToken, email, password, name } = req.body;

    if (socialToken) {
      if (!email) {
        return res.status(201).json({
          message: 'please enter email',
          status: false,
        });
      }

      let user = await User.findOne({ email: String(email).toLowerCase().trim() });
      if (user) {
        const { plainTextToken } = await PersonalAccessToken.createToken(user._id, 'my-app-token');
        const company = await Company.findOne({ employer_id: user._id });
        return res.status(201).json({
          user,
          token: plainTextToken,
          success: 'Successfully',
          company: company ? 1 : 0,
        });
      }

      const hashedPassword = await hashPassword(socialToken);
      user = await User.create({
        name: name || String(email).split('@')[0],
        email,
        password: hashedPassword,
      });
      const { plainTextToken } = await PersonalAccessToken.createToken(user._id, 'my-app-token');
      return res.status(201).json({
        user,
        token: plainTextToken,
        success: 'Successfully',
        company: 1,
      });
    }

    if (!email) {
      return res.status(301).json({
        message: 'please enter email',
        status: false,
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(301).json({
        message: 'email not found',
        status: false,
      });
    }

    const passwordMatches = await verifyPassword(password, user.password);
    if (!passwordMatches) {
      return res.status(301).json({
        message: 'password not match',
        status: false,
      });
    }

    const { plainTextToken } = await PersonalAccessToken.createToken(user._id, 'my-app-token');
    const company = await Company.findOne({ employer_id: user._id });

    return res.status(201).json({
      user,
      token: plainTextToken,
      success: company ? 'Successfully' : 'Successfully login',
      company: company ? 1 : 0,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/get-employee
 */
async function getEmployee(req, res) {
  try {
    const employees = await User.find({ country: req.body.country });
    return res.status(201).json({
      status: true,
      employees,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/get-recomended
 */
async function getRecomended(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(201).json({ status: false, message: 'false....' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(201).json({ status: false, message: 'false....' });
    }

    const jobs = await Job.find({ employer_id: user._id });
    if (jobs.length > 0) {
      const users = [];
      for (const job of jobs) {
        const employees = await User.find({
          job_title: { $regex: escapeRegex(job.job_title), $options: 'i' },
        });
        for (const emp of employees) {
          users.push(emp);
        }
        return res.status(201).json({
          status: true,
          user: users,
        });
      }
    }

    return res.status(201).json({
      status: false,
      message: 'false....',
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/update-user
 */
async function updateUser(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(400).json({ status: false, message: 'false....' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }

    const updates = { ...req.body };
    delete updates.token;
    delete updates.image;
    delete updates.image_ext;
    delete updates.keywords;
    delete updates.password;

    if (Object.keys(updates).length > 0) {
      await User.updateOne({ _id: user._id }, { $set: updates });
    }

    let imageUrl = null;
    if (req.file || req.body.image) {
      imageUrl = await uploadImage({
        file: req.file,
        base64: req.body.image,
        imageExt: req.body.image_ext,
        folder: 'ijobhunt/users',
      });
      await User.updateOne({ _id: user._id }, { $set: { image: imageUrl } });
    }

    if (req.body.keywords !== undefined) {
      await EmployeeKeyword.findOneAndUpdate(
        { employee_id: user._id },
        { $set: { keywords: req.body.keywords } },
        { upsert: true, new: true }
      );
    }

    return res.status(201).json({
      status: true,
      message: 'Succussfully updated....',
      ...(imageUrl ? { image: imageUrl } : {}),
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/update-job
 */
async function updateJob(req, res) {
  try {
    const { job_id } = req.body;
    if (!job_id || !isValidObjectId(job_id)) {
      return res.status(201).json({
        status: false,
        message: 'false....',
      });
    }

    const updates = { ...req.body };
    delete updates.job_id;
    await Job.updateOne({ _id: job_id }, { $set: updates });

    return res.status(201).json({
      status: true,
      message: 'Succussfully updated....',
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/delete-job
 */
async function deleteJob(req, res) {
  try {
    const { job_id } = req.body;
    if (!job_id || !isValidObjectId(job_id)) {
      return res.status(201).json({
        status: false,
        message: 'false....',
      });
    }

    await Job.deleteOne({ _id: job_id });
    await LikeJob.deleteMany({ job_id });

    return res.status(201).json({
      status: true,
      message: 'Succussfully updated....',
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/post-job
 */
async function postJob(req, res) {
  try {
    const user = await requireTokenUser(req, res);
    if (!user) return;

    const paymentStatus = computePaymentStatus(user);
    if (paymentStatus === 0) {
      return res.status(301).json({
        message: 'plese pay your monthly bill',
        success: 'false',
        payment_status: paymentStatus,
      });
    }

    const jobPayload = { ...req.body };
    delete jobPayload.token;
    delete jobPayload.keywords;
    jobPayload.employer_id = user._id;

    const job = await Job.create(jobPayload);
    if (!job) {
      return res.status(301).json('false');
    }

    // Trigger JobObserver notification asynchronously (does not block response)
    notifyEmployeesOnJobCreated(job).catch(() => {});

    return res.status(201).json({
      user,
      job,
      success: 'Successfully',
      payment_status: paymentStatus,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/jobs
 */
async function jobs(req, res) {
  try {
    const user = await requireTokenUser(req, res);
    if (!user) return;

    const paymentStatus = user.user_type === 'EMPLOYEE' ? computePaymentStatus(user) : 1;

    const query = {};
    if (req.body.country) {
      query.country = { $regex: escapeRegex(req.body.country), $options: 'i' };
    }
    if (req.body.title) {
      query.job_title = { $regex: escapeRegex(req.body.title), $options: 'i' };
    }

    const jobDocs = await Job.find(query).populate('myCompany').populate('myUser');
    const formattedJobs = await formatJobsWithLikes(jobDocs, user._id);

    return res.status(201).json({
      success: 'Succfully',
      jobs: formattedJobs,
      status: '1',
      payment_status: paymentStatus,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/post-company
 */
async function postCompany(req, res) {
  try {
    const requiredFields = [
      'token',
      'comapny_name',
      'no_of_employee',
      'employer_name',
      'phone_number',
      'email',
      'country',
      'about_company',
      'address',
    ];

    // Allow `company_name` as fallback for `comapny_name` typo
    const body = { ...req.body };
    if (!body.comapny_name && body.company_name) {
      body.comapny_name = body.company_name;
    }

    const errors = {};
    for (const field of requiredFields) {
      if (!body[field]) {
        errors[field] = [`The ${field} field is required.`];
      }
    }
    if (!req.file && !body.image) {
      errors.image = ['The image field is required.'];
    }
    if (Object.keys(errors).length > 0) {
      return res.json({
        message: errors,
        status: false,
      });
    }

    const user = await resolveUserFromToken(body.token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }

    const imageUrl = await uploadImage({
      file: req.file,
      base64: body.image,
      imageExt: body.image_ext,
      folder: 'ijobhunt/companies',
    });
    const existCompany = await Company.findOne({ employer_id: user._id });
    if (existCompany) {
      await Company.updateOne(
        { employer_id: user._id },
        {
          $set: {
            comapny_name: body.comapny_name,
            no_of_employee: body.no_of_employee,
            employer_name: body.employer_name,
            phone_code: body.phone_code || null,
            phone_number: body.phone_number,
            email: body.email,
            country: body.country,
            about_company: body.about_company,
            address: body.address,
            image: imageUrl,
            image_ext: body.image_ext || null,
          },
        }
      );

      if (body.keywords !== undefined) {
        await EmployerKeyword.findOneAndUpdate(
          { company_id: existCompany._id },
          { $set: { keywords: body.keywords } },
          { upsert: true }
        );
      }

      const updatedCompany = await Company.findOne({ employer_id: user._id });
      const [companyWithRating] = await attachRatingsToCompanies(updatedCompany);

      return res.status(201).json({
        user,
        company: companyWithRating,
        image: imageUrl,
        success: 'updated Succfully',
        status: 1,
      });
    }

    const company = await Company.create({
      comapny_name: body.comapny_name,
      no_of_employee: body.no_of_employee,
      employer_id: user._id,
      employer_name: body.employer_name,
      phone_code: body.phone_code || null,
      phone_number: body.phone_number,
      email: body.email,
      country: body.country,
      about_company: body.about_company,
      address: body.address,
      image: imageUrl,
      image_ext: body.image_ext || null,
    });

    await EmployerKeyword.create({
      company_id: company._id,
      keywords: body.keywords || null,
    });

    const [companyWithRating] = await attachRatingsToCompanies(company);

    return res.status(201).json({
      user,
      company: companyWithRating,
      image: imageUrl,
      success: 'Successfully',
      status: 1,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/get-company
 */
async function getCompany(req, res) {
  try {
    const token = extractToken(req);
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.json({
        msg: 'Authentication Failed',
        status: 'false',
      });
    }

    const paymentStatus = computePaymentStatus(user);
    const company = await Company.findOne({ employer_id: user._id }).populate('myJobs');

    if (company) {
      const [companyWithRating] = await attachRatingsToCompanies(company);
      return res.status(201).json({
        company: [companyWithRating],
        user: [user],
        status: '1',
        payment_status: paymentStatus,
      });
    }

    return res.status(301).json({
      company: 'not found',
      user,
      status: '0',
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/handle-payment
 */
async function handlePaymentApi(req, res) {
  try {
    const user = await requireTokenUser(req, res);
    if (!user) return;

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const order = await createCheckoutOrder({
      amount: '1.00',
      description: 'Monthly Fees For Job Hunt',
      invoiceId: user._id.toString(),
      returnUrl: `${baseUrl}/api/payment-success`,
      cancelUrl: `${baseUrl}/api/cancel-payment`,
    });

    return res.send(order.paypal_link);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * GET /api/cancel-payment
 */
function paymentCancel(_req, res) {
  return res.send('Your payment has been declend. The payment cancelation page goes here!');
}

/**
 * GET /api/payment-success
 */
async function paymentSuccess(req, res) {
  try {
    const user = await requireTokenUser(req, res);
    if (!user) return;

    if (req.query.transaction != null || req.body.transaction != null) {
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            payment_status: 1,
            payment_date: new Date(),
          },
        }
      );
      return res.send('Success...');
    }

    return res.send('Error occured!');
  } catch (err) {
    return res.status(500).send(err.message);
  }
}

/**
 * POST /api/post-query
 */
async function postQuery(req, res) {
  try {
    const { name, email, number, message } = req.body;
    await Contact.create({ name, email, number, message });
    return res.status(201).json({ status: '1' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/post-like
 */
async function postLike(req, res) {
  try {
    const token = extractToken(req);
    const { job_id } = req.body;
    if (!token || !job_id) {
      return res.status(422).json({ status: false, message: 'token and job_id are required' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }
    if (!isValidObjectId(job_id)) {
      return res.status(400).json({ status: false, message: 'Invalid job_id' });
    }

    let likeJob = await LikeJob.findOne({ user_id: user._id, job_id });
    if (!likeJob) {
      likeJob = await LikeJob.create({ user_id: user._id, job_id });
    }
    return res.status(201).json(likeJob);
  } catch (err) {
    return res.status(500).json(false);
  }
}

/**
 * POST /api/post-like-delete
 */
async function postLikedelete(req, res) {
  try {
    const token = extractToken(req);
    const { job_id } = req.body;
    if (!token || !job_id) {
      return res.status(422).json({ status: false, message: 'token and job_id are required' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }
    if (!isValidObjectId(job_id)) {
      return res.status(400).json({ status: false, message: 'Invalid job_id' });
    }

    const result = await LikeJob.deleteMany({ user_id: user._id, job_id });
    return res.status(201).json(result.deletedCount);
  } catch (err) {
    return res.status(500).json(false);
  }
}

/**
 * GET /api/get-notification
 */
async function getNotification(_req, res) {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todaysJobs = await Job.find({
      created_at: { $gte: startOfDay, $lte: endOfDay },
    })
      .populate('myCompany')
      .populate('myUser');

    return res.status(201).json(todaysJobs);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/post-rating
 */
async function postRating(req, res) {
  try {
    const token = extractToken(req);
    const { company_id, rating_count } = req.body;
    if (!token || !company_id || rating_count === undefined) {
      return res.status(422).json({ status: false, message: 'token, company_id and rating_count are required' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }
    if (!isValidObjectId(company_id)) {
      return res.status(400).json({ status: false, message: 'Invalid company_id' });
    }

    await Rating.findOneAndUpdate(
      { user_id: user._id, company_id },
      { $set: { rating_count: Number(rating_count) } },
      { upsert: true, new: true }
    );

    return res.status(201).json(true);
  } catch (err) {
    return res.status(501).json(false);
  }
}

/**
 * GET /api/get-companies
 */
async function getCompanies(req, res) {
  try {
    const country = req.query.country || req.body?.country;
    const filter = country ? { country } : {};

    const companies = await Company.find(filter)
      .populate('myJobs')
      .sort({ created_at: -1 });

    if (companies.length > 0) {
      const companiesWithRating = await attachRatingsToCompanies(companies);
      return res.status(201).json(companiesWithRating);
    }
    return res.status(201).json(false);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/get-like-job
 */
async function getLikedCompanies(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(422).json({ status: false, message: 'token is required' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }

    const liked = await LikeJob.find({ user_id: user._id }).populate('job');
    return res.status(201).json(liked);
  } catch (err) {
    return res.status(501).json(false);
  }
}

/**
 * GET /api/country
 */
async function country(_req, res) {
  try {
    const countries = await Country.find({}, { name: 1 });
    return res.status(201).json(countries);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/change-password
 */
async function changePassword(req, res) {
  try {
    const token = extractToken(req);
    const { password } = req.body;
    if (!token || !password) {
      return res.status(200).json({
        message: 'missing fields',
        status: false,
      });
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ message: 'Invalid token', status: false });
    }

    user.password = await hashPassword(password);
    await user.save();
    return res.status(201).json(user);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/forgot-password
 */
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(201).json({
        message: 'missing field email',
        status: false,
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(200).json({
        message: 'no match found',
        status: false,
      });
    }

    const otp = Math.floor(1234 + Math.random() * (7879 - 1234 + 1));
    try {
      await sendOtpEmail({ to: email, otp, subject: 'Your Otp!' });
    } catch (_err) {
      // Allow OTP persistence even if mail transport is unconfigured in dev
    }

    await Otp.create({
      user_id: user._id,
      otp,
    });

    return res.status(200).json({
      message: 'mail sent',
      otp,
      status: true,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/verify-otp
 */
async function verifyotp(req, res) {
  try {
    const { otp } = req.body;
    if (!otp) {
      return res.status(201).json({
        message: 'missing field otp',
        status: false,
      });
    }

    const otpNumber = Number(otp);
    const verified = await Otp.findOne({ otp: Number.isNaN(otpNumber) ? -1 : otpNumber });
    if (!verified) {
      return res.status(401).json({
        message: 'no match found',
        status: false,
      });
    }

    await Otp.deleteMany({ otp: otpNumber });
    const user = await User.findById(verified.user_id);
    if (!user) {
      return res.status(401).json({
        message: 'no match found',
        status: false,
      });
    }

    const { plainTextToken } = await PersonalAccessToken.createToken(user._id, 'my-app-token');
    return res.status(201).json({
      user,
      token: plainTextToken,
      success: 'Succfully',
      company: 1,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/testMail
 */
async function testMail(req, res) {
  try {
    const result = await sendOtpEmail({
      to: req.body.email,
      otp: 123,
      subject: ' Tset Mail!',
    });
    if (result && result.skipped) {
      return res.send(`Email sending skipped: ${result.reason}`);
    }
    return res.send('Email sent successfully');
  } catch (err) {
    return res.send(`Email sending failed: ${err.message}`);
  }
}

/**
 * GET /api/mail
 */
async function previewMail(_req, res) {
  try {
    const html = await renderMailTemplate('welcome_mail', { name: 'name' });
    return res.send(html);
  } catch (err) {
    return res.status(500).send(err.message);
  }
}

/**
 * POST /api/delete-account
 */
async function deleteAccount(req, res) {
  try {
    const user = await requireTokenUser(req, res);
    if (!user) return;

    if (user.user_type === 'EMPLOYER') {
      const companies = await Company.find({ employer_id: user._id });
      const companyIds = companies.map((c) => c._id);
      if (companyIds.length > 0) {
        await Rating.deleteMany({ company_id: { $in: companyIds } });
        await EmployerKeyword.deleteMany({ company_id: { $in: companyIds } });
      }
      await Company.deleteMany({ employer_id: user._id });

      const jobsList = await Job.find({ employer_id: user._id });
      const jobIds = jobsList.map((j) => j._id);
      if (jobIds.length > 0) {
        await LikeJob.deleteMany({ job_id: { $in: jobIds } });
      }
      await Job.deleteMany({ employer_id: user._id });
      await PersonalAccessToken.deleteMany({ tokenable_id: user._id });
      await User.deleteOne({ _id: user._id });

      return res.status(204).json({
        message: 'deleted successfully',
        status: true,
      });
    }

    if (user.user_type === 'EMPLOYEE') {
      await LikeJob.deleteMany({ user_id: user._id });
      await EmployeeKeyword.deleteMany({ employee_id: user._id });
      await PersonalAccessToken.deleteMany({ tokenable_id: user._id });
      await User.deleteOne({ _id: user._id });

      return res.status(204).json({
        message: 'deleted successfully',
        status: true,
      });
    }

    return res.status(400).json({
      message: 'something went wrong',
      status: false,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * Helper to match EmployerKeyword records by search text (natural-language word regex).
 */
async function findJobsByEmployerKeywords(searchText, countryFilter) {
  const words = String(searchText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const keywordPattern = words.map(escapeRegex).join('|');
  const employerKeywords = await EmployerKeyword.find({
    keywords: { $regex: keywordPattern, $options: 'i' },
  });
  if (employerKeywords.length === 0) return [];

  const companyIds = employerKeywords.map((ek) => ek.company_id).filter(Boolean);
  const companies = await Company.find({ _id: { $in: companyIds } });
  const employerIds = companies.map((c) => c.employer_id).filter(Boolean);
  if (employerIds.length === 0) return [];

  const matchedJobs = [];
  for (const employerId of employerIds) {
    const query = { employer_id: employerId };
    if (countryFilter) query.country = countryFilter;
    const entry = await Job.findOne(query).populate('myUser').populate('myCompany');
    if (entry) matchedJobs.push(entry);
  }
  return matchedJobs;
}

/**
 * POST /api/advance-search-employee
 */
async function advanceSearchEmployee(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(201).json({ status: false, message: 'false....' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }

    const { country: countryFilter, job_title: jobTitle } = req.body;
    const result = [];

    if (countryFilter) {
      if (jobTitle) {
        const directJobs = await Job.find({
          job_title: { $regex: escapeRegex(jobTitle), $options: 'i' },
          country: countryFilter,
        })
          .populate('myUser')
          .populate('myCompany');
        result.push(...directJobs);

        const keywordMatchedJobs = await findJobsByEmployerKeywords(jobTitle, countryFilter);
        result.push(...keywordMatchedJobs);
      }

      const empKeywords = await EmployeeKeyword.findOne({ employee_id: user._id });
      if (empKeywords && empKeywords.keywords) {
        const cleaned = empKeywords.keywords.replace(/[\[\]]/g, '');
        const keywords = cleaned.split(',').map((k) => k.trim()).filter(Boolean);
        for (const kw of keywords) {
          const kwJobs = await Job.find({
            job_title: { $regex: escapeRegex(kw), $options: 'i' },
            country: countryFilter,
          })
            .populate('myUser')
            .populate('myCompany');
          result.push(...kwJobs);
        }
      }

      const countryJobs = await Job.find({ country: countryFilter })
        .populate('myUser')
        .populate('myCompany');
      result.push(...countryJobs);
    } else {
      if (jobTitle) {
        const directJobs = await Job.find({
          job_title: { $regex: escapeRegex(jobTitle), $options: 'i' },
        })
          .populate('myUser')
          .populate('myCompany');
        result.push(...directJobs);

        const keywordMatchedJobs = await findJobsByEmployerKeywords(jobTitle, null);
        result.push(...keywordMatchedJobs);
      }

      const empKeywords = await EmployeeKeyword.findOne({ employee_id: user._id });
      if (empKeywords && empKeywords.keywords) {
        const cleaned = empKeywords.keywords.replace(/[\[\]]/g, '');
        const keywords = cleaned.split(',').map((k) => k.trim()).filter(Boolean);
        for (const kw of keywords) {
          const kwJobs = await Job.find({
            job_title: { $regex: escapeRegex(kw), $options: 'i' },
          })
            .populate('myUser')
            .populate('myCompany');
          result.push(...kwJobs);
        }
      }
    }

    const seen = new Set();
    const uniqueResults = [];
    for (const item of result) {
      const id = item._id.toString();
      if (!seen.has(id)) {
        seen.add(id);
        uniqueResults.push(item);
      }
    }

    const jobsWithLikes = await formatJobsWithLikes(uniqueResults, user._id);
    return res.status(201).json({
      status: true,
      result: jobsWithLikes,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * Helper to match EmployeeKeyword records by search text.
 */
async function findUsersByEmployeeKeywords(searchText, countryFilter) {
  const words = String(searchText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const keywordPattern = words.map(escapeRegex).join('|');
  const employeeKeywords = await EmployeeKeyword.find({
    keywords: { $regex: keywordPattern, $options: 'i' },
  });
  if (employeeKeywords.length === 0) return [];

  const matchedUsers = [];
  for (const ek of employeeKeywords) {
    const query = { _id: ek.employee_id };
    if (countryFilter) query.country = countryFilter;
    const entry = await User.findOne(query);
    if (entry) matchedUsers.push(entry);
  }
  return matchedUsers;
}

/**
 * POST /api/advance-search-employer
 */
async function advanceSearchEmployer(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(201).json({ status: false, message: 'false....' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ status: false, message: 'Invalid token' });
    }

    const { country: countryFilter, job_title: jobTitle } = req.body;
    const users = [];

    if (countryFilter) {
      if (jobTitle) {
        const directEmployees = await User.find({
          job_title: { $regex: escapeRegex(jobTitle), $options: 'i' },
          country: countryFilter,
        });
        users.push(...directEmployees);

        const keywordEmployees = await findUsersByEmployeeKeywords(jobTitle, countryFilter);
        users.push(...keywordEmployees);

        const employerJobs = await Job.find({ employer_id: user._id });
        for (const job of employerJobs) {
          const employees = await User.find({
            job_title: { $regex: escapeRegex(job.job_title), $options: 'i' },
            country: countryFilter,
          });
          users.push(...employees);
        }
      } else {
        const countryUsers = await User.find({ country: countryFilter });
        users.push(...countryUsers);
      }
    } else {
      if (jobTitle) {
        const directEmployees = await User.find({
          job_title: { $regex: escapeRegex(jobTitle), $options: 'i' },
        });
        users.push(...directEmployees);

        const keywordEmployees = await findUsersByEmployeeKeywords(jobTitle, null);
        users.push(...keywordEmployees);
      }

      const employerJobs = await Job.find({ employer_id: user._id });
      for (const job of employerJobs) {
        const employees = await User.find({
          job_title: { $regex: escapeRegex(job.job_title), $options: 'i' },
        });
        users.push(...employees);
      }
    }

    const seen = new Set();
    const uniqueResults = [];
    for (const u of users) {
      const id = u._id.toString();
      if (!seen.has(id)) {
        seen.add(id);
        uniqueResults.push(u);
      }
    }

    return res.status(201).json({
      status: true,
      user: uniqueResults,
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * GET /api/phoneCode
 */
async function phoneCode(_req, res) {
  try {
    const countries = await Country.find({}, { name: 1, phonecode: 1 });
    return res.status(201).json(countries);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

/**
 * POST /api/receive-payment
 */
async function receivePayment(req, res) {
  try {
    const token = extractToken(req);
    const { purchase_id } = req.body;
    if (token && purchase_id) {
      const user = await resolveUserFromToken(token);
      if (!user) {
        return res.status(401).json({ status: false, message: 'Invalid token' });
      }
      const datetime = new Date();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            payment_status: 1,
            purchase_id,
            payment_date: datetime,
          },
        }
      );

      return res.status(200).json({
        purchase_id,
        payment_date: datetime,
        status: true,
        message: 'success....',
      });
    }

    return res.status(201).json({
      status: false,
      message: 'false....',
    });
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: err.message,
    });
  }
}

/**
 * POST /api/payment-status
 */
async function paymentStatus(req, res) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(400).json({
        status: false,
        message: 'Token is required',
      });
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({
        status: false,
        message: 'Invalid token',
      });
    }

    const userDetails = await User.findById(user._id).select('payment_status payment_date created_at');
    if (!userDetails) {
      return res.status(404).json({
        status: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      payment_status: userDetails.payment_status,
      created_at: formatDisplayDate(userDetails.created_at),
      created_date: formatSqlDateTime(userDetails.created_at),
      payment_date: userDetails.payment_date ? formatDisplayDate(userDetails.payment_date) : null,
      payment_day: userDetails.payment_date ? formatSqlDateTime(userDetails.payment_date) : null,
      status: true,
      message: 'success....',
    });
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: err.message,
    });
  }
}

module.exports = {
  signup,
  getUser,
  login,
  getEmployee,
  getRecomended,
  updateUser,
  updateJob,
  deleteJob,
  postJob,
  jobs,
  postCompany,
  getCompany,
  handlePaymentApi,
  paymentCancel,
  paymentSuccess,
  postQuery,
  postLike,
  postLikedelete,
  getNotification,
  postRating,
  getCompanies,
  getLikedCompanies,
  country,
  changePassword,
  forgotPassword,
  verifyotp,
  testMail,
  previewMail,
  deleteAccount,
  advanceSearchEmployee,
  advanceSearchEmployer,
  phoneCode,
  receivePayment,
  paymentStatus,
};
