const express = require('express');
const ctrl = require('../controllers/eventController');

const router = express.Router();

router.route('/events').post(ctrl.createEvent).get(ctrl.getEvents);
router.route('/events/:id').get(ctrl.getEvent).patch(ctrl.updateEvent).delete(ctrl.deleteEvent);

// Participants et organisateurs
router.route('/events/:id/participants').get(ctrl.getParticipants).post(ctrl.addParticipant);
router.delete('/events/:id/participants/:userId', ctrl.removeParticipant);
router.post('/events/:id/organizers', ctrl.addOrganizer);
router.delete('/events/:id/organizers/:userId', ctrl.removeOrganizer);

// Groupe : inviter tous les membres en un clic + partage sur les reseaux sociaux
router.post('/events/:id/invite-group-members', ctrl.inviteGroupMembers);
router.post('/events/:id/share', ctrl.shareEvent);

// Creation d'un evenement dans un groupe
router.post('/groups/:groupId/events', ctrl.createEvent);

module.exports = router;
