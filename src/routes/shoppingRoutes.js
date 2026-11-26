const express = require('express');
const ctrl = require('../controllers/shoppingController');

const router = express.Router();

router.route('/events/:eventId/shopping-items').get(ctrl.getItems).post(ctrl.createItem);
router.route('/shopping-items/:id').get(ctrl.getItem).patch(ctrl.updateItem).delete(ctrl.deleteItem);

module.exports = router;
