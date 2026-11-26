const Event = require('../models/Event');
const ShoppingItem = require('../models/ShoppingItem');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, escapeRegex } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventMember } = require('../services/access');

const ITEM_FIELDS = ['name', 'quantity', 'arrivalTime'];
const USER = { path: 'user', select: 'firstName lastName' };

const requireShoppingList = (event) => {
  if (!event.shoppingListEnabled) {
    throw new AppError(400, "La shopping list n'est pas activee pour cet evenement");
  }
};

// Chaque chose apportee doit etre unique par evenement (insensible a la casse)
const checkUniqueName = async (eventId, name, excludeId) => {
  if (!name) return;
  const filter = { event: eventId, name: new RegExp(`^${escapeRegex(String(name).trim())}$`, 'i') };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await ShoppingItem.exists(filter)) {
    throw new AppError(409, `"${name}" est deja prevu par un autre participant pour cet evenement`);
  }
};

// POST /api/events/:eventId/shopping-items  { user, name, quantity, arrivalTime }
exports.createItem = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  requireShoppingList(event);
  const user = requireUserId(req.body.user, 'user');
  requireEventMember(event, user);
  await checkUniqueName(event._id, req.body.name);

  const item = await ShoppingItem.create({ ...pick(req.body, ITEM_FIELDS), event: event._id, user });
  await item.populate(USER);
  res.status(201).json({ data: item });
});

// GET /api/events/:eventId/shopping-items
exports.getItems = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  const items = await ShoppingItem.find({ event: event._id }).sort({ arrivalTime: 1 }).populate(USER);
  res.json({ data: items, total: items.length });
});

// GET /api/shopping-items/:id
exports.getItem = asyncHandler(async (req, res) => {
  const item = await findOr404(ShoppingItem, req.params.id, 'Element de la shopping list');
  await item.populate(USER);
  res.json({ data: item });
});

// PATCH /api/shopping-items/:id
exports.updateItem = asyncHandler(async (req, res) => {
  const item = await findOr404(ShoppingItem, req.params.id, 'Element de la shopping list');
  const data = pick(req.body, ITEM_FIELDS);
  await checkUniqueName(item.event, data.name, item._id);
  Object.assign(item, data);
  await item.save();
  await item.populate(USER);
  res.json({ data: item });
});

// DELETE /api/shopping-items/:id
exports.deleteItem = asyncHandler(async (req, res) => {
  const item = await findOr404(ShoppingItem, req.params.id, 'Element de la shopping list');
  await item.deleteOne();
  res.status(204).send();
});
