const Thread = require('../models/Thread');
const Group = require('../models/Group');
const Event = require('../models/Event');
const Message = require('../models/Message');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { paginate } = require('../utils/helpers');
const {
  findOr404,
  requireUserId,
  getThreadParent,
  isParentMember,
  requireCanPost
} = require('../services/access');
const { deleteThreads } = require('../services/cascade');

// Le contenu d'un groupe prive/secret ou d'un evenement prive est reserve aux membres
const requireCanRead = (parent, viewer) => {
  const isPublic = parent.type === 'group' ? parent.doc.type === 'public' : parent.doc.visibility === 'public';
  if (isPublic) return;
  if (!viewer || !isParentMember(parent, viewer)) {
    throw new AppError(403, 'Ce fil de discussion est reserve aux membres (parametre ?viewer=)');
  }
};

exports.requireCanRead = requireCanRead;

// POST /api/threads  { title, group | event, createdBy }
// POST /api/groups/:groupId/threads  et  POST /api/events/:eventId/threads
exports.createThread = asyncHandler(async (req, res) => {
  const groupId = req.params.groupId || req.body.group;
  const eventId = req.params.eventId || req.body.event;

  if ((groupId && eventId) || (!groupId && !eventId)) {
    throw new AppError(400, 'Un fil de discussion doit etre lie a un groupe OU a un evenement (pas les deux)');
  }
  const createdBy = requireUserId(req.body.createdBy, 'createdBy');

  const parent = groupId
    ? { type: 'group', doc: await findOr404(Group, groupId, 'Groupe') }
    : { type: 'event', doc: await findOr404(Event, eventId, 'Evenement') };
  requireCanPost(parent, createdBy);

  const thread = await Thread.create({
    title: req.body.title,
    group: groupId || null,
    event: eventId || null,
    createdBy
  });
  res.status(201).json({ data: thread });
});

// GET /api/groups/:groupId/threads  et  GET /api/events/:eventId/threads
exports.getThreads = asyncHandler(async (req, res) => {
  let parent;
  let filter;
  if (req.params.groupId) {
    parent = { type: 'group', doc: await findOr404(Group, req.params.groupId, 'Groupe') };
    filter = { group: parent.doc._id };
  } else {
    parent = { type: 'event', doc: await findOr404(Event, req.params.eventId, 'Evenement') };
    filter = { event: parent.doc._id };
  }
  requireCanRead(parent, req.query.viewer);

  res.json(
    await paginate(Thread, filter, req, {
      populate: { path: 'createdBy', select: 'firstName lastName' }
    })
  );
});

// GET /api/threads/:id
exports.getThread = asyncHandler(async (req, res) => {
  const thread = await findOr404(Thread, req.params.id, 'Fil de discussion');
  const parent = await getThreadParent(thread);
  requireCanRead(parent, req.query.viewer);

  const messagesCount = await Message.countDocuments({ thread: thread._id });
  await thread.populate({ path: 'createdBy', select: 'firstName lastName' });
  res.json({ data: { ...thread.toJSON(), messagesCount } });
});

// PATCH /api/threads/:id  { title }
exports.updateThread = asyncHandler(async (req, res) => {
  const thread = await findOr404(Thread, req.params.id, 'Fil de discussion');
  if (req.body.title !== undefined) thread.title = req.body.title;
  await thread.save();
  res.json({ data: thread });
});

// DELETE /api/threads/:id  (supprime aussi les messages)
exports.deleteThread = asyncHandler(async (req, res) => {
  const thread = await findOr404(Thread, req.params.id, 'Fil de discussion');
  await deleteThreads({ _id: thread._id });
  res.status(204).send();
});
