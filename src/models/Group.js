const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Le nom du groupe est obligatoire'], trim: true },
    description: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true },
    coverPhoto: { type: String, trim: true },
    type: {
      type: String,
      enum: { values: ['public', 'private', 'secret'], message: 'Le type doit etre public, private ou secret' },
      default: 'public'
    },
    allowMemberPosts: { type: Boolean, default: true },
    allowMemberEvents: { type: Boolean, default: false },
    admins: {
      type: [{ type: ObjectId, ref: 'User' }],
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1,
        message: 'Un groupe doit avoir au moins un administrateur'
      }
    },
    members: {
      type: [{ type: ObjectId, ref: 'User' }],
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1,
        message: 'Un groupe doit avoir au moins un membre'
      }
    }
  },
  { timestamps: true, versionKey: false }
);

// Un administrateur est forcement membre du groupe
groupSchema.pre('validate', function addAdminsToMembers(next) {
  const members = (this.members || []).map(String);
  (this.admins || []).forEach((adminId) => {
    if (!members.includes(String(adminId))) {
      this.members.push(adminId);
      members.push(String(adminId));
    }
  });
  next();
});

groupSchema.index({ members: 1 });

module.exports = mongoose.model('Group', groupSchema);
