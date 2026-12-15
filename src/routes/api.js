const express = require('express');
const userController = require('../controllers/userController');
const homeController = require('../controllers/homeController');
const notificationController = require('../controllers/notificationController');
const imageUpload = require('../middleware/imageUpload');

const router = express.Router();

router.post(
  '/signup',
  imageUpload.fields([
    { name: 'profile_photo', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ]),
  userController.signup
);
router.post('/update-user', imageUpload.single('image'), userController.updateUser);
router.post('/update-job', userController.updateJob);
router.post('/delete-job', userController.deleteJob);
router.post('/login', userController.login);
router.post('/get-user', userController.getUser);
router.post('/post-job', userController.postJob);
router.post('/jobs', userController.jobs);
router.get('/country', userController.country);
router.post('/post-company', imageUpload.single('image'), userController.postCompany);
router.post('/get-company', userController.getCompany);
router.post('/post-query', userController.postQuery);
router.post('/post-like', userController.postLike);
router.post('/post-like-delete', userController.postLikedelete);
router.get('/get-companies', userController.getCompanies);
router.get('/get-notification', userController.getNotification);
router.post('/post-rating', userController.postRating);
router.post('/get-like-job', userController.getLikedCompanies);
router.post('/get-employee', userController.getEmployee);
router.post('/get-recomended', userController.getRecomended);
router.post('/handle-payment', userController.handlePaymentApi);
router.post('/receive-payment', userController.receivePayment);
router.post('/payment-status', userController.paymentStatus);
router.get('/cancel-payment', userController.paymentCancel);
router.get('/payment-success', userController.paymentSuccess);

router.post('/get-likes-count', homeController.getLikesByJob);
router.post('/change-password', userController.changePassword);
router.post('/forgot-password', userController.forgotPassword);
router.post('/verify-otp', userController.verifyotp);
router.post('/testMail', userController.testMail);
router.post('/delete-account', userController.deleteAccount);
router.get('/mail', userController.previewMail);
router.get('/pushNotification', notificationController.pushNotification);
router.post('/pushNotification', notificationController.pushNotification);

router.post('/advance-search-employee', userController.advanceSearchEmployee);
router.post('/advance-search-employer', userController.advanceSearchEmployer);
router.get('/phoneCode', userController.phoneCode);

module.exports = router;
