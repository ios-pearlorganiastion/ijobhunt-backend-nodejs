const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const mongoose = require('mongoose');

const { hashPassword, verifyPassword } = require('../src/utils/password');
const { computePaymentStatus, formatDisplayDate, formatSqlDateTime } = require('../src/utils/payment');
const { escapeRegex, slugify } = require('../src/utils/regex');
const { formatJobsWithLikes, attachRatingsToCompanies } = require('../src/utils/serializers');
const { createApp } = require('../src/app');
const {
  User,
  PersonalAccessToken,
  Company,
  Job,
  LikeJob,
  Rating,
  Country,
  Otp,
  Contact,
  EmployeeKeyword,
  EmployerKeyword,
  Admin,
  Category,
} = require('../src/models');

/**
 * Invokes the Express application in-process without binding a TCP port.
 */
function dispatchApp(app, { method = 'GET', url = '/', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method.toUpperCase();
    req.url = url;
    req.headers = { host: 'localhost', ...headers };

    let rawBody = '';
    if (body !== null && body !== undefined) {
      rawBody = typeof body === 'string' ? body : JSON.stringify(body);
      if (!req.headers['content-type']) {
        req.headers['content-type'] = 'application/json';
      }
      req.headers['content-length'] = String(Buffer.byteLength(rawBody));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const headerStore = {};

    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = (name, val) => {
      headerStore[name.toLowerCase()] = val;
      return origSetHeader(name, val);
    };

    res.write = (chunk) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return true;
    };

    res.end = (chunk) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (_err) {
        json = null;
      }
      resolve({
        status: res.statusCode,
        headers: headerStore,
        text,
        json,
      });
      return res;
    };

    app.handle(req, res, reject);
    process.nextTick(() => {
      if (rawBody) {
        req.push(rawBody);
      }
      req.push(null);
    });
  });
}

test('password hashing and Laravel $2y$ compatibility', async () => {
  const hashed = await hashPassword('secret123');
  assert.equal(await verifyPassword('secret123', hashed), true);
  assert.equal(await verifyPassword('wrong', hashed), false);

  const laravelStyleHash = `$2y$${hashed.slice(4)}`;
  assert.equal(await verifyPassword('secret123', laravelStyleHash), true);
});

test('payment trial and monthly subscription calculation', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const recentUser = { created_at: new Date('2026-12-01T12:00:00Z'), payment_date: null };
  assert.equal(computePaymentStatus(recentUser, now), 1);

  const expiredTrialUnpaid = { created_at: new Date('2026-10-01T12:00:00Z'), payment_date: null };
  assert.equal(computePaymentStatus(expiredTrialUnpaid, now), 0);

  const expiredTrialPaidRecently = {
    created_at: new Date('2026-10-01T12:00:00Z'),
    payment_date: new Date('2026-12-10T12:00:00Z'),
  };
  assert.equal(computePaymentStatus(expiredTrialPaidRecently, now), 1);

  const expiredPayment = {
    created_at: new Date('2026-10-01T12:00:00Z'),
    payment_date: new Date('2026-10-15T12:00:00Z'),
  };
  assert.equal(computePaymentStatus(expiredPayment, now), 0);
});

test('date formatting matches PHP paymentStatus formats', () => {
  const sample = new Date(2026, 11, 15, 14, 5, 9);
  assert.equal(formatDisplayDate(sample), '15 Dec 2026 02:05:09pm');
  assert.equal(formatSqlDateTime(sample), '2026-12-15 14:05:09');
});

test('regex escaping and slugify helpers', () => {
  assert.equal(escapeRegex('C++ / Node.js'), 'C\\+\\+ / Node\\.js');
  assert.equal(slugify('Senior Node.js Developer!'), 'senior-nodejs-developer');
});

test('models expose expected schema fields and toJSON id transform', () => {
  const userDoc = new User({ name: 'Alice', email: 'alice@example.com', password: 'secret' });
  const json = userDoc.toJSON();
  assert.equal(json.id, userDoc._id.toString());
  assert.equal(json.password, undefined);
  assert.equal(json.remember_token, undefined);

  assert.ok(PersonalAccessToken);
  assert.ok(Company);
  assert.ok(Job);
  assert.ok(LikeJob);
  assert.ok(Rating);
  assert.ok(Country);
  assert.ok(Otp);
  assert.ok(Contact);
  assert.ok(EmployeeKeyword);
  assert.ok(EmployerKeyword);
  assert.ok(Admin);
  assert.ok(Category);
});

