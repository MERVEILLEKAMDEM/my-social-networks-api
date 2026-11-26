const express = require('express');
const ctrl = require('../controllers/pollController');

const router = express.Router();

router.route('/events/:eventId/polls').get(ctrl.getPolls).post(ctrl.createPoll);
router.route('/polls/:id').get(ctrl.getPoll).patch(ctrl.updatePoll).delete(ctrl.deletePoll);

// Reponses des participants
router.route('/polls/:id/responses').get(ctrl.getResponses).post(ctrl.submitResponse);
router.route('/poll-responses/:id').put(ctrl.updateResponse).delete(ctrl.deleteResponse);

// Resultats
router.get('/polls/:id/results', ctrl.getResults);

module.exports = router;
