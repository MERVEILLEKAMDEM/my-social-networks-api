// Suppressions en cascade pour ne pas laisser de donnees orphelines
const Thread = require('../models/Thread');
const Message = require('../models/Message');
const Album = require('../models/Album');
const Photo = require('../models/Photo');
const Poll = require('../models/Poll');
const PollResponse = require('../models/PollResponse');
const TicketType = require('../models/TicketType');
const Ticket = require('../models/Ticket');
const ShoppingItem = require('../models/ShoppingItem');
const Carpool = require('../models/Carpool');
const Event = require('../models/Event');

const deleteThreads = async (filter) => {
  const threads = await Thread.find(filter).select('_id');
  const ids = threads.map((t) => t._id);
  await Message.deleteMany({ thread: { $in: ids } });
  await Thread.deleteMany({ _id: { $in: ids } });
};

const deleteAlbums = async (filter) => {
  const albums = await Album.find(filter).select('_id');
  const ids = albums.map((a) => a._id);
  await Photo.deleteMany({ album: { $in: ids } });
  await Album.deleteMany({ _id: { $in: ids } });
};

const deletePolls = async (filter) => {
  const polls = await Poll.find(filter).select('_id');
  const ids = polls.map((p) => p._id);
  await PollResponse.deleteMany({ poll: { $in: ids } });
  await Poll.deleteMany({ _id: { $in: ids } });
};

const deleteEventData = async (eventId) => {
  await Promise.all([
    deleteThreads({ event: eventId }),
    deleteAlbums({ event: eventId }),
    deletePolls({ event: eventId }),
    TicketType.deleteMany({ event: eventId }),
    Ticket.deleteMany({ event: eventId }),
    ShoppingItem.deleteMany({ event: eventId }),
    Carpool.deleteMany({ event: eventId })
  ]);
};

const deleteGroupData = async (groupId) => {
  await deleteThreads({ group: groupId });
  // Les evenements du groupe sont conserves mais ne sont plus rattaches au groupe
  await Event.updateMany({ group: groupId }, { $set: { group: null } });
};

module.exports = { deleteThreads, deleteAlbums, deletePolls, deleteEventData, deleteGroupData };
