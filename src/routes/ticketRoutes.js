const express = require('express');
const ctrl = require('../controllers/ticketController');

const router = express.Router();

// Types de billets
router.route('/events/:eventId/ticket-types').get(ctrl.getTicketTypes).post(ctrl.createTicketType);
router
  .route('/ticket-types/:id')
  .get(ctrl.getTicketType)
  .patch(ctrl.updateTicketType)
  .delete(ctrl.deleteTicketType);

// Billets achetes
router.route('/events/:eventId/tickets').get(ctrl.getTickets).post(ctrl.buyTicket);
router.route('/tickets/:id').get(ctrl.getTicket).patch(ctrl.updateTicket).delete(ctrl.deleteTicket);

module.exports = router;
