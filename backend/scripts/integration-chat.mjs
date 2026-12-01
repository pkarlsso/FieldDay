import mongoose from 'mongoose';
import { getConfig } from '../src/config.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import Media from '../src/models/Media.js';
import AuthSession from '../src/models/AuthSession.js';
import * as authSessions from '../src/utils/authSession.js';

const endpoint = `http://localhost:${getConfig().port}/graphql`;
const tag = `chat-integration-${Date.now()}`;
let users = [];
let session;
let conversationId;
let tokens = new Map();

async function graphql(query, variables, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ query, variables }) });
  const body = await response.json();
  if (body.errors) throw new Error(body.errors.map((error) => error.message).join('; '));
  return body.data;
}

async function expectError(query, variables, token, expected) {
  try {
    await graphql(query, variables, token);
    throw new Error(`Expected error containing: ${expected}`);
  } catch (error) {
    if (!error.message.includes(expected)) throw error;
  }
}

const conversationsQuery = 'query { getConversations { id } }';
const sendMutation = 'mutation($conversationId:ID!,$body:String!,$imageId:ID,$clientMessageId:String!){sendMessage(conversationId:$conversationId,body:$body,imageId:$imageId,clientMessageId:$clientMessageId){id body image sender{id}}}';
const messagesQuery = 'query($conversationId:ID!){getConversationMessages(conversationId:$conversationId){messages{id body image sender{id}}}}';
const highlightMutation = 'mutation($messageId:ID!){toggleMessageHighlight(messageId:$messageId){id highlighted}}';
const uploadImageMutation = 'mutation($conversationId:ID!,$image:String!){uploadChatImage(conversationId:$conversationId,image:$image){id}}';
const tinyJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAqf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/Aaf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/Aaf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Ar//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IV//2gAMAwEAAgADAAAAEP/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8QH//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8QH//EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAT8QH//Z';

try {
  await mongoose.connect(getConfig().mongoUri);
  users = await User.create([
    { name: 'Chat Host', email: `${tag}-host@example.test` },
    { name: 'Chat Guest', email: `${tag}-guest@example.test` },
    { name: 'Chat Outsider', email: `${tag}-outsider@example.test` }
  ]);
  session = await Session.create({
    // Keep this fixture in the future so the test remains valid once the
    // post-session chat retention rule is enabled.
    sport: 'Pickleball', date: '2035-10-01', time: '22:00', startsAt: new Date('2035-10-01T22:00:00.000Z'),
    location: 'Integration court', locationPoint: { type: 'Point', coordinates: [-86, 40] },
    host: users[0]._id, participants: [users[0]._id, users[1]._id], maxParticipants: 4, status: 'upcoming'
  });
  tokens = new Map(await Promise.all(users.map(async (user) => [String(user._id), await authSessions.createAuthSession(user._id)])));

  await expectError(conversationsQuery, {}, null, 'You must be signed in');
  const listed = await graphql(conversationsQuery, {}, tokens.get(String(users[0]._id)));
  if (listed.getConversations.length !== 1) throw new Error('session conversation was not created');
  conversationId = listed.getConversations[0].id;

  const first = await graphql(sendMutation, { conversationId, body: 'Ready to play?', clientMessageId: 'retry-1' }, tokens.get(String(users[0]._id)));
  const retry = await graphql(sendMutation, { conversationId, body: 'Different body must not replace this', clientMessageId: 'retry-1' }, tokens.get(String(users[0]._id)));
  if (first.sendMessage.id !== retry.sendMessage.id) throw new Error('message retry was not idempotent');
  const highlighted = await graphql(highlightMutation, { messageId: first.sendMessage.id }, tokens.get(String(users[0]._id)));
  if (!highlighted.toggleMessageHighlight.highlighted) throw new Error('participant could not highlight a message');
  await expectError(highlightMutation, { messageId: first.sendMessage.id }, tokens.get(String(users[2]._id)), 'cannot access');
  await expectError(uploadImageMutation, { conversationId, image: tinyJpeg }, tokens.get(String(users[2]._id)), 'cannot access');
  const uploaded = await graphql(uploadImageMutation, { conversationId, image: tinyJpeg }, tokens.get(String(users[0]._id)));
  const imageMessage = await graphql(sendMutation, { conversationId, body: '', imageId: uploaded.uploadChatImage.id, clientMessageId: 'image-1' }, tokens.get(String(users[0]._id)));
  if (!imageMessage.sendMessage.image?.startsWith('data:image/jpeg')) throw new Error('sent chat image was not returned');
  await expectError(sendMutation, { conversationId, body: 'Unauthorized', clientMessageId: 'outsider-1' }, tokens.get(String(users[2]._id)), 'cannot access');

  await Session.updateOne({ _id: session._id }, { $addToSet: { participants: users[2]._id } });
  const lateJoinerHistory = await graphql(messagesQuery, { conversationId }, tokens.get(String(users[2]._id)));
  if (lateJoinerHistory.getConversationMessages.messages.length !== 2 || !lateJoinerHistory.getConversationMessages.messages.some(({ image }) => image?.startsWith('data:image/jpeg'))) throw new Error('late joiner could not read chat image history');
  await graphql(sendMutation, { conversationId, body: 'I just joined', clientMessageId: 'late-joiner-1' }, tokens.get(String(users[2]._id)));

  await Session.updateOne({ _id: session._id }, { $pull: { participants: users[1]._id } });
  await expectError(sendMutation, { conversationId, body: 'I left', clientMessageId: 'former-1' }, tokens.get(String(users[1]._id)), 'no longer send');
  const history = await graphql(messagesQuery, { conversationId }, tokens.get(String(users[1]._id)));
  if (history.getConversationMessages.messages.length !== 3) throw new Error('former participant lost read access');
  // #359: a session chat leaves the chat list once you leave the session.
  const formerList = await graphql(conversationsQuery, {}, tokens.get(String(users[1]._id)));
  if (formerList.getConversations.some(({ id }) => id === conversationId)) throw new Error('a left session chat is still listed');
  const stillIn = await graphql(conversationsQuery, {}, tokens.get(String(users[0]._id)));
  if (!stillIn.getConversations.some(({ id }) => id === conversationId)) throw new Error('current players lost the session chat');

  // Session participants can coordinate for two days after play ends, then
  // retain read-only history instead of silently losing the conversation.
  await Session.updateOne({ _id: session._id }, { $set: { endsAt: new Date(Date.now() - (49 * 60 * 60 * 1000)) } });
  await expectError(sendMutation, { conversationId, body: 'Too late', clientMessageId: 'expired-1' }, tokens.get(String(users[0]._id)), 'no longer send');
  const archived = await graphql(messagesQuery, { conversationId }, tokens.get(String(users[0]._id)));
  if (archived.getConversationMessages.messages.length !== 3) throw new Error('expired session chat did not preserve history');

  process.stdout.write('Integration chat test passed: authorization -> persistence -> retry -> two-day read-only archive\n');
} finally {
  if (conversationId) await Message.deleteMany({ conversation: conversationId });
  if (users.length) await Media.deleteMany({ owner: { $in: users.map(({ _id }) => _id) } });
  if (session) await Session.deleteOne({ _id: session._id });
  if (conversationId) await Conversation.deleteOne({ _id: conversationId });
  if (users.length) {
    await AuthSession.deleteMany({ user: { $in: users.map(({ _id }) => _id) } });
    await User.deleteMany({ _id: { $in: users.map(({ _id }) => _id) } });
  }
  await mongoose.disconnect();
}
