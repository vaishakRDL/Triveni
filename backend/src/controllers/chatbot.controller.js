const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const chatbotService = require('../services/chatbot.service');

const suggestions = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: chatbotService.getSuggestions(req.user) });
});

const ask = asyncHandler(async (req, res) => {
  const { question, history } = req.body;
  const result = await chatbotService.ask({ question, history, user: req.user });
  success(res, { message: 'OK', data: result });
});

module.exports = { suggestions, ask };
