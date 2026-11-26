const mongoose = require('mongoose');
const commentSchema = require('./Comment');

const { ObjectId } = mongoose.Schema.Types;

const messageSchema = new mongoose.Schema(
  {
    thread: { type: ObjectId, ref: 'Thread', required: true },
    author: { type: ObjectId, ref: 'User', required: [true, "L'auteur est obligatoire"] },
    content: {
      type: String,
      required: [true, 'Le contenu du message est obligatoire'],
      trim: true,
      maxlength: [5000, 'Un message ne doit pas depasser 5000 caracteres']
    },
    comments: [commentSchema]
  },
  { timestamps: true, versionKey: false }
);

messageSchema.index({ thread: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
