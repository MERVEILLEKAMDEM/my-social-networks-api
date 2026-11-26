const Thread = require('../models/Thread');
const Message = require('../models/Message');
const asyncHandler = require('../utils/asyncHandler');
const { paginate } = require('../utils/helpers');
const { findOr404, requireUserId, getThreadParent, requireCanPost } = require('../services/access');
const { requireCanRead } = require('./threadController');
const makeCommentController = require('./commentController');

const AUTHOR = { path: 'author', select: 'firstName lastName avatar' };
const COMMENT_AUTHOR = { path: 'comments.author', select: 'firstName lastName avatar' };

// POST /api/threads/:threadId/messages  { author, content }
exports.createMessage = asyncHandler(async (req, res) => {
  const thread = await findOr404(Thread, req.params.threadId, 'Fil de discussion');
  const author = requireUserId(req.body.author, 'author');
  const parent = await getThreadParent(thread);
  requireCanPost(parent, author);

  const message = await Message.create({ thread: thread._id, author, content: req.body.content });
  await message.populate(AUTHOR);
  res.status(201).json({ data: message });
});

// GET /api/threads/:threadId/messages
exports.getMessages = asyncHandler(async (req, res) => {
  const thread = await findOr404(Thread, req.params.threadId, 'Fil de discussion');
  const parent = await getThreadParent(thread);
  requireCanRead(parent, req.query.viewer);

  res.json(
    await paginate(Message, { thread: thread._id }, req, {
      sort: { createdAt: 1 },
      populate: [AUTHOR, COMMENT_AUTHOR]
    })
  );
});

// GET /api/messages/:id
exports.getMessage = asyncHandler(async (req, res) => {
  const message = await findOr404(Message, req.params.id, 'Message');
  await message.populate([AUTHOR, COMMENT_AUTHOR]);
  res.json({ data: message });
});

// PATCH /api/messages/:id  { content }
exports.updateMessage = asyncHandler(async (req, res) => {
  const message = await findOr404(Message, req.params.id, 'Message');
  if (req.body.content !== undefined) message.content = req.body.content;
  await message.save();
  await message.populate(AUTHOR);
  res.json({ data: message });
});

// DELETE /api/messages/:id
exports.deleteMessage = asyncHandler(async (req, res) => {
  const message = await findOr404(Message, req.params.id, 'Message');
  await message.deleteOne();
  res.status(204).send();
});

// Commentaires : tout membre du groupe / participant de l'evenement peut commenter
const getMessageContext = async (message) => {
  const thread = await findOr404(Thread, message.thread, 'Fil de discussion');
  return getThreadParent(thread);
};

exports.comments = makeCommentController({ Model: Message, label: 'Message', getContext: getMessageContext });
