import axiosClient from './axiosClient';

export const getChatbotSuggestions = () => axiosClient.get('/chatbot/suggestions').then((r) => r.data.data);

// AI answers can take several seconds, longer than the default 30s timeout allows for on a slow link.
export const askChatbot = (question, history) =>
  axiosClient.post('/chatbot/ask', { question, history }, { timeout: 90000 }).then((r) => r.data.data);
