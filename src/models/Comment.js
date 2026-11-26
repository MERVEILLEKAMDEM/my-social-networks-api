const mongoose = require('mongoose');

// Sous-document utilise pour les commentaires des messages et des photos
const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: [true, "L'auteur est obligatoire"] },
    content: {
      type: String,
      required: [true, 'Le contenu du commentaire est obligatoire'],
      trim: true,
      maxlength: [1000, 'Un commentaire ne doit pas depasser 1000 caracteres']
    }
  },
  { timestamps: true, versionKey: false }
);

module.exports = commentSchema;
