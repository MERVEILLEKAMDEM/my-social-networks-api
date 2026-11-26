const express = require('express');
const ctrl = require('../controllers/userController');

const router = express.Router();

router.route('/users').post(ctrl.createUser).get(ctrl.getUsers);
router.route('/users/:id').get(ctrl.getUser).patch(ctrl.updateUser).delete(ctrl.deleteUser);

router.get('/users/:id/events', ctrl.getUserEvents);
router.get('/users/:id/groups', ctrl.getUserGroups);

module.exports = router;
