const mongoose = require('mongoose');
const Event = require('../models/Event');
const Group = require('../models/Group');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate, escapeRegex, uniqueIds, includesId } = require('../utils/helpers');
const {
  findOr404,
  requireUserId,
  assertUsersExist,
  isEventMember,
  isGroupMember,
  isGroupAdmin,
  requireEventOrganizer
} = require('../services/access');
const { deleteEventData } = require('../services/cascade');

const EVENT_FIELDS = [
  'name',
  'description',
  'startDate',
  'endDate',
  'location',
  'coverPhoto',
  'visibility',
  'ticketingEnabled',
  'shoppingListEnabled',
  'carpoolEnabled'
];

const USER_PUBLIC = 'firstName lastName email avatar';
const POPULATE = [
  { path: 'organizers', select: USER_PUBLIC },
  { path: 'participants', select: USER_PUBLIC },
  { path: 'group', select: 'name type' }
];

// Un evenement prive n'est visible que par ses membres
const requireCanView = (event, viewer) => {
  if (event.visibility === 'public') return;
  if (!viewer || !isEventMember(event, viewer)) {
    throw new AppError(403, "Cet evenement est prive : il n'est visible que par les personnes invitees");
  }
};

// POST /api/events  et  POST /api/groups/:groupId/events
exports.createEvent = asyncHandler(async (req, res) => {
  const data = pick(req.body, EVENT_FIELDS);
  const organizers = await assertUsersExist(req.body.organizers);
  if (organizers.length === 0) {
    throw new AppError(400, 'Un evenement doit avoir au moins un organisateur (champ organizers)');
  }
  let participants = await assertUsersExist(req.body.participants);

  const groupId = req.params.groupId || req.body.group;
  if (groupId) {
    const group = await findOr404(Group, groupId, 'Groupe');
    // Le premier organisateur est considere comme le createur de l'evenement
    const creator = organizers[0];
    if (!isGroupMember(group, creator)) {
      throw new AppError(403, "Le createur de l'evenement doit etre membre du groupe");
    }
    if (!group.allowMemberEvents && !isGroupAdmin(group, creator)) {
      throw new AppError(403, 'Seuls les administrateurs peuvent creer des evenements dans ce groupe');
    }
    data.group = group._id;

    // Invitation de tous les membres du groupe "en un clic"
    // (active par defaut quand on passe par /groups/:groupId/events)
    const inviteAll = req.params.groupId ? req.body.inviteAllMembers !== false : req.body.inviteAllMembers === true;
    if (inviteAll) participants = participants.concat(group.members.map(String));
  }

  participants = uniqueIds(participants).filter((id) => !organizers.includes(id));

  const event = await Event.create({ ...data, organizers, participants });
  await event.populate(POPULATE);
  res.status(201).json({ data: event });
});

// GET /api/events?viewer=&search=&group=&from=&to=
exports.getEvents = asyncHandler(async (req, res) => {
  const { viewer, search, group, from, to } = req.query;
  const filter = {};

  if (viewer && mongoose.isValidObjectId(viewer)) {
    filter.$or = [{ visibility: 'public' }, { organizers: viewer }, { participants: viewer }];
  } else {
    filter.visibility = 'public';
  }
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');
  if (group && mongoose.isValidObjectId(group)) filter.group = group;
  if (from || to) {
    filter.startDate = {};
    if (from) filter.startDate.$gte = new Date(from);
    if (to) filter.startDate.$lte = new Date(to);
  }

  res.json(
    await paginate(Event, filter, req, {
      sort: { startDate: 1 },
      populate: { path: 'organizers', select: USER_PUBLIC }
    })
  );
});

// GET /api/events/:id?viewer=
exports.getEvent = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  requireCanView(event, req.query.viewer);
  await event.populate(POPULATE);
  res.json({ data: event });
});

