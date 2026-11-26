const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { findOr404, requireUserId, requireCanComment } = require('../services/access');

// Meme logique de commentaires pour les messages et pour les photos.
// getContext(doc) doit renvoyer { type: 'group' | 'event', doc } pour verifier les droits.
const makeCommentController = ({ Model, label, getContext }) => {
  const findComment = (doc, commentId) => {
    const comment = doc.comments.id(commentId);
    if (!comment) throw new AppError(404, 'Commentaire introuvable');
    return comment;
  };

  return {
    // POST /:id/comments  { author, content }
    addComment: asyncHandler(async (req, res) => {
      const doc = await findOr404(Model, req.params.id, label);
      const author = requireUserId(req.body.author, 'author');
      requireCanComment(await getContext(doc), author);

      doc.comments.push({ author, content: req.body.content });
      await doc.save();
      const comment = doc.comments[doc.comments.length - 1];
      await doc.populate({ path: 'comments.author', select: 'firstName lastName avatar' });
      res.status(201).json({ data: doc.comments.id(comment._id) });
    }),

    // GET /:id/comments
    getComments: asyncHandler(async (req, res) => {
      const doc = await findOr404(Model, req.params.id, label);
      await doc.populate({ path: 'comments.author', select: 'firstName lastName avatar' });
      res.json({ data: doc.comments, total: doc.comments.length });
    }),

    // PATCH /:id/comments/:commentId  { content }
    updateComment: asyncHandler(async (req, res) => {
      const doc = await findOr404(Model, req.params.id, label);
      const comment = findComment(doc, req.params.commentId);
      if (req.body.content !== undefined) comment.content = req.body.content;
      await doc.save();
      res.json({ data: comment });
    }),

    // DELETE /:id/comments/:commentId
    deleteComment: asyncHandler(async (req, res) => {
      const doc = await findOr404(Model, req.params.id, label);
      findComment(doc, req.params.commentId).deleteOne();
      await doc.save();
      res.status(204).send();
    })
  };
};

module.exports = makeCommentController;
