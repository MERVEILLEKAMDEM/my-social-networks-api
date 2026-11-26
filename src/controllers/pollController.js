const Poll = require('../models/Poll');
const PollResponse = require('../models/PollResponse');
const Event = require('../models/Event');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { paginate, toId } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventOrganizer, requireEventMember } = require('../services/access');
const { deletePolls } = require('../services/cascade');

// Verifie que les reponses sont coherentes avec le sondage :
// une et une seule reponse par question, et l'option doit appartenir a la question
const validateAnswers = (poll, answers) => {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new AppError(400, "Le champ 'answers' doit etre un tableau non vide");
  }

  const answered = new Set();
  answers.forEach((answer) => {
    const question = poll.questions.id(answer && answer.question);
    if (!question) throw new AppError(400, `Question inconnue : ${answer && answer.question}`);
    if (answered.has(toId(question._id))) {
      throw new AppError(400, `Une seule reponse est autorisee pour la question "${question.label}"`);
    }
    if (!question.options.id(answer.option)) {
      throw new AppError(400, `Reponse invalide pour la question "${question.label}"`);
    }
    answered.add(toId(question._id));
  });

  const missing = poll.questions.filter((q) => !answered.has(toId(q._id)));
  if (missing.length) {
    throw new AppError(
      400,
      'Il faut repondre a toutes les questions du sondage',
      missing.map((q) => ({ question: q._id, label: q.label }))
    );
  }

  return answers.map((a) => ({ question: a.question, option: a.option }));
};

// POST /api/events/:eventId/polls  { createdBy, title, questions: [{ label, options: [{ label }] }] }
exports.createPoll = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  const createdBy = requireUserId(req.body.createdBy, 'createdBy');
  requireEventOrganizer(event, createdBy);

  const poll = await Poll.create({
    event: event._id,
    createdBy,
    title: req.body.title,
    questions: req.body.questions
  });
  res.status(201).json({ data: poll });
});

// GET /api/events/:eventId/polls
exports.getPolls = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  res.json(await paginate(Poll, { event: event._id }, req));
});

// GET /api/polls/:id
exports.getPoll = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  const responsesCount = await PollResponse.countDocuments({ poll: poll._id });
  res.json({ data: { ...poll.toJSON(), responsesCount } });
});

// PATCH /api/polls/:id  { title, questions }
exports.updatePoll = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  if (req.body.title !== undefined) poll.title = req.body.title;
  if (req.body.questions !== undefined) {
    // On ne modifie pas les questions si des participants ont deja repondu
    if (await PollResponse.exists({ poll: poll._id })) {
      throw new AppError(409, 'Impossible de modifier les questions : le sondage a deja des reponses');
    }
    poll.questions = req.body.questions;
  }
  await poll.save();
  res.json({ data: poll });
});

// DELETE /api/polls/:id
exports.deletePoll = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  await deletePolls({ _id: poll._id });
  res.status(204).send();
});

// POST /api/polls/:id/responses  { user, answers: [{ question, option }] }
exports.submitResponse = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  const event = await findOr404(Event, poll.event, 'Evenement');
  const user = requireUserId(req.body.user, 'user');
  requireEventMember(event, user);

  if (await PollResponse.exists({ poll: poll._id, user })) {
    throw new AppError(409, 'Cet utilisateur a deja repondu a ce sondage');
  }
  const answers = validateAnswers(poll, req.body.answers);
  const response = await PollResponse.create({ poll: poll._id, user, answers });
  res.status(201).json({ data: response });
});

// GET /api/polls/:id/responses
exports.getResponses = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  res.json(
    await paginate(PollResponse, { poll: poll._id }, req, {
      populate: { path: 'user', select: 'firstName lastName' }
    })
  );
});

// PUT /api/poll-responses/:id  { answers }
exports.updateResponse = asyncHandler(async (req, res) => {
  const response = await findOr404(PollResponse, req.params.id, 'Reponse');
  const poll = await findOr404(Poll, response.poll, 'Sondage');
  response.answers = validateAnswers(poll, req.body.answers);
  await response.save();
  res.json({ data: response });
});

// DELETE /api/poll-responses/:id
exports.deleteResponse = asyncHandler(async (req, res) => {
  const response = await findOr404(PollResponse, req.params.id, 'Reponse');
  await response.deleteOne();
  res.status(204).send();
});

// GET /api/polls/:id/results  -> nombre de votes par reponse
exports.getResults = asyncHandler(async (req, res) => {
  const poll = await findOr404(Poll, req.params.id, 'Sondage');
  const responses = await PollResponse.find({ poll: poll._id });

  const counts = {};
  responses.forEach((r) => {
    r.answers.forEach((a) => {
      const key = toId(a.option);
      counts[key] = (counts[key] || 0) + 1;
    });
  });

  const total = responses.length;
  const questions = poll.questions.map((q) => ({
    _id: q._id,
    label: q.label,
    options: q.options.map((o) => {
      const votes = counts[toId(o._id)] || 0;
      return {
        _id: o._id,
        label: o.label,
        votes,
        percentage: total ? Math.round((votes / total) * 1000) / 10 : 0
      };
    })
  }));

  res.json({ data: { poll: poll._id, title: poll.title, totalResponses: total, questions } });
});
