const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, required: [true, 'La rue est obligatoire'], trim: true },
    zipCode: { type: String, required: [true, 'Le code postal est obligatoire'], trim: true },
    city: { type: String, required: [true, 'La ville est obligatoire'], trim: true },
    country: { type: String, required: [true, 'Le pays est obligatoire'], trim: true }
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    ticketType: { type: ObjectId, ref: 'TicketType', required: [true, 'Le type de billet est obligatoire'] },
    // L'acheteur peut etre une personne exterieure (pas forcement un utilisateur)
    buyer: {
      firstName: { type: String, required: [true, 'Le prenom est obligatoire'], trim: true },
      lastName: { type: String, required: [true, 'Le nom est obligatoire'], trim: true },
      email: {
        type: String,
        required: [true, "L'email est obligatoire"],
        lowercase: true,
        trim: true,
        match: [/^\S+@\S+\.\S+$/, 'Email invalide']
      },
      address: { type: addressSchema, required: [true, "L'adresse complete est obligatoire"] }
    },
    purchaseDate: { type: Date, default: Date.now }
  },
  { timestamps: true, versionKey: false }
);

// Une personne ne peut obtenir qu'un seul billet par evenement
ticketSchema.index({ event: 1, 'buyer.email': 1 }, { unique: true });

module.exports = mongoose.model('Ticket', ticketSchema);