// PATCH /api/events/:id
exports.updateEvent = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  Object.assign(event, pick(req.body, EVENT_FIELDS));
  await event.save();
  await event.populate(POPULATE);
  res.json({ data: event });
});

// DELETE /api/events/:id
exports.deleteEvent = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  await deleteEventData(event._id);
  await event.deleteOne();
  res.status(204).send();
});

// GET /api/events/:id/participants
exports.getParticipants = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  requireCanView(event, req.query.viewer);
  await event.populate(POPULATE);
  res.json({
    data: {
      organizers: event.organizers,
      participants: event.participants,
      total: event.organizers.length + event.participants.length
    }
  });
});

// POST /api/events/:id/participants  { userId }
exports.addParticipant = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  const userId = requireUserId(req.body.userId, 'userId');
  await findOr404(User, userId, 'Utilisateur');
  if (isEventMember(event, userId)) {
    throw new AppError(409, "L'utilisateur participe deja a cet evenement");
  }
  event.participants.push(userId);
  await event.save();
  await event.populate(POPULATE);
  res.status(201).json({ data: event });
});

// DELETE /api/events/:id/participants/:userId
exports.removeParticipant = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  if (!includesId(event.participants, req.params.userId)) {
    throw new AppError(404, "Cet utilisateur n'est pas participant de l'evenement");
  }
  event.participants.pull(req.params.userId);
  await event.save();
  res.status(204).send();
});

// POST /api/events/:id/organizers  { userId }
exports.addOrganizer = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  const userId = requireUserId(req.body.userId, 'userId');
  await findOr404(User, userId, 'Utilisateur');
  if (includesId(event.organizers, userId)) {
    throw new AppError(409, "L'utilisateur est deja organisateur de cet evenement");
  }
  event.participants.pull(userId);
  event.organizers.push(userId);
  await event.save();
  await event.populate(POPULATE);
  res.status(201).json({ data: event });
});

// DELETE /api/events/:id/organizers/:userId
exports.removeOrganizer = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  if (!includesId(event.organizers, req.params.userId)) {
    throw new AppError(404, "Cet utilisateur n'est pas organisateur de l'evenement");
  }
  if (event.organizers.length === 1) {
    throw new AppError(409, 'Un evenement doit garder au moins un organisateur');
  }
  event.organizers.pull(req.params.userId);
  // il reste participant de l'evenement
  event.participants.push(req.params.userId);
  await event.save();
  res.status(204).send();
});

// POST /api/events/:id/invite-group-members
exports.inviteGroupMembers = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  if (!event.group) {
    throw new AppError(400, "Cet evenement n'est rattache a aucun groupe");
  }
  const group = await findOr404(Group, event.group, 'Groupe');

  const toInvite = group.members.filter((memberId) => !isEventMember(event, memberId));
  toInvite.forEach((memberId) => event.participants.push(memberId));
  await event.save();
  await event.populate(POPULATE);

  res.json({ invited: toInvite.length, data: event });
});

// POST /api/events/:id/share  { userId }
// Partage sur les autres reseaux sociaux : uniquement pour un evenement d'un groupe public
exports.shareEvent = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.id, 'Evenement');
  const userId = requireUserId(req.body.userId, 'userId');
  requireEventOrganizer(event, userId);

  if (!event.group) {
    throw new AppError(403, 'Seuls les evenements crees dans un groupe public peuvent etre partages');
  }
  const group = await findOr404(Group, event.group, 'Groupe');
  if (group.type !== 'public' || event.visibility !== 'public') {
    throw new AppError(403, 'Seuls les evenements publics crees dans un groupe public peuvent etre partages');
  }

  const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  const url = encodeURIComponent(`${baseUrl}/api/events/${event._id}`);
  const text = encodeURIComponent(`${event.name} - ${event.location}`);

  res.json({
    data: {
      event: event._id,
      url: decodeURIComponent(url),
      links: {
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
        twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
        linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
        whatsapp: `https://wa.me/?text=${text}%20${url}`
      }
    }
  });
});
