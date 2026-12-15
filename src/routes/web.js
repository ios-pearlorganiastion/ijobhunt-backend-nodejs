const express = require('express');
const adminController = require('../controllers/adminController');
const notificationController = require('../controllers/notificationController');
const { requireAdminSession } = require('../middleware/auth');
const imageUpload = require('../middleware/imageUpload');
const router = express.Router();

router.get('/laravel_fun', (_req, res) => res.send('abc'));
router.get('/push-notification', notificationController.index);
router.post('/send-notification', notificationController.pushNotification);

const adminRouter = express.Router();
adminRouter.get('/login', adminController.adminLogin);
adminRouter.post('/login', adminController.adminLogin);

adminRouter.use(requireAdminSession);
adminRouter.get('/', adminController.index);
adminRouter.get('/logout', adminController.logout);
adminRouter.get('/employer/:id?', adminController.employerDetails);
adminRouter.post('/employer/:id?', adminController.employerDetails);
adminRouter.get('/createEmployer', adminController.createEmployer);
adminRouter.post('/updateEmployer/:id', adminController.updateEmployer);
adminRouter.get('/employee', adminController.employeeDetails);
adminRouter.post('/employee', adminController.employeeDetails);
adminRouter.get('/categories', adminController.categoriesDetails);
adminRouter.post('/categories', adminController.categoriesDetails);
adminRouter.get('/company', adminController.company);
adminRouter.get('/companyCreate', adminController.companyCreate);
adminRouter.post(
  '/companyCreate',
  imageUpload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'banner', maxCount: 1 },
  ]),
  adminController.companyCreate
);
adminRouter.get('/contact', adminController.contactList);
adminRouter.get('/jobs', adminController.jobsList);
adminRouter.get('/create-job', adminController.createJob);
adminRouter.post('/create-job', adminController.createJob);
adminRouter.get('/delete-employer/:id?', adminController.deleteEmployer);
adminRouter.get('/delete-job/:id?', adminController.deleteJob);
adminRouter.get('/delete-employee/:id?', adminController.deleteEmployee);

router.use('/admin', adminRouter);

module.exports = router;
