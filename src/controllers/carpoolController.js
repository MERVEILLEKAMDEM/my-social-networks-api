const Event = require('../models/Event');
const Carpool = require('../models/Carpool');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, includesId } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventMember } = require('../services/access');

const CARPOOL_FIELDS = ['departureLocation', 'departureTime', 'price', 'seats', 'maxDetourMinutes'];
const POPULATE = [
  { path: 'driver', select: 'firstName lastName avatar' },
  { path: 'passengers', select: 'firstName lastName avatar' }
];

const requireCarpool = (event) => {
  if (!event.carpoolEnabled) {
    throw new AppError(400, "Le covoiturage n'est pas active pour cet evenement");
  }
};

// POST /api/events/:eventId/carpools  { driver, departureLocation, departureTime, price, seats, maxDetourMinutes }
exports.createCarpool = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  requireCarpool(event);
  const driver = requireUserId(req.body.driver, 'driver');
  requireEventMember(event, driver);

  if (await Carpool.exists({ event: event._id, driver })) {
    throw new AppError(409, 'Ce conducteur propose deja un covoiturage pour cet evenement');
  }

  const carpool = await Carpool.create({ ...pick(req.body, CARPOOL_FIELDS), event: event._id, driver });
  await carpool.populate(POPULATE);
  res.status(201).json({ data: carpool });
});

// GET /api/events/:eventId/carpools?available=true
exports.getCarpools = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  let carpools = await Carpool.find({ event: event._id }).sort({ departureTime: 1 }).populate(POPULATE);
  if (req.query.available === 'true') {
    carpools = carpools.filter((c) => c.availableSeats > 0);
  }
  res.json({ data: carpools, total: carpools.length });
});

// GET /api/carpools/:id
exports.getCarpool = asyncHandler(async (req, res) => {
  const carpool = await findOr404(Carpool, req.params.id, 'Covoiturage');
  await carpool.populate(POPULATE);
  res.json({ data: carpool });
});

// PATCH /api/carpools/:id
exports.updateCarpool = asyncHandler(async (req, res) => {
  const carpool = await findOr404(Carpool, req.params.id, 'Covoiturage');
  Object.assign(carpool, pick(req.body, CARPOOL_FIELDS));
  await carpool.save();
  await carpool.populate(POPULATE);
  res.json({ data: carpool });
});

// DELETE /api/carpools/:id
exports.deleteCarpool = asyncHandler(async (req, res) => {
  const carpool = await findOr404(Carpool, req.params.id, 'Covoiturage');
  await carpool.deleteOne();
  res.status(204).send();
});

// POST /api/carpools/:id/passengers  { userId }  -> reserver une place
exports.addPassenger = asyncHandler(async (req, res) => {
  const carpool = await findOr404(Carpool, req.params.id, 'Covoiturage');
  const event = await findOr404(Event, carpool.event, 'Evenement');
  const userId = requireUserId(req.body.userId, 'userId');
  requireEventMember(event, userId);

  if (carpool.driver.equals(userId)) {
    throw new AppError(400, 'Le conducteur ne peut pas etre passager de son propre covoiturage');
  }
  if (includesId(carpool.passengers, userId)) {
    throw new AppError(409, 'Cet utilisateur a deja une place dans ce covoiturage');
  }

  // Mise a jour atomique pour ne pas depasser le nombre de places
  const updated = await Carpool.findOneAndUpdate(
    { _id: carpool._id, passengers: { $ne: userId }, $expr: { $lt: [{ $size: '$passengers' }, '$seats'] } },
    { $push: { passengers: userId } },
    { new: true }
  ).populate(POPULATE);

  if (!updated) throw new AppError(409, "Il n'y a plus de place disponible dans ce covoiturage");
  res.status(201).json({ data: updated });
});

// DELETE /api/carpools/:id/passengers/:userId  -> annuler une reservation
exports.removePassenger = asyncHandler(async (req, res) => {
  const carpool = await findOr404(Carpool, req.params.id, 'Covoiturage');
  if (!includesId(carpool.passengers, req.params.userId)) {
    throw new AppError(404, "Cet utilisateur n'est pas passager de ce covoiturage");
  }
  carpool.passengers.pull(req.params.userId);
  await carpool.save();
  res.status(204).send();
});
