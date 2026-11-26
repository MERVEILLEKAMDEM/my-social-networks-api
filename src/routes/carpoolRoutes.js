const express = require('express');
const ctrl = require('../controllers/carpoolController');

const router = express.Router();

router.route('/events/:eventId/carpools').get(ctrl.getCarpools).post(ctrl.createCarpool);
router.route('/carpools/:id').get(ctrl.getCarpool).patch(ctrl.updateCarpool).delete(ctrl.deleteCarpool);

router.post('/carpools/:id/passengers', ctrl.addPassenger);
router.delete('/carpools/:id/passengers/:userId', ctrl.removePassenger);

module.exports = router;
