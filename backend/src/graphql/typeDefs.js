const typeDefs = `#graphql
  type User {
    id: ID!
    name: String!
    email: String!
    bio: String
    hometown: String
    # An image URI ready for <Image source={{ uri }}>, or '' when unset.
    profilePicture: String
    sports: [String]
    sportSkills: [SportSkill!]!
    skillLevel: Float
    availability: [Availability!]!
    socialRating: Float
    totalRatings: Int
    universityEmailVerified: Boolean!
    universityEmailVerifiedAt: String
    # The signed-in user's student-evidence state. It never exposes an ID
    # image, OCR text, card number, or university email address.
    studentVerificationStatus: String
    studentVerificationVerifiedAt: String
    # A public badge only after the verified .edu + student-card name match.
    # No university email, card image, OCR text, or verification date is public.
    studentVerified: Boolean!
    friends: [User]
    # When the user's cooldown ends (FR-8): their social rating dropped below 2,
    # so they can't create or join sessions until then. Only the signed-in user
    # sees their own; null for everyone else and when there is no cooldown.
    cooldownUntil: String
    # True once the first-run setup has everything it needs.
    profileComplete: Boolean!
    # What first-run setup still needs: any of "name", "sports" and
    # "availability". Empty when profileComplete is true. A photo is optional.
    profileSetupMissing: [String!]!
  }

  enum Weekday {
    MON
    TUE
    WED
    THU
    FRI
    SAT
    SUN
  }

  enum DayPeriod {
    MORNING
    AFTERNOON
    EVENING
  }

  # The parts of one weekday the user is usually free to play.
  type Availability {
    day: Weekday!
    periods: [DayPeriod!]!
  }

  input AvailabilityInput {
    day: Weekday!
    periods: [DayPeriod!]!
  }

  type PublicUser {
    id: ID!
    name: String!
    bio: String
    hometown: String
    profilePicture: String
    sports: [String]
    sportSkills: [SportSkill!]!
    socialRating: Float
    totalRatings: Int
    # Public yes/no badge for completed student verification only.
    studentVerified: Boolean!
  }

  type FriendRequest {
    id: ID!
    requester: PublicUser!
    recipient: PublicUser!
    status: String!
    createdAt: String!
    updatedAt: String!
  }

  type SportSkill {
    sport: String!
    skillLevel: Float!
  }

  input SportSkillInput {
    sport: String!
    skillLevel: Int!
  }

  input UpdateProfileInput {
    name: String
    bio: String
    hometown: String
    # An id from uploadProfilePhoto, or '' to remove the photo.
    profilePhotoId: ID
    sportSkills: [SportSkillInput!]
    # Replaces the whole weekly schedule. Days with no periods are dropped.
    availability: [AvailabilityInput!]
  }

  type UploadedMedia {
    id: ID!
    contentType: String!
  }

  type StudentVerificationResult {
    success: Boolean!
    status: String!
    message: String!
  }

  enum SessionVisibility {
    # Anyone can find and join it.
    PUBLIC
    # Only the host's friends can find and join it.
    FRIENDS
    # Only people the host invited can find and join it.
    INVITE_ONLY
    STUDENT_ONLY
  }

  type Session {
    id: ID!
    sport: String!
    date: String!
    time: String!
    startsAt: String!
    # Older sessions without a stored end are given startsAt + 2 hours.
    endsAt: String!
    location: String!
    venueDetail: String
    locationPoint: GeoPoint!
    skillRange: String
    # 1 beginner, 2 intermediate, 3 advanced. Null on older sessions.
    skillLevel: Int
    tags: [String!]!
    distanceMiles: Float
    maxParticipants: Int
    participants: [User]
    host: User
    visibility: SessionVisibility!
    # Who the host invited. Only the host sees this list; everyone else gets [].
    invitees: [User!]!
    # "upcoming", "in_progress" (started, not ended), "completed" (ended),
    # "invalid" or "cancelled". "invalid" means not going ahead (fewer than 2
    # players, or a fullOnly session that isn't full, 5 minutes before the start)
    # and lasts until the planned end, after which the session
    # reads "cancelled" with invalidReason set. "cancelled" with no
    # invalidReason was cancelled by the host. Apart from a host cancel it is
    # derived from the clock, so sessions end without anyone marking them.
    status: String
    cancelledAt: String
    rated: Boolean
    createdAt: String
    # When the session ended. Null until then.
    completedAt: String
    # Last moment to answer "who didn't show up?". Null until the session ends,
    # and for sessions that didn't go ahead.
    noShowDeadline: String
    # "Only show up if the session is full": unless every spot is taken by
    # joinClosesAt, the session doesn't go ahead.
    fullOnly: Boolean!
    # Last moment to join: startsAt for a regular session with 2+ players,
    # otherwise 5 minutes before startsAt (when a session with only the host, or
    # a fullOnly session that isn't full, is called off).
    joinClosesAt: String!
    # 5 minutes before startsAt. After this the host can't edit or cancel the
    # session and players can't leave it.
    changesFreezeAt: String!
    # Why the session didn't go ahead (status "invalid", or "cancelled" once
    # its end has passed), else null.
    invalidReason: String
    checkInRequired: Boolean! @deprecated(reason: "Check-in was removed. Always false.")
    checkInClosesAt: String @deprecated(reason: "Check-in was removed. Always null.")
    checkInRadiusMeters: Int @deprecated(reason: "Check-in was removed. Always null.")
    myCheckIn: String @deprecated(reason: "Check-in was removed. Always null.")
    attendance: [Attendance!]!
    # The signed-in user's own no-show answer, or null if they haven't given one.
    myNoShowReport: NoShowReport
    # Whether the signed-in user may rate this session, and why not if not.
    ratingEligibility: RatingEligibility!
  }

  enum AttendanceStatus {
    SHOWED_UP
    NO_SHOW
    # No longer returned: check-in was removed.
    PENDING
  }

  # One row per participant. NO_SHOW once most of the other players who
  # answered the no-show check said this player didn't come.
  type Attendance {
    user: User!
    status: AttendanceStatus!
    # How many other players reported this player as a no-show.
    noShowReports: Int!
    checkedInAt: String @deprecated(reason: "Check-in was removed. Always null.")
  }

  type NoShowReport {
    noShows: [ID!]!
    reportedAt: String!
  }

  type RatingEligibility {
    eligible: Boolean!
    reason: String
  }

  # The signed-in user's sessions, split for the Home and My Sessions screens.
  # hosted and joined hold sessions that haven't ended; completed holds ended ones.
  type MySessions {
    hosted: [Session!]!
    joined: [Session!]!
    completed: [Session!]!
  }

  # A profile-based recommendation with a transparent score and explanation.
  type RecommendedSession {
    session: Session!
    score: Float!
    reasons: [String!]!
  }

  type GeoPoint {
    type: String!
    coordinates: [Float!]!
  }

  input LocationPointInput {
    longitude: Float!
    latitude: Float!
  }

  input ViewportBoundsInput {
    north: Float!
    south: Float!
    east: Float!
    west: Float!
  }

  input SessionDiscoveryFilterInput {
    origin: LocationPointInput
    maxDistanceMiles: Float
    viewportBounds: ViewportBoundsInput
    sports: [String!]
    minSkillLevel: Float
    maxSkillLevel: Float
    startsAfter: String
    startsBefore: String
    minOpenSpots: Int
    tags: [String!]
  }

  input CreateSessionInput {
    sport: String!
    startsAt: String!
    # Optional: defaults to 2 hours after startsAt. At most 24 hours after it.
    endsAt: String
    location: String!
    venueDetail: String
    locationPoint: LocationPointInput!
    # Ignored: the server derives the stored range from skillLevel. Kept so
    # older app builds that still send them are not rejected.
    skillRange: String
    skillMin: Float
    skillMax: Float
    # Required: 1 beginner, 2 intermediate, 3 advanced.
    skillLevel: Int
    tags: [String!]
    # Required: total players including the host.
    maxParticipants: Int
    # "Only show up if the session is full". Defaults to false.
    fullOnly: Boolean
    # Defaults to PUBLIC.
    visibility: SessionVisibility
    # People to invite. Only allowed for INVITE_ONLY sessions.
    inviteeIds: [ID!]
  }

  # Only the fields sent are changed. Moving only startsAt keeps the session's
  # length. location and locationPoint must be sent together.
  input EditSessionInput {
    startsAt: String
    endsAt: String
    location: String
    venueDetail: String
    locationPoint: LocationPointInput
    # Never below the number of players who have already joined.
    maxParticipants: Int
    fullOnly: Boolean
  }

  type RatingResult {
    success: Boolean!
    message: String
    avgRatingGiven: Float
    friendRequestsSent: Int
    updatedUsers: [User]
  }

  input RatingInput {
    userId: ID!
    rating: Int!
    addFriend: Boolean
  }

  # A stored rating. The rater is deliberately not exposed, so the ratings a
  # player receives stay anonymous.
  type Rating {
    id: ID!
    session: ID!
    ratee: ID!
    value: Int!
    createdAt: String!
  }

  type ChatParticipant {
    id: ID!
    name: String!
    profilePicture: String
  }

  type Message {
    id: ID!
    conversationId: ID!
    sender: ChatParticipant!
    body: String!
    image: String
    createdAt: String!
    mine: Boolean!
    read: Boolean!
    highlighted: Boolean!
  }

  type Conversation {
    id: ID!
    kind: String!
    sessionId: ID
    # The session a session chat belongs to. Null for direct messages.
    session: Session
    name: String!
    participants: [ChatParticipant!]!
    messages: [Message!]!
    unreadCount: Int!
    lastMessageAt: String
    # Direct chats are always writable. Session chats are read-only 48 hours
    # after the session ends, while remaining available as an archive.
    canSend: Boolean!
    sendUntil: String
  }

  type MessagePage {
    messages: [Message!]!
    nextCursor: String
  }

  type NotificationTarget {
    version: Int!
    screen: String!
    params: String!
  }

  type Notification {
    id: ID!
    type: String!
    category: String!
    title: String!
    body: String!
    target: NotificationTarget!
    readAt: String
    createdAt: String!
  }

  type NotificationPreferences {
    session: Boolean!
    friends: Boolean!
    ratings: Boolean!
    chat: Boolean!
  }

  type NotificationDevice {
    id: ID!
    platform: String!
    enabled: Boolean!
    lastSeenAt: String!
  }

  type EmailCheckResult {
    exists: Boolean!
    message: String
  }

  type AuthResult {
    success: Boolean!
    message: String
    userId: ID
    requiresTwoFactor: Boolean
    token: String
  }

  # Operations that act for a user take who they are from the signed-in
  # request (the "Authorization: Bearer <token>" header), never from an
  # argument, and fail with code UNAUTHENTICATED when nobody is signed in.
  type Query {
    # The signed-in user, or null when signed out.
    me: User
    getUser(id: ID!): User
    # Fails with "Session not found" for sessions the caller can't see.
    getSession(id: ID!): Session
    # Only returns sessions the caller is allowed to see.
    getSessions(status: String, filter: SessionDiscoveryFilterInput): [Session]
    # Ranked upcoming sessions based on the signed-in user's profile and location.
    recommendedSessions(origin: LocationPointInput, maxDistanceMiles: Float = 50, limit: Int = 10, timeZone: String): [RecommendedSession!]!
    # Ended sessions the signed-in user still has to rate.
    getCompletedSessions: [Session]
    getMySessions: MySessions!
    getFriends(userId: ID!): [User]
    findUserById(id: ID!): PublicUser
    searchUsersByName(name: String!): [PublicUser!]!
    getMyFriendRequests(status: String): [FriendRequest!]!
    getFriendCandidates: [PublicUser!]!
    checkEmailExists(email: String!): EmailCheckResult!
    getRatingsForUser(userId: ID!): [Rating!]!
    getConversations: [Conversation!]!
    getConversation(conversationId: ID!): Conversation!
    getConversationMessages(conversationId: ID!, cursor: String, limit: Int): MessagePage!
    getNotifications(limit: Int = 30, before: String): [Notification!]!
    getUnreadNotificationCount: Int!
    getNotificationPreferences: NotificationPreferences!
    getNotificationDevices: [NotificationDevice!]!
    # The ratings the signed-in user gave in a session.
    getRatingsBySession(sessionId: ID!): [Rating!]!
  }

  # createSession and joinSession fail with code ACCOUNT_COOLDOWN (and the end
  # time in extensions.cooldownUntil) while the user is in a cooldown.
  # Changes to a session's roster are announced over Socket.IO; see
  # doc/realtime.md.
  type Mutation {
    # Records an authenticated, visible session opening as an opaque Gorse
    # read signal. The client never sends raw map-click coordinates.
    recordSessionOpen(sessionId: ID!): Boolean!
    # The signed-in user becomes the host and first participant.
    createSession(input: CreateSessionInput!): Session
    # Fails if you host the session, already joined, it is full, joining has
    # closed (see Session.joinClosesAt), or you are not allowed to see it.
    joinSession(sessionId: ID!): Session
    # Only before the session starts. The host can't leave.
    leaveSession(sessionId: ID!): Session
    # Host only, before the session ends. For INVITE_ONLY sessions.
    inviteToSession(sessionId: ID!, userIds: [ID!]!): Session!
    # Host only. Stops the person finding or joining the session; if they
    # already joined, they keep their spot.
    uninviteFromSession(sessionId: ID!, userId: ID!): Session!
    # Host only, until changesFreezeAt (5 minutes before the start). A new
    # start must also be at least 5 minutes away.
    editSession(sessionId: ID!, input: EditSessionInput!): Session!
    # Host only, until changesFreezeAt. Cancelled sessions leave discovery and
    # can't be joined.
    cancelSession(sessionId: ID!): Session!
    # Always fails: check-in was removed. Kept for older app builds.
    checkInToSession(sessionId: ID!, latitude: Float!, longitude: Float!): Session!
    # Participants only, after the session ends and before noShowDeadline.
    # Pass an empty list if everyone showed up. Can be changed until you rate.
    reportNoShows(sessionId: ID!, noShowUserIds: [ID!]!): Session!
    sendFriendRequest(recipientId: ID!): FriendRequest!
    acceptFriendRequest(requestId: ID!): FriendRequest!
    declineFriendRequest(requestId: ID!): FriendRequest!
    submitRatings(sessionId: ID!, ratings: [RatingInput!]!): RatingResult
    # Only with someone you have played a session with.
    addFriend(friendId: ID!): User
    signUp(email: String!, password: String!): AuthResult!
    login(email: String!, password: String!): AuthResult!
    resendTwoFactorCode(email: String!): AuthResult!
    verifyTwoFactorCode(email: String!, code: String!): AuthResult!
    requestUniversityEmailVerification(email: String!): AuthResult!
    verifyUniversityEmail(code: String!): AuthResult!
    # Processes the image in memory only. FieldDay stores the resulting status
    # and timestamp, never the image, OCR text, or card number.
    submitStudentIdVerification(image: String!, consent: Boolean!): StudentVerificationResult!
    requestPasswordReset(email: String!): AuthResult!
    resetPassword(email: String!, code: String!, newPassword: String!): AuthResult!
    googleSignIn(idToken: String!): AuthResult!
    restoreSession(token: String!): AuthResult!
    logout(token: String!): AuthResult!
    # Stores a photo for the signed-in user and returns its id for
    # updateProfile(input: { profilePhotoId }). Takes a JPEG, PNG or WebP data
    # URI of at most 150 KB. Uploads that are never saved are deleted after a day.
    uploadProfilePhoto(image: String!): UploadedMedia!
    # Uploads a JPEG, PNG, or WebP image for one forthcoming chat message.
    # The upload expires after a day unless sendMessage attaches it.
    uploadChatImage(conversationId: ID!, image: String!): UploadedMedia!
    updateProfile(input: UpdateProfileInput!): User!
    getOrCreateDirectConversation(friendId: ID!): Conversation!
    sendMessage(conversationId: ID!, body: String!, imageId: ID, clientMessageId: String!): Message!
    toggleMessageHighlight(messageId: ID!): Message!
    markConversationRead(conversationId: ID!): Boolean!
    markNotificationRead(id: ID!): Notification!
    markAllNotificationsRead: Int!
    registerNotificationDevice(token: String!, platform: String!): NotificationDevice!
    unregisterNotificationDevice(token: String!): Boolean!
    updateNotificationPreferences(session: Boolean, friends: Boolean, ratings: Boolean, chat: Boolean): NotificationPreferences!
  }
`;

export default typeDefs;
