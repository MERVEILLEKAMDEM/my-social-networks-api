const Event = require('../models/Event');
const TicketType = require('../models/TicketType');
const Ticket = require('../models/Ticket');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventOrganizer } = require('../services/access');

const requireTicketing = (event) => {
  if (event.visibility !== 'public' || !event.ticketingEnabled) {
    throw new AppError(400, "La billetterie n'est pas activee pour cet evenement (evenement public uniquement)");
  }
};

/* ===================== Types de billets ===================== */

// POST /api/events/:eventId/ticket-types  { createdBy, name, price, quantity }
exports.createTicketType = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  requireTicketing(event);
  const createdBy = requireUserId(req.body.createdBy, 'createdBy');
  requireEventOrganizer(event, createdBy);

  const ticketType = await TicketType.create({
    ...pick(req.body, ['name', 'price', 'quantity']),
    event: event._id
  });
  res.status(201).json({ data: ticketType });
});

// GET /api/events/:eventId/ticket-types
exports.getTicketTypes = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  const types = await TicketType.find({ event: event._id }).sort({ price: 1 });
  res.json({ data: types });
});

// GET /api/ticket-types/:id
exports.getTicketType = asyncHandler(async (req, res) => {
  const ticketType = await findOr404(TicketType, req.params.id, 'Type de billet');
  res.json({ data: ticketType });
});

// PATCH /api/ticket-types/:id  { name, price, quantity }
exports.updateTicketType = asyncHandler(async (req, res) => {
  const ticketType = await findOr404(TicketType, req.params.id, 'Type de billet');
  const data = pick(req.body, ['name', 'price', 'quantity']);
  if (data.quantity !== undefined && Number(data.quantity) < ticketType.sold) {
    throw new AppError(409, `La quantite ne peut pas etre inferieure au nombre de billets deja vendus (${ticketType.sold})`);
  }
  Object.assign(ticketType, data);
  await ticketType.save();
  res.json({ data: ticketType });
});

// DELETE /api/ticket-types/:id
exports.deleteTicketType = asyncHandler(async (req, res) => {
  const ticketType = await findOr404(TicketType, req.params.id, 'Type de billet');
  if (ticketType.sold > 0) {
    throw new AppError(409, 'Impossible de supprimer un type de billet deja vendu');
  }
  await ticketType.deleteOne();
  res.status(204).send();
});

/* ===================== Billets ===================== */

// POST /api/events/:eventId/tickets  { ticketType, buyer: { firstName, lastName, email, address } }
exports.buyTicket = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  requireTicketing(event);

  const ticketType = await findOr404(TicketType, req.body.ticketType, 'Type de billet');
  if (!ticketType.event.equals(event._id)) {
    throw new AppError(400, "Ce type de billet n'appartient pas a cet evenement");
  }

  const buyer = req.body.buyer || {};
  const email = buyer.email ? String(buyer.email).toLowerCase().trim() : null;

  // Une personne exterieure ne peut obtenir qu'un seul billet
  if (email && (await Ticket.exists({ event: event._id, 'buyer.email': email }))) {
    throw new AppError(409, 'Cette personne possede deja un billet pour cet evenement');
  }

  // On valide le billet avant de reserver une place
  const ticket = new Ticket({
    event: event._id,
    ticketType: ticketType._id,
    buyer: pick(buyer, ['firstName', 'lastName', 'email', 'address'])
  });
  await ticket.validate();

  // Reservation atomique d'une place (evite de vendre plus que la quantite)
  const reserved = await TicketType.findOneAndUpdate(
    { _id: ticketType._id, $expr: { $lt: ['$sold', '$quantity'] } },
    { $inc: { sold: 1 } },
    { new: true }
  );
  if (!reserved) {
    throw new AppError(409, `Il n'y a plus de billets disponibles pour le type "${ticketType.name}"`);
  }

  try {
    await ticket.save();
  } catch (err) {
    await TicketType.updateOne({ _id: ticketType._id }, { $inc: { sold: -1 } });
    throw err;
  }

  await ticket.populate({ path: 'ticketType', select: 'name price' });
  res.status(201).json({ data: ticket });
});

// GET /api/events/:eventId/tickets
exports.getTickets = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  res.json(
    await paginate(Ticket, { event: event._id }, req, {
      sort: { purchaseDate: -1 },
      populate: { path: 'ticketType', select: 'name price' }
    })
  );
});

// GET /api/tickets/:id
exports.getTicket = asyncHandler(async (req, res) => {
  const ticket = await findOr404(Ticket, req.params.id, 'Billet');
  await ticket.populate([
    { path: 'ticketType', select: 'name price' },
    { path: 'event', select: 'name startDate location' }
  ]);
  res.json({ data: ticket });
});

// PATCH /api/tickets/:id  { buyer: { firstName, lastName, address } }
// L'email n'est pas modifiable (il sert a garantir 1 billet par personne)
exports.updateTicket = asyncHandler(async (req, res) => {
  const ticket = await findOr404(Ticket, req.params.id, 'Billet');
  const buyer = pick(req.body.buyer, ['firstName', 'lastName', 'address']);
  Object.keys(buyer).forEach((key) => {
    ticket.buyer[key] = buyer[key];
  });
  await ticket.save();
  res.json({ data: ticket });
});

// DELETE /api/tickets/:id  (annulation : la place est remise en vente)
exports.deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await findOr404(Ticket, req.params.id, 'Billet');
  await ticket.deleteOne();
  await TicketType.updateOne({ _id: ticket.ticketType, sold: { $gt: 0 } }, { $inc: { sold: -1 } });
  res.status(204).send();
});
