const mongoose = require('mongoose');
const commentSchema = require('./Comment');

const { ObjectId } = mongoose.Schema.Types;

const photoSchema = new mongoose.Schema(
  {
    album: { type: ObjectId, ref: 'Album', required: true },
    author: { type: ObjectId, ref: 'User', required: [true, "L'auteur est obligatoire"] },
    url: { type: String, required: [true, "L'url de la photo est obligatoire"], trim: true },
    caption: { type: String, trim: true, default: '' },
    comments: [commentSchema]
  },
  { timestamps: true, versionKey: false }
);

photoSchema.index({ album: 1 });

module.exports = mongoose.model('Photo', photoSchema);
