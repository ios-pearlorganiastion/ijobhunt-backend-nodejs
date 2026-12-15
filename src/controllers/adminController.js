const { Admin, User, Job, Company, Category, Country, Contact } = require('../models');
const { hashPassword, verifyPassword } = require('../utils/password');
const { slugify } = require('../utils/regex');
const { uploadImage } = require('../services/cloudinaryService');

async function adminLogin(req, res) {
  if (req.method === 'GET') {
    return res.render('admin/login', { error: null });
  }

  const { email, password, remember } = req.body;
  if (!email || !password) {
    return res.render('admin/login', { error: 'Email and password are required' });
  }

  const admin = await Admin.findOne({ email: String(email).toLowerCase().trim() });
  if (!admin || !(await verifyPassword(password, admin.password))) {
    return res.render('admin/login', { error: 'Email or Password is Incorrect' });
  }

  req.session.adminId = admin._id.toString();
  req.session.adminName = admin.name;
  if (remember === '1') {
    req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;
  }
  return res.redirect('/admin');
}

function logout(req, res) {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
}

async function index(req, res) {
  const [employees, employers, jobs, companies] = await Promise.all([
    User.countDocuments({ user_type: 'EMPLOYEE' }),
    User.countDocuments({ user_type: 'EMPLOYER' }),
    Job.countDocuments(),
    Company.countDocuments(),
  ]);

  return res.render('admin/index', {
    adminName: req.session.adminName || 'Admin',
    employees,
    employers,
    jobs,
    companies,
  });
}

async function employeeDetails(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 10;
  const employees = await User.find({ user_type: 'EMPLOYEE' })
    .sort({ created_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const total = await User.countDocuments({ user_type: 'EMPLOYEE' });
  return res.render('admin/list', {
    title: 'Employees',
    items: employees,
    page,
    totalPages: Math.ceil(total / limit) || 1,
    deleteBase: '/admin/delete-employee',
  });
}

async function categoriesDetails(req, res) {
  if (req.method === 'GET') {
    const categories = await Category.find().sort({ created_at: -1 });
    return res.render('admin/list', {
      title: 'Categories',
      items: categories,
      page: 1,
      totalPages: 1,
      deleteBase: null,
    });
  }

  const { name } = req.body;
  const slug = slugify(name);
  await Category.create({
    name,
    slug,
    seo: { title: name, slug },
  });
  return res.redirect('/admin/categories');
}

function createEmployer(_req, res) {
  return res.render('admin/createEmployer');
}

async function updateEmployer(req, res) {
  const { id } = req.params;
  await User.updateOne(
    { _id: id },
    {
      $set: {
        name: req.body.name,
        email: req.body.email,
        phone: req.body.number || req.body.phone,
      },
    }
  );
  return res.redirect('/admin/employer');
}

async function employerDetails(req, res) {
  if (req.method === 'GET') {
    if (req.params.id) {
      const employer = await User.findById(req.params.id);
      return res.render('admin/editEmployer', { employer });
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 10;
    const employers = await User.find({ user_type: 'EMPLOYER' })
      .sort({ created_at: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await User.countDocuments({ user_type: 'EMPLOYER' });
    return res.render('admin/list', {
      title: 'Employers',
      items: employers,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      deleteBase: '/admin/delete-employer',
    });
  }

  const { name, email, number, password } = req.body;
  await User.create({
    name,
    email,
    phone: number,
    user_type: 'EMPLOYER',
    password: await hashPassword(password || '123456'),
  });
  return res.redirect('/admin/employer');
}

async function company(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 10;
  const companies = await Company.find()
    .sort({ created_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const total = await Company.countDocuments();
  return res.render('admin/list', {
    title: 'Companies',
    items: companies,
    page,
    totalPages: Math.ceil(total / limit) || 1,
    deleteBase: null,
  });
}

async function companyCreate(req, res) {
  try {
    if (req.method === 'GET') {
      const [categories, employers, countries] = await Promise.all([
        Category.find(),
        User.find({ user_type: 'EMPLOYER' }),
        Country.find(),
      ]);
      return res.render('admin/createCompany', { categories, employers, countries });
    }

    const payload = { ...req.body };
    if (req.files && req.files.logo && req.files.logo[0]) {
      payload.logo = await uploadImage({
        file: req.files.logo[0],
        folder: 'ijobhunt/company-logos',
      });
    }
    if (req.files && req.files.banner && req.files.banner[0]) {
      payload.banner = await uploadImage({
        file: req.files.banner[0],
        folder: 'ijobhunt/company-banners',
      });
    }
    const companyName = payload.comapny_name || payload.company_name;
    payload.comapny_name = companyName;
    payload.seo = {
      title: companyName,
      slug: slugify(companyName),
    };

    const company = await Company.create(payload);
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      return res.status(201).json({
        status: true,
        company,
        logo: payload.logo || null,
        banner: payload.banner || null,
      });
    }
    return res.redirect('/admin/company');
  } catch (err) {
    return res.status(err.status || 500).json({ status: false, message: err.message });
  }
}

async function contactList(_req, res) {
  const contacts = await Contact.find().sort({ created_at: -1 });
  return res.render('admin/list', {
    title: 'Contacts',
    items: contacts,
    page: 1,
    totalPages: 1,
    deleteBase: null,
  });
}

async function jobsList(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 10;
  const jobs = await Job.find()
    .sort({ created_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const total = await Job.countDocuments();
  return res.render('admin/list', {
    title: 'Jobs',
    items: jobs,
    page,
    totalPages: Math.ceil(total / limit) || 1,
    deleteBase: '/admin/delete-job',
  });
}

async function createJob(req, res) {
  if (req.method === 'GET') {
    const [categories, countries, companies] = await Promise.all([
      Category.find(),
      Country.find(),
      Company.find(),
    ]);
    return res.render('admin/createJob', { categories, countries, companies });
  }

  const payload = {
    ...req.body,
    seo: {
      title: req.body.job_title,
      permalink: slugify(req.body.job_title),
    },
  };
  await Job.create(payload);
  return res.redirect('/admin/jobs');
}

async function deleteEmployer(req, res) {
  if (req.params.id) {
    await User.deleteOne({ _id: req.params.id });
  }
  return res.redirect('back');
}

async function deleteJob(req, res) {
  if (req.params.id) {
    await Job.deleteOne({ _id: req.params.id });
  }
  return res.redirect('back');
}

async function deleteEmployee(req, res) {
  if (req.params.id) {
    await User.deleteOne({ _id: req.params.id });
  }
  return res.redirect('back');
}

module.exports = {
  adminLogin,
  logout,
  index,
  employeeDetails,
  categoriesDetails,
  createEmployer,
  updateEmployer,
  employerDetails,
  company,
  companyCreate,
  contactList,
  jobsList,
  createJob,
  deleteEmployer,
  deleteJob,
  deleteEmployee,
};
