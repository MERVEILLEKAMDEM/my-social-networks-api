// Garde uniquement les champs autorises d'un objet (evite qu'on modifie des champs proteges)
const pick = (obj, keys) => {
  const result = {};
  keys.forEach((key) => {
    if (obj && obj[key] !== undefined) result[key] = obj[key];
  });
  return result;
};

const toId = (value) => String(value && value._id ? value._id : value);

const includesId = (list, id) => (list || []).some((item) => toId(item) === toId(id));

// Supprime les doublons d'une liste d'ids
const uniqueIds = (list) => [...new Set((list || []).map(toId))];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Pagination simple : ?page=1&limit=20
const paginate = async (Model, filter, req, options = {}) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

  let query = Model.find(filter)
    .sort(options.sort || { createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (options.populate) query = query.populate(options.populate);

  const [data, total] = await Promise.all([query, Model.countDocuments(filter)]);

  return {
    data,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };
};

module.exports = { pick, toId, includesId, uniqueIds, escapeRegex, paginate };
