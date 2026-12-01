import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Text is optional only when the server has attached a checked chat image.
  // Resolver validation still rejects a message with neither text nor image.
  body: { type: String, maxlength: 2000, default: '' },
  // A checked image stored by FieldDay. Never accept a client-provided URL.
  image: { type: mongoose.Schema.Types.ObjectId, ref: 'Media', default: null },
  clientMessageId: { type: String, required: true, maxlength: 100 },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  highlightedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now }
});

messageSchema.index({ conversation: 1, createdAt: -1, _id: -1 });
messageSchema.index({ conversation: 1, clientMessageId: 1 }, { unique: true });

export default mongoose.model('Message', messageSchema);
