const mongoose = require('mongoose');
const Group = require('../models/Group');
const Thread = require('../models/Thread');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate, escapeRegex, includesId } = require('../utils/helpers');
const { findOr404, requireUserId, assertUsersExist, isGroupMember } = require('../services/access');
const { deleteGroupData } = require('../services/cascade');

const GROUP_FIELDS = ['name', 'description', 'icon', 'coverPhoto', 'type', 'allowMemberPosts', 'allowMemberEvents'];

const USER_PUBLIC = 'firstName lastName email avatar';
const POPULATE = [
  { path: 'admins', select: USER_PUBLIC },
  { path: 'members', select: USER_PUBLIC }
];

// Un groupe secret n'est visible que par ses membres (on renvoie 404 pour ne pas reveler son existence)
const requireCanView = (group, viewer) => {
  if (group.type !== 'secret') return;
  if (!viewer || !isGroupMember(group, viewer)) {
    throw new AppError(404, 'Groupe introuvable');
  }
};

// POST /api/groups
exports.createGroup = asyncHandler(async (req, res) => {
  const data = pick(req.body, GROUP_FIELDS);
  const admins = await assertUsersExist(req.body.admins);
  if (admins.length === 0) {
    throw new AppError(400, 'Un groupe doit avoir au moins un administrateur (champ admins)');
  }
  const members = await assertUsersExist([...(req.body.members || []), ...admins]);

  const group = await Group.create({ ...data, admins, members });

  // Chaque groupe dispose d'un fil de discussion par defaut
  await Thread.create({ title: 'Discussion generale', group: group._id, createdBy: admins[0] });

  await group.populate(POPULATE);
  res.status(201).json({ data: group });
});

// GET /api/groups?viewer=&search=&type=
exports.getGroups = asyncHandler(async (req, res) => {
  const { viewer, search, type } = req.query;
  const filter = {};

  if (viewer && mongoose.isValidObjectId(viewer)) {
    filter.$or = [{ type: { $in: ['public', 'private'] } }, { members: viewer }];
  } else {
    filter.type = { $in: ['public', 'private'] };
  }
  if (type) filter.$and = [{ type }];
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');

  res.json(await paginate(Group, filter, req, { sort: { name: 1 } }));
});

// GET /api/groups/:id?viewer=
exports.getGroup = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  requireCanView(group, req.query.viewer);
  await group.populate(POPULATE);
  res.json({ data: group });
});

// PATCH /api/groups/:id
exports.updateGroup = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  Object.assign(group, pick(req.body, GROUP_FIELDS));
  await group.save();
  await group.populate(POPULATE);
  res.json({ data: group });
});

// DELETE /api/groups/:id
exports.deleteGroup = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  await deleteGroupData(group._id);
  await group.deleteOne();
  res.status(204).send();
});

// GET /api/groups/:id/members
exports.getMembers = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  requireCanView(group, req.query.viewer);
  await group.populate(POPULATE);
  res.json({ data: { admins: group.admins, members: group.members, total: group.members.length } });
});

// POST /api/groups/:id/members  { userId }
exports.addMember = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  const userId = requireUserId(req.body.userId, 'userId');
  await findOr404(User, userId, 'Utilisateur');
  if (isGroupMember(group, userId)) {
    throw new AppError(409, "L'utilisateur est deja membre du groupe");
  }
  group.members.push(userId);
  await group.save();
  await group.populate(POPULATE);
  res.status(201).json({ data: group });
});

// DELETE /api/groups/:id/members/:userId
exports.removeMember = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  const { userId } = req.params;
  if (!includesId(group.members, userId)) {
    throw new AppError(404, "Cet utilisateur n'est pas membre du groupe");
  }
  if (includesId(group.admins, userId) && group.admins.length === 1) {
    throw new AppError(409, 'Impossible de retirer le dernier administrateur du groupe');
  }
  group.members.pull(userId);
  group.admins.pull(userId);
  await group.save();
  res.status(204).send();
});

// POST /api/groups/:id/admins  { userId }
exports.addAdmin = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  const userId = requireUserId(req.body.userId, 'userId');
  await findOr404(User, userId, 'Utilisateur');
  if (includesId(group.admins, userId)) {
    throw new AppError(409, "L'utilisateur est deja administrateur du groupe");
  }
  group.admins.push(userId); // ajoute aussi aux membres via le hook du modele
  await group.save();
  await group.populate(POPULATE);
  res.status(201).json({ data: group });
});

// DELETE /api/groups/:id/admins/:userId  (l'utilisateur reste membre)
exports.removeAdmin = asyncHandler(async (req, res) => {
  const group = await findOr404(Group, req.params.id, 'Groupe');
  if (!includesId(group.admins, req.params.userId)) {
    throw new AppError(404, "Cet utilisateur n'est pas administrateur du groupe");
  }
  if (group.admins.length === 1) {
    throw new AppError(409, 'Un groupe doit garder au moins un administrateur');
  }
  group.admins.pull(req.params.userId);
  await group.save();
  res.status(204).send();
});
