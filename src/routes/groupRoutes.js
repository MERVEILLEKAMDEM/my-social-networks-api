const express = require('express');
const ctrl = require('../controllers/groupController');

const router = express.Router();

router.route('/groups').post(ctrl.createGroup).get(ctrl.getGroups);
router.route('/groups/:id').get(ctrl.getGroup).patch(ctrl.updateGroup).delete(ctrl.deleteGroup);

router.route('/groups/:id/members').get(ctrl.getMembers).post(ctrl.addMember);
router.delete('/groups/:id/members/:userId', ctrl.removeMember);
router.post('/groups/:id/admins', ctrl.addAdmin);
router.delete('/groups/:id/admins/:userId', ctrl.removeAdmin);

module.exports = router;
