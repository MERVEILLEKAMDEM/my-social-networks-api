const User = require('../models/User');
const Event = require('../models/Event');
const Group = require('../models/Group');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate, escapeRegex } = require('../utils/helpers');
const { findOr404 } = require('../services/access');

const USER_FIELDS = ['firstName', 'lastName', 'email', 'password', 'birthDate', 'phone', 'city', 'avatar', 'bio'];

const checkEmailAvailable = async (email, excludeId) => {
  if (!email) return;
  const filter = { email: String(email).toLowerCase().trim() };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await User.exists(filter)) {
    throw new AppError(409, 'Un utilisateur avec cet email existe deja');
  }
};

// POST /api/users
exports.createUser = asyncHandler(async (req, res) => {
  const data = pick(req.body, USER_FIELDS);
  await checkEmailAvailable(data.email);
  const user = await User.create(data);
  res.status(201).json({ data: user });
});

// GET /api/users?search=
exports.getUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }];
  }
  res.json(await paginate(User, filter, req));
});

// GET /api/users/:id
exports.getUser = asyncHandler(async (req, res) => {
  const user = await findOr404(User, req.params.id, 'Utilisateur');
  res.json({ data: user });
});

// PATCH /api/users/:id
exports.updateUser = asyncHandler(async (req, res) => {
  const user = await findOr404(User, req.params.id, 'Utilisateur');
  const data = pick(req.body, USER_FIELDS);
  await checkEmailAvailable(data.email, user._id);
  Object.assign(user, data);
  await user.save();
  res.json({ data: user });
});

// DELETE /api/users/:id
exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await findOr404(User, req.params.id, 'Utilisateur');

  // On bloque si l'utilisateur est le seul organisateur / admin de quelque chose
  const lastOrganizer = await Event.exists({ organizers: user._id, 'organizers.1': { $exists: false } });
  if (lastOrganizer) {
    throw new AppError(409, "Impossible de supprimer : l'utilisateur est le seul organisateur d'un evenement");
  }
  const lastAdmin = await Group.exists({ admins: user._id, 'admins.1': { $exists: false } });
  if (lastAdmin) {
    throw new AppError(409, "Impossible de supprimer : l'utilisateur est le seul administrateur d'un groupe");
  }

  // On retire l'utilisateur des evenements et groupes dont il fait partie
  await Promise.all([
    Event.updateMany({}, { $pull: { organizers: user._id, participants: user._id } }),
    Group.updateMany({}, { $pull: { admins: user._id, members: user._id } })
  ]);
  await user.deleteOne();

  res.status(204).send();
});

// GET /api/users/:id/events
exports.getUserEvents = asyncHandler(async (req, res) => {
  const user = await findOr404(User, req.params.id, 'Utilisateur');
  const events = await Event.find({ $or: [{ organizers: user._id }, { participants: user._id }] }).sort({
    startDate: 1
  });
  const data = events.map((event) => ({
    ...event.toJSON(),
    role: event.organizers.some((id) => id.equals(user._id)) ? 'organizer' : 'participant'
  }));
  res.json({ data });
});

// GET /api/users/:id/groups
exports.getUserGroups = asyncHandler(async (req, res) => {
  const user = await findOr404(User, req.params.id, 'Utilisateur');
  const groups = await Group.find({ members: user._id }).sort({ name: 1 });
  const data = groups.map((group) => ({
    ...group.toJSON(),
    role: group.admins.some((id) => id.equals(user._id)) ? 'admin' : 'member'
  }));
  res.json({ data });
});
