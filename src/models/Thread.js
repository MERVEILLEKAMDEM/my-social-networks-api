const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const threadSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Le titre du fil est obligatoire'], trim: true },
    group: { type: ObjectId, ref: 'Group', default: null },
    event: { type: ObjectId, ref: 'Event', default: null },
    createdBy: { type: ObjectId, ref: 'User', required: [true, 'Le createur est obligatoire'] }
  },
  { timestamps: true, versionKey: false }
);

// Un fil est lie a un groupe OU a un evenement, jamais les deux
threadSchema.pre('validate', function checkParent(next) {
  const hasGroup = !!this.group;
  const hasEvent = !!this.event;
  if (hasGroup === hasEvent) {
    this.invalidate('group', 'Un fil de discussion doit etre lie a un groupe OU a un evenement (pas les deux)');
  }
  next();
});

threadSchema.index({ group: 1 });
threadSchema.index({ event: 1 });

module.exports = mongoose.model('Thread', threadSchema);
