const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const albumSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    name: { type: String, required: [true, "Le nom de l'album est obligatoire"], trim: true },
    description: { type: String, trim: true, default: '' },
    createdBy: { type: ObjectId, ref: 'User', required: [true, 'Le createur est obligatoire'] }
  },
  { timestamps: true, versionKey: false }
);

albumSchema.index({ event: 1 });

module.exports = mongoose.model('Album', albumSchema);
