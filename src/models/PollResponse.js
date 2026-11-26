const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const answerSchema = new mongoose.Schema(
  {
    question: { type: ObjectId, required: [true, 'La question est obligatoire'] },
    option: { type: ObjectId, required: [true, 'La reponse choisie est obligatoire'] }
  },
  { _id: false }
);

const pollResponseSchema = new mongoose.Schema(
  {
    poll: { type: ObjectId, ref: 'Poll', required: true },
    user: { type: ObjectId, ref: 'User', required: [true, "L'utilisateur est obligatoire"] },
    answers: [answerSchema]
  },
  { timestamps: true, versionKey: false }
);

// Un participant ne repond qu'une seule fois a un sondage
pollResponseSchema.index({ poll: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('PollResponse', pollResponseSchema);
