const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { includesId, uniqueIds } = require('../utils/helpers');
const User = require('../models/User');
const Group = require('../models/Group');
const Event = require('../models/Event');

// Recupere un document ou renvoie une 404
const findOr404 = async (Model, id, label) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, `Identifiant invalide : ${id}`);
  }
  const doc = await Model.findById(id);
  if (!doc) throw new AppError(404, `${label} introuvable`);
  return doc;
};

// Verifie qu'un id utilisateur est fourni et valide
const requireUserId = (value, field) => {
  if (!value) throw new AppError(400, `Le champ '${field}' est obligatoire`);
  if (!mongoose.isValidObjectId(value)) throw new AppError(400, `Le champ '${field}' doit etre un identifiant valide`);
  return String(value);
};

// Verifie que tous les utilisateurs existent
const assertUsersExist = async (ids) => {
  const list = uniqueIds(ids);
  if (list.length === 0) return list;
  const invalid = list.filter((id) => !mongoose.isValidObjectId(id));
  if (invalid.length) throw new AppError(400, 'Identifiant(s) utilisateur invalide(s)', invalid);

  const count = await User.countDocuments({ _id: { $in: list } });
  if (count !== list.length) throw new AppError(404, 'Un ou plusieurs utilisateurs sont introuvables');
  return list;
};

// ---- Evenements ----
const isEventOrganizer = (event, userId) => includesId(event.organizers, userId);
const isEventMember = (event, userId) =>
  isEventOrganizer(event, userId) || includesId(event.participants, userId);

const requireEventOrganizer = (event, userId) => {
  if (!isEventOrganizer(event, userId)) {
    throw new AppError(403, "Seul un organisateur de l'evenement peut effectuer cette action");
  }
};

const requireEventMember = (event, userId) => {
  if (!isEventMember(event, userId)) {
    throw new AppError(403, "L'utilisateur doit etre participant ou organisateur de l'evenement");
  }
};

// ---- Groupes ----
const isGroupAdmin = (group, userId) => includesId(group.admins, userId);
const isGroupMember = (group, userId) => isGroupAdmin(group, userId) || includesId(group.members, userId);

const requireGroupAdmin = (group, userId) => {
  if (!isGroupAdmin(group, userId)) {
    throw new AppError(403, 'Seul un administrateur du groupe peut effectuer cette action');
  }
};

// ---- Fils de discussion ----
// Retourne le groupe ou l'evenement auquel le fil est rattache
const getThreadParent = async (thread) => {
  if (thread.group) {
    const group = await Group.findById(thread.group);
    if (!group) throw new AppError(404, 'Groupe du fil introuvable');
    return { type: 'group', doc: group };
  }
  const event = await Event.findById(thread.event);
  if (!event) throw new AppError(404, 'Evenement du fil introuvable');
  return { type: 'event', doc: event };
};

const isParentMember = (parent, userId) =>
  parent.type === 'group' ? isGroupMember(parent.doc, userId) : isEventMember(parent.doc, userId);

// Peut publier un message dans le fil ?
const requireCanPost = (parent, userId) => {
  if (parent.type === 'group') {
    const group = parent.doc;
    if (isGroupAdmin(group, userId)) return;
    if (!isGroupMember(group, userId)) throw new AppError(403, "L'utilisateur n'est pas membre du groupe");
    if (!group.allowMemberPosts) {
      throw new AppError(403, 'Les membres ne sont pas autorises a publier dans ce groupe');
    }
    return;
  }
  requireEventMember(parent.doc, userId);
};

// Peut commenter un message ? (tout membre / participant)
const requireCanComment = (parent, userId) => {
  if (!isParentMember(parent, userId)) {
    throw new AppError(
      403,
      parent.type === 'group'
        ? "L'utilisateur doit etre membre du groupe pour commenter"
        : "L'utilisateur doit etre participant de l'evenement pour commenter"
    );
  }
};

module.exports = {
  findOr404,
  requireUserId,
  assertUsersExist,
  isEventOrganizer,
  isEventMember,
  requireEventOrganizer,
  requireEventMember,
  isGroupAdmin,
  isGroupMember,
  requireGroupAdmin,
  getThreadParent,
  isParentMember,
  requireCanPost,
  requireCanComment
};
