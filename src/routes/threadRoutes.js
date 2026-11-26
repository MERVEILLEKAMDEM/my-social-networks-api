const express = require('express');
const threads = require('../controllers/threadController');
const messages = require('../controllers/messageController');

const router = express.Router();

// Fils de discussion
router.post('/threads', threads.createThread);
router.route('/groups/:groupId/threads').get(threads.getThreads).post(threads.createThread);
router.route('/events/:eventId/threads').get(threads.getThreads).post(threads.createThread);
router.route('/threads/:id').get(threads.getThread).patch(threads.updateThread).delete(threads.deleteThread);

// Messages
router.route('/threads/:threadId/messages').get(messages.getMessages).post(messages.createMessage);
router.route('/messages/:id').get(messages.getMessage).patch(messages.updateMessage).delete(messages.deleteMessage);

// Commentaires des messages
router.route('/messages/:id/comments').get(messages.comments.getComments).post(messages.comments.addComment);
router
  .route('/messages/:id/comments/:commentId')
  .patch(messages.comments.updateComment)
  .delete(messages.comments.deleteComment);

module.exports = router;
