const express = require('express');

const router = express.Router();

router.use(require('./userRoutes'));
router.use(require('./eventRoutes'));
router.use(require('./groupRoutes'));
router.use(require('./threadRoutes'));
router.use(require('./albumRoutes'));
router.use(require('./pollRoutes'));
router.use(require('./ticketRoutes'));
router.use(require('./shoppingRoutes'));
router.use(require('./carpoolRoutes'));

module.exports = router;
