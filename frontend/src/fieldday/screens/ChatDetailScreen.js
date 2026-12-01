import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Avatar, Card, IconButton, NotificationButton, ScreenHeader, SportIcon, StatusBadge } from '../components/ui';
import { formatSessionRange, playersLabel, sessionTitle, skillLabel } from '../sessionInfo';
import { colors } from '../theme';
import { graphql } from '../../api';
import { getAuthToken } from '../../authToken';
import { API_URL, CURRENT_USER_ID } from '../../config';
import { GET_CONVERSATION, GET_CONVERSATION_MESSAGES, MARK_CONVERSATION_READ, SEND_MESSAGE, TOGGLE_MESSAGE_HIGHLIGHT, UPLOAD_CHAT_IMAGE } from '../../graphql/queries';
import { io } from 'socket.io-client';

// The sender's own socket also receives each message, often before the
// sendMessage response, so messages are merged by id rather than appended.
function addMessage(current, conversationId, message) {
  const messages = current?.messages || [];
  if (messages.some((existing) => existing.id === message.id)) return current;
  return { ...(current || { id: conversationId, name: 'Chat' }), messages: [...messages, message] };
}

const statusBadges = {
  upcoming: { label: 'Upcoming', icon: 'calendar-outline', color: colors.purple },
  in_progress: { label: 'Happening now', icon: 'play-circle-outline', color: colors.gold },
  completed: { label: 'Ended', icon: 'checkmark-done', color: colors.green },
  cancelled: { label: 'Cancelled', icon: 'close-circle-outline', color: colors.coral },
  invalid: { label: 'Not happening', icon: 'remove-circle-outline', color: colors.coral },
};

// Session chats show which session they belong to (tap to open it); direct
// messages show the friend.
function ConversationSummary({ conversation, navigation }) {
  const { session } = conversation;
  if (!session) {
    const friend = conversation.participants?.find((participant) => participant.id !== CURRENT_USER_ID);
    return (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.purpleSoft }}>
        <Avatar name={conversation.name} uri={friend?.profilePicture} color={colors.purple} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.ink, fontWeight: '900' }}>{conversation.name}</Text>
          <Text style={{ color: colors.muted, marginTop: 3 }}>Direct message</Text>
        </View>
      </Card>
    );
  }
  return (
    <TouchableOpacity activeOpacity={0.88} onPress={() => navigation.navigate('SessionDetails', { sessionId: session.id })}>
      <Card style={{ gap: 10, backgroundColor: colors.purpleSoft }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <SportIcon sport={session.sport} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontWeight: '900' }}>{sessionTitle(session)}</Text>
            <Text style={{ color: colors.muted, marginTop: 3 }}>{formatSessionRange(session.startsAt, session.endsAt)}</Text>
            <Text style={{ color: colors.text, marginTop: 2 }}>{playersLabel(session)} • {skillLabel(session)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color={colors.purple} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <StatusBadge {...(statusBadges[session.status] || statusBadges.upcoming)} />
        </View>
      </Card>
    </TouchableOpacity>
  );
}

