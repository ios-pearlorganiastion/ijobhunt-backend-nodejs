const test = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const mongoose = require('mongoose');
const { v2: cloudinary } = require('cloudinary');

const config = require('../src/config/env');
const { createApp } = require('../src/app');
const adminController = require('../src/controllers/adminController');
const {
  User,
  PersonalAccessToken,
  Company,
  EmployerKeyword,
  Rating,
} = require('../src/models');

function dispatchApp(app, { method = 'POST', url, headers, body }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost', ...headers };
    req.headers['content-length'] = String(body.length);

    const res = new http.ServerResponse(req);
    const chunks = [];
    const headerStore = {};
    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) => {
      headerStore[name.toLowerCase()] = value;
      return origSetHeader(name, value);
    };
    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (_err) {
        json = null;
      }
      resolve({ status: res.statusCode, headers: headerStore, text, json });
      return res;
    };

    app.handle(req, res, reject);
    process.nextTick(() => {
      req.push(body);
      req.push(null);
    });
  });
}

function makeMultipart(fields, file, boundary) {
  const chunks = [];
  for (const [key, value] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}\r\n`));
    chunks.push(Buffer.from(`Content-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`));
  }
  if (file) {
    chunks.push(Buffer.from(`--${boundary}\r\n`));
    chunks.push(
      Buffer.from(
        `Content-Disposition: form-data; name="${file.fieldName}"; filename="upload.png"\r\nContent-Type: image/png\r\n\r\n`
      )
    );
    chunks.push(file.buffer);
    chunks.push(Buffer.from('\r\n'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return Buffer.concat(chunks);
}

test('multipart API and admin image uploads persist and return Cloudinary URLs', async () => {
  const modelUser = new User({
    name: 'Profile Photo User',
    email: 'profile-photo@example.com',
    password: 'hashed-password',
    image: 'https://res.cloudinary.com/test-cloud/image/upload/profile.png',
  });
  assert.equal(modelUser.profile_photo, modelUser.image);
  assert.equal(modelUser.toJSON().profile_photo, modelUser.image);
  modelUser.profile_photo = 'https://res.cloudinary.com/test-cloud/image/upload/updated.png';
  assert.equal(modelUser.image, modelUser.profile_photo);

  const originalConfig = { ...config.cloudinary };
  const originals = {
    uploadStream: cloudinary.uploader.upload_stream,
    upload: cloudinary.uploader.upload,
    findToken: PersonalAccessToken.findToken,
    userCreate: User.create,
    userUpdateOne: User.updateOne,
    companyFindOne: Company.findOne,
    companyCreate: Company.create,
    employerKeywordCreate: EmployerKeyword.create,
    ratingAggregate: Rating.aggregate,
  };
  const originalMailHost = config.mail.host;
  const uploadCalls = [];
  const createdUsers = [];
  let base64UploadSource;
  const legacyImageUrl = 'https://res.cloudinary.com/test-cloud/image/upload/legacy-user.png';
  const imageUrls = [
    'https://res.cloudinary.com/test-cloud/image/upload/user.png',
    'https://res.cloudinary.com/test-cloud/image/upload/company.png',
    'https://res.cloudinary.com/test-cloud/image/upload/logo.png',
    'https://res.cloudinary.com/test-cloud/image/upload/banner.png',
    'https://res.cloudinary.com/test-cloud/image/upload/employee-profile.png',
    'https://res.cloudinary.com/test-cloud/image/upload/employer-profile.png',
  ];
  let uploadedCompany;

  try {
    Object.assign(config.cloudinary, {
      cloudName: 'test-cloud',
      apiKey: 'test-key',
      apiSecret: 'test-secret',
    });
    config.mail.host = '';
    cloudinary.uploader.upload_stream = (options, callback) => ({
      end(buffer) {
        uploadCalls.push({ options, buffer });
        callback(null, { secure_url: imageUrls[uploadCalls.length - 1] });
      },
    });
    cloudinary.uploader.upload = async (source) => {
      base64UploadSource = source;
      return { secure_url: legacyImageUrl };
    };

    const user = { _id: new mongoose.Types.ObjectId() };
    PersonalAccessToken.findToken = async () => ({ tokenable_id: user });
    User.create = async (payload) => {
      createdUsers.push(payload);
      return payload;
    };
    User.updateOne = async (_filter, update) => {
      user.image = update.$set.image;
      return { acknowledged: true };
    };
    Company.findOne = async () => null;
    Company.create = async (payload) => {
      uploadedCompany = payload;
      return { ...payload, _id: new mongoose.Types.ObjectId() };
    };
    EmployerKeyword.create = async () => ({});
    Rating.aggregate = async () => [];

    const app = createApp();
    const boundary = 'image-upload-test-boundary';
    const imageBuffer = Buffer.from('mock image bytes');
    const updateUserBody = makeMultipart(
      { token: 'test-token', name: 'Updated User' },
      { fieldName: 'image', buffer: imageBuffer },
      boundary
    );
    const updateUserRes = await dispatchApp(app, {
      url: '/api/update-user',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      body: updateUserBody,
    });

    assert.equal(updateUserRes.status, 201);
    assert.equal(updateUserRes.json.image, imageUrls[0]);
    assert.equal(user.image, imageUrls[0]);

    const legacyUserRes = await dispatchApp(app, {
      url: '/api/update-user',
      headers: { 'content-type': 'application/json' },
      body: Buffer.from(
        JSON.stringify({ token: 'test-token', image: 'iVBORw0KGgo=', image_ext: 'png' })
      ),
    });
    assert.equal(legacyUserRes.status, 201);
    assert.equal(legacyUserRes.json.image, legacyImageUrl);
    assert.equal(base64UploadSource, 'data:image/png;base64,iVBORw0KGgo=');

    const companyBody = makeMultipart(
      {
        token: 'test-token',
        comapny_name: 'Example Company',
        no_of_employee: '10-50',
        employer_name: 'Employer',
        phone_number: '1234567890',
        email: 'employer@example.com',
        country: 'United States',
        about_company: 'A sample company',
        address: '123 Example Street',
      },
      { fieldName: 'image', buffer: imageBuffer },
      boundary
    );
    const companyRes = await dispatchApp(app, {
      url: '/api/post-company',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      body: companyBody,
    });

    assert.equal(companyRes.status, 201);
    assert.equal(companyRes.json.image, imageUrls[1]);
    assert.equal(companyRes.json.company.image, imageUrls[1]);
    assert.equal(uploadedCompany.image, imageUrls[1]);

    const adminResponse = {
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(payload) {
        this.payload = payload;
        return this;
      },
      redirect(location) {
        this.location = location;
      },
    };
    await adminController.companyCreate(
      {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: { comapny_name: 'Admin Company' },
        files: {
          logo: [{ fieldname: 'logo', mimetype: 'image/png', buffer: imageBuffer }],
          banner: [{ fieldname: 'banner', mimetype: 'image/png', buffer: imageBuffer }],
        },
      },
      adminResponse
    );

    assert.equal(uploadedCompany.logo, imageUrls[2]);
    assert.equal(uploadedCompany.banner, imageUrls[3]);
    assert.equal(adminResponse.statusCode, 201);
    assert.equal(adminResponse.payload.logo, imageUrls[2]);
    assert.equal(adminResponse.payload.banner, imageUrls[3]);
    for (const [userType, email, expectedUrl] of [
      ['EMPLOYEE', 'employee@example.com', imageUrls[4]],
      ['EMPLOYER', 'employer@example.com', imageUrls[5]],
    ]) {
      const signupBody = makeMultipart(
        {
          name: `${userType} User`,
          email,
          password: 'password123',
          user_type: userType,
        },
        { fieldName: 'profile_photo', buffer: imageBuffer },
        boundary
      );
      const signupRes = await dispatchApp(app, {
        url: '/api/signup',
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
        body: signupBody,
      });

      assert.equal(signupRes.status, 201);
      assert.equal(signupRes.json.profile_photo, expectedUrl);
      assert.equal(signupRes.json.image, expectedUrl);
    }

    assert.equal(createdUsers[0].user_type, 'EMPLOYEE');
    assert.equal(createdUsers[0].image, imageUrls[4]);
    assert.equal(createdUsers[1].user_type, 'EMPLOYER');
    assert.equal(createdUsers[1].image, imageUrls[5]);
    assert.equal(uploadCalls.length, 6);
    assert.equal(uploadCalls[0].options.resource_type, 'image');
  } finally {
    Object.assign(config.cloudinary, originalConfig);
    config.mail.host = originalMailHost;
    cloudinary.uploader.upload_stream = originals.uploadStream;
    cloudinary.uploader.upload = originals.upload;
    PersonalAccessToken.findToken = originals.findToken;
    User.create = originals.userCreate;
    User.updateOne = originals.userUpdateOne;
    Company.findOne = originals.companyFindOne;
    Company.create = originals.companyCreate;
    EmployerKeyword.create = originals.employerKeywordCreate;
    Rating.aggregate = originals.ratingAggregate;
  }
});