test('serializers format job likes and company ratings accurately', async () => {
  const origLikeFind = LikeJob.find;
  const origRatingAgg = Rating.aggregate;
  const jobId = new mongoose.Types.ObjectId();
  const companyId = new mongoose.Types.ObjectId();

  try {
    LikeJob.find = () => ({
      select: async () => [{ job_id: jobId }],
    });
    const jobsWithLikes = await formatJobsWithLikes(
      [{ _id: jobId, job_title: 'Node Dev' }],
      new mongoose.Types.ObjectId()
    );
    assert.equal(jobsWithLikes[0].myLike, true);

    Rating.aggregate = async () => [{ _id: companyId, total: 9, count: 2 }];
    const companiesWithRating = await attachRatingsToCompanies([
      { _id: companyId, comapny_name: 'Acme' },
    ]);
    assert.equal(companiesWithRating[0].rating, 4.5);
  } finally {
    LikeJob.find = origLikeFind;
    Rating.aggregate = origRatingAgg;
  }
});

test('Express app routes respond properly for stateless and mocked endpoints', async () => {
  const app = createApp();

  const healthRes = await dispatchApp(app, { method: 'GET', url: '/health' });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.json.status, 'ok');

  const funRes = await dispatchApp(app, { method: 'GET', url: '/laravel_fun' });
  assert.equal(funRes.status, 200);
  assert.equal(funRes.text, 'abc');

  const cancelRes = await dispatchApp(app, { method: 'GET', url: '/api/cancel-payment' });
  assert.equal(cancelRes.status, 200);
  assert.match(cancelRes.text, /declend/i);

  const mailRes = await dispatchApp(app, { method: 'GET', url: '/api/mail' });
  assert.equal(mailRes.status, 200);
  assert.match(mailRes.text, /Welcome name!/);

  const postCompanyMissingRes = await dispatchApp(app, {
    method: 'POST',
    url: '/api/post-company',
    body: {},
  });
  assert.equal(postCompanyMissingRes.json.status, false);
  assert.ok(postCompanyMissingRes.json.message.token);

  const missingTokenRes = await dispatchApp(app, {
    method: 'POST',
    url: '/api/payment-status',
    body: {},
  });
  assert.equal(missingTokenRes.status, 400);

  // Mocked DB endpoints
  const origUserCreate = User.create;
  const origUserFindOne = User.findOne;
  const origCountryFind = Country.find;
  const origContactCreate = Contact.create;
  const origTokenCreate = PersonalAccessToken.createToken;
  const origCompanyFindOne = Company.findOne;

  try {
    User.create = async (payload) => new User({ ...payload, _id: new mongoose.Types.ObjectId() });
    const signupRes = await dispatchApp(app, {
      method: 'POST',
      url: '/api/signup',
      body: {
        name: 'Test User',
        email: 'test@example.com',
        phone: '9999999999',
        user_type: 'EMPLOYEE',
        password: 'password123',
      },
    });
    assert.equal(signupRes.status, 201);
    assert.equal(signupRes.json.status, true);
    assert.equal(signupRes.json.message, 'welcome mail sent');

    const hashed = await hashPassword('password123');
    const mockUser = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: hashed,
      user_type: 'EMPLOYER',
    });
    User.findOne = async () => mockUser;
    PersonalAccessToken.createToken = async () => ({ plainTextToken: 'mockid|mocksecret' });
    Company.findOne = async () => null;

    const loginRes = await dispatchApp(app, {
      method: 'POST',
      url: '/api/login',
      body: { email: 'test@example.com', password: 'password123' },
    });
    assert.equal(loginRes.status, 201);
    assert.equal(loginRes.json.token, 'mockid|mocksecret');
    assert.equal(loginRes.json.company, 0);

    Country.find = async () => [{ id: '1', name: 'India', phonecode: '91' }];
    const countryRes = await dispatchApp(app, { method: 'GET', url: '/api/country' });
    assert.equal(countryRes.status, 201);
    assert.equal(countryRes.json[0].name, 'India');

    const phoneRes = await dispatchApp(app, { method: 'GET', url: '/api/phoneCode' });
    assert.equal(phoneRes.status, 201);
    assert.equal(phoneRes.json[0].phonecode, '91');

    Contact.create = async (payload) => payload;
    const queryRes = await dispatchApp(app, {
      method: 'POST',
      url: '/api/post-query',
      body: { name: 'Jane', email: 'jane@example.com', number: '12345', message: 'Hi' },
    });
    assert.equal(queryRes.status, 201);
    assert.equal(queryRes.json.status, '1');
  } finally {
    User.create = origUserCreate;
    User.findOne = origUserFindOne;
    Country.find = origCountryFind;
    Contact.create = origContactCreate;
    PersonalAccessToken.createToken = origTokenCreate;
    Company.findOne = origCompanyFindOne;
  }
});