export default function ChatDetailScreen({ route, navigation }) {
  const scrollRef = useRef(null);
  const conversationId = route.params?.conversationId;
  const [conversation, setConversation] = useState(null);
  const [draft, setDraft] = useState('');
  const [draftImage, setDraftImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Keep the newest message in view when the keyboard opens and the list
  // shrinks. The home-indicator inset is only needed while it is closed.
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const shown = Keyboard.addListener(showEvent, () => {
      setKeyboardOpen(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    });
    const hidden = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  const loadMessages = useCallback(() => {
    if (!conversationId) return undefined;
    let active = true;
    setLoading(true);
    Promise.all([
      graphql(GET_CONVERSATION, { conversationId }),
      graphql(GET_CONVERSATION_MESSAGES, { conversationId, limit: 50 })
    ])
      .then(([conversationData, messageData]) => {
        if (!active) return;
        setConversation({ ...conversationData.getConversation, messages: messageData.getConversationMessages.messages });
        return graphql(MARK_CONVERSATION_READ, { conversationId });
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [conversationId]);

  useFocusEffect(useCallback(() => loadMessages(), [loadMessages]));

  useFocusEffect(useCallback(() => {
    if (!conversationId) return undefined;
    const socketUrl = API_URL.replace(/\/graphql$/, '');
    const socket = io(socketUrl, { auth: { token: getAuthToken() }, transports: ['websocket', 'polling'] });
    socket.on('connect', () => socket.emit('joinConversation', conversationId));
    socket.on('message', (message) => {
      if (message.conversationId !== conversationId) return;
      const mine = message.sender?.id === CURRENT_USER_ID;
      setConversation((current) => addMessage(current, conversationId, { ...message, mine }));
      if (!mine) graphql(MARK_CONVERSATION_READ, { conversationId }).catch(() => {});
    });
    return () => socket.disconnect();
  }, [conversationId]));

  const chooseImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo access to attach an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled) return;
    try {
      const context = ImageManipulator.manipulate(result.assets[0].uri);
      context.resize({ width: Math.min(result.assets[0].width || 960, 960) });
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({ compress: 0.65, format: SaveFormat.JPEG, base64: true });
      setDraftImage(`data:image/jpeg;base64,${saved.base64}`);
    } catch {
      setError('Could not prepare that image. Try a different photo.');
    }
  };

  const send = async () => {
    if ((!draft.trim() && !draftImage) || sending || !conversationId) return;
    setSending(true);
    setError('');
    try {
      const imageId = draftImage
        ? (await graphql(UPLOAD_CHAT_IMAGE, { conversationId, image: draftImage })).uploadChatImage.id
        : null;
      const data = await graphql(SEND_MESSAGE, {
        conversationId,
        body: draft,
        imageId,
        clientMessageId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
      setConversation((current) => addMessage(current, conversationId, data.sendMessage));
      setDraft('');
      setDraftImage(null);
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setSending(false);
    }
  };

  const toggleHighlight = async (message) => {
    try {
      const data = await graphql(TOGGLE_MESSAGE_HIGHLIGHT, { messageId: message.id });
      setConversation((current) => ({ ...current, messages: current.messages.map((item) => item.id === message.id ? data.toggleMessageHighlight : item) }));
    } catch (highlightError) {
      setError(highlightError.message);
    }
  };

  return (
    // The composer is a normal child below the message list (not absolutely
    // positioned), so the padding KeyboardAvoidingView adds lifts it above the
    // keyboard on both platforms (#362). Android is edge-to-edge, where the
    // window no longer resizes for the keyboard, so it needs padding too.
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.page }} behavior="padding">
      <ScreenHeader
        title={conversation?.session ? `${conversation.session.sport} chat` : (conversation?.name || 'Chat')}
        left={<IconButton icon="chevron-back" onPress={() => navigation.goBack()} />}
        right={<NotificationButton onPress={() => navigation.navigate('Notifications')} />}
      />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ padding: 18, paddingBottom: 12, gap: 12 }}
      >
        {loading ? <ActivityIndicator color={colors.purple} /> : null}
        {error ? <Text style={{ color: colors.coral }}>{error}</Text> : null}
        {conversation ? <ConversationSummary conversation={conversation} navigation={navigation} /> : null}

        {(conversation?.messages || []).map((message) => (
          <View
            key={message.id}
            style={{
              alignSelf: message.mine ? 'flex-end' : 'flex-start',
              maxWidth: '84%',
              backgroundColor: message.mine ? colors.purple : colors.card,
              borderWidth: message.mine ? 0 : 1,
              borderColor: colors.line,
              borderRadius: 18,
              borderCurve: 'continuous',
              paddingHorizontal: 14,
              paddingVertical: 11,
            }}
          >
            <TouchableOpacity accessibilityLabel={message.highlighted ? 'Remove highlight' : 'Highlight message'} onPress={() => toggleHighlight(message)} style={{ alignSelf: 'flex-end', marginBottom: 4 }}>
              <Ionicons name={message.highlighted ? 'bookmark' : 'bookmark-outline'} size={17} color={message.mine ? colors.card : colors.purple} />
            </TouchableOpacity>
            {message.mine ? (
              <Text style={{ color: colors.card, fontWeight: '900', marginBottom: 4 }}>You</Text>
            ) : (
              <Text
                accessibilityRole="button"
                accessibilityLabel={`View ${message.sender.name}'s profile`}
                onPress={() => navigation.navigate('UserProfile', { userId: message.sender.id })}
                style={{ color: colors.purpleDark, fontWeight: '900', marginBottom: 4 }}
              >
                {message.sender.name}
              </Text>
            )}
            <Text style={{ color: message.mine ? colors.card : colors.text, lineHeight: 20 }}>{message.body}</Text>
            {message.image ? <Image source={{ uri: message.image }} resizeMode="cover" style={{ width: 220, height: 220, borderRadius: 12, marginTop: message.body ? 8 : 0 }} accessibilityLabel="Shared chat image" /> : null}
          </View>
        ))}
      </ScrollView>

      {conversation?.canSend !== false ? <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 12),
          borderTopWidth: 1,
          borderTopColor: colors.line,
          backgroundColor: colors.page,
        }}
      >
        {draftImage ? (
          <View style={{ position: 'absolute', left: 18, right: 18, bottom: keyboardOpen ? 68 : Math.max(insets.bottom, 12) + 58, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 12, padding: 6 }}>
            <Image source={{ uri: draftImage }} style={{ width: 44, height: 44, borderRadius: 8 }} />
            <Text style={{ color: colors.text, flex: 1, fontWeight: '700' }}>Image ready to send</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove attached image" onPress={() => setDraftImage(null)}><Ionicons name="close-circle" size={24} color={colors.coral} /></TouchableOpacity>
          </View>
        ) : null}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Attach image" disabled={sending} onPress={chooseImage} style={{ width: 38, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="image-outline" size={23} color={colors.purple} />
        </TouchableOpacity>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={conversation?.kind === 'direct' ? `Message ${conversation.name.split(' ')[0]}...` : 'Message the group...'}
          placeholderTextColor={colors.muted}
          multiline
          maxLength={2000}
          style={{
            flex: 1,
            maxHeight: 120,
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: 18,
            borderCurve: 'continuous',
            paddingHorizontal: 14,
            paddingVertical: 13,
            color: colors.ink,
            backgroundColor: colors.card,
          }}
        />
        <TouchableOpacity disabled={sending} onPress={send} style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="send" size={19} color={colors.card} />
        </TouchableOpacity>
      </View> : <View style={{ padding: 18, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.page }}><Text style={{ color: colors.muted, textAlign: 'center' }}>This session chat is now read-only. Messages stayed available for two days after the session.</Text></View>}
    </KeyboardAvoidingView>
  );
}
