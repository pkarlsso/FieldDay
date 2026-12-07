import { ActivityIndicator, Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Avatar, Card, HeaderActionRow, IconButton, NotificationButton, PrimaryButton, ScreenHeader, SportIcon, StudentBadge } from '../components/ui';
import { colors } from '../theme';
import { useCurrentUserWithReload } from '../useCurrentUser';
import { graphql } from '../../api';
import { describeSteps, formatAvailability } from '../profileSetup';
import { endSession } from '../../session';

function ProfileStat({ value, label, color, icon }) {
  return (
    <View style={{ flex: 1, minHeight: 84, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: `${color}12`, borderRadius: 16, paddingHorizontal: 4 }}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={{ color, fontSize: 20, fontWeight: '900' }}>{value}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '800', textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const [user, reloadUser] = useCurrentUserWithReload();
  const [universityEmail, setUniversityEmail] = useState('');
  const [universityCode, setUniversityCode] = useState('');
  const [universityCodeSent, setUniversityCodeSent] = useState(false);
  const [universityBusy, setUniversityBusy] = useState(false);
  const [studentEvidenceBusy, setStudentEvidenceBusy] = useState(false);
  const [studentStatusExpanded, setStudentStatusExpanded] = useState(true);

  const handleLogout = async () => {
    await endSession();
    // Reset the parent stack so the back button can't return to a signed-in screen.
    navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const requestUniversityCode = async () => {
    const email = universityEmail.trim();
    if (!email) {
      Alert.alert('Enter your university email', 'Use the .edu email address issued by your school.');
      return;
    }
    setUniversityBusy(true);
    try {
      const data = await graphql(`
        mutation RequestUniversityEmailVerification($email: String!) {
          requestUniversityEmailVerification(email: $email) { success message }
        }
      `, { email });
      const result = data.requestUniversityEmailVerification;
      if (!result.success) throw new Error(result.message);
      setUniversityCodeSent(true);
      Alert.alert('Check your university inbox', result.message);
    } catch (error) {
      Alert.alert('Could not send a code', error.message);
    } finally {
      setUniversityBusy(false);
    }
  };

  const verifyUniversityCode = async () => {
    if (!universityCode.trim()) {
      Alert.alert('Enter the code', 'Use the verification code we sent to your university email.');
      return;
    }
    setUniversityBusy(true);
    try {
      const data = await graphql(`
        mutation VerifyUniversityEmail($code: String!) {
          verifyUniversityEmail(code: $code) { success message }
        }
      `, { code: universityCode.trim() });
      const result = data.verifyUniversityEmail;
      if (!result.success) throw new Error(result.message);
      setUniversityCode('');
      setUniversityCodeSent(false);
      reloadUser();
      Alert.alert('University email verified', result.message);
    } catch (error) {
      Alert.alert('Could not verify code', error.message);
    } finally {
      setUniversityBusy(false);
    }
  };

  const chooseStudentId = async () => {
    setStudentEvidenceBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new Error('Allow photo access to choose a student-ID image.');
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        selectionLimit: 1
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (!asset?.uri) throw new Error('Could not read that image. Try a different student-card image.');
      // iPhones commonly return HEIC. Re-encoding to JPEG also gives the
      // backend a single, validated input type without retaining the source.
      const editor = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1600) {
        editor.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
      }
      const image = await editor.renderAsync();
      let encoded = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
      if (encoded.base64?.length > 280_000) {
        encoded = await image.saveAsync({ compress: 0.5, format: SaveFormat.JPEG, base64: true });
      }
      if (encoded.base64?.length > 280_000) throw new Error('This image is too large. Crop it to the card and try again.');
      if (!encoded.base64) throw new Error('Could not prepare that image. Try a clearer student-card image.');
      const data = await graphql(`
        mutation SubmitStudentIdVerification($image: String!, $consent: Boolean!) {
          submitStudentIdVerification(image: $image, consent: $consent) { success status message }
        }
      `, { image: `data:image/jpeg;base64,${encoded.base64}`, consent: true });
      const result = data.submitStudentIdVerification;
      reloadUser();
      Alert.alert(result.success ? 'Student status confirmed' : 'Student-ID scan needs review', result.message);
    } catch (error) {
      Alert.alert('Could not read that student ID', error.message);
    } finally {
      setStudentEvidenceBusy(false);
    }
  };

  const header = (
    <ScreenHeader
      title="Profile"
      right={
        <HeaderActionRow>
          <NotificationButton onPress={() => navigation.navigate('Notifications')} />
          <IconButton icon="people-outline" onPress={() => navigation.navigate('Friends')} />
          <IconButton icon="settings-outline" onPress={() => navigation.navigate('Settings')} />
        </HeaderActionRow>
      }
    />
  );

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.page }}>
        {header}
        <ActivityIndicator size="large" color={colors.purple} style={{ marginTop: 40 }} />
      </View>
    );
  }

  const sportSkills = user.sportSkills || [];
  const friends = user.friends || [];
  const availability = formatAvailability(user.availability);
  const studentVerified = Boolean(user.studentVerified || user.studentVerificationStatus === 'EMAIL_AND_CARD_MATCHED');
  const statusLabel = studentVerified
    ? 'Verified student'
    : user.universityEmailVerified
      ? 'Finish verification'
      : 'Optional verification';

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120, gap: 16 }}>
        {!user.profileComplete ? (
          <Card style={{ backgroundColor: colors.goldSoft, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="alert-circle-outline" size={20} color={colors.ink} />
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '900' }}>Profile setup incomplete</Text>
            </View>
            <Text style={{ color: colors.text, lineHeight: 20 }}>
              Add {describeSteps(user.profileSetupMissing)} so other players know who they are meeting.
            </Text>
            <PrimaryButton label="Finish setup" icon="create-outline" onPress={() => navigation.navigate('EditProfile')} />
          </Card>
        ) : null}

        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <Avatar name={user.name} uri={user.profilePicture} color={colors.purple} size={86} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 }}>
            <Text style={{ color: colors.ink, fontSize: 25, fontWeight: '900' }}>{user.name}</Text>
            {studentVerified ? <StudentBadge compact /> : null}
          </View>
          {user.hometown ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Ionicons name="location-outline" size={15} color={colors.muted} />
              <Text style={{ color: colors.muted, fontWeight: '700' }}>{user.hometown}</Text>
            </View>
          ) : null}
          {user.bio ? (
            <Text style={{ color: colors.muted, marginTop: 6, textAlign: 'center', lineHeight: 20 }}>{user.bio}</Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignSelf: 'stretch', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 18, paddingTop: 16 }}>
            <ProfileStat value={user.socialRating > 0 ? user.socialRating.toFixed(1) : 'New'} label="Weighted rating" color={colors.purple} icon="star-outline" />
            <ProfileStat value={user.totalRatings || 0} label="Ratings" color={colors.green} icon="chatbubble-ellipses-outline" />
            <ProfileStat value={sportSkills.length} label="Sports" color={colors.blue} icon="football-outline" />
          </View>
          <View style={{ alignSelf: 'stretch', marginTop: 18 }}>
            <PrimaryButton label="Edit Profile" icon="create-outline" variant="secondary" onPress={() => navigation.navigate('EditProfile')} />
          </View>
        </Card>

        <Card style={{ gap: 12, borderColor: studentVerified ? colors.green : colors.line, borderWidth: studentVerified ? 1.5 : 1 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${studentStatusExpanded ? 'Collapse' : 'Expand'} student status`}
            onPress={() => setStudentStatusExpanded((expanded) => !expanded)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: studentVerified ? `${colors.green}18` : colors.purpleSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={studentVerified ? 'school' : 'school-outline'} size={22} color={studentVerified ? colors.green : colors.purple} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '900' }}>Student status</Text>
              <Text style={{ color: studentVerified ? colors.green : colors.muted, marginTop: 2, fontWeight: '800' }}>{statusLabel}</Text>
            </View>
            {studentVerified ? <StudentBadge compact /> : null}
            <Ionicons name={studentStatusExpanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
          </TouchableOpacity>

          {studentStatusExpanded ? (
            <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
              {studentVerified ? (
                <Text style={{ color: colors.text, lineHeight: 20 }}>
                  Your university inbox and student-card name matched. Your profile now carries the verified-student badge; FieldDay keeps the outcome, not your card image or its text.
                </Text>
              ) : !user.universityEmailVerified ? (
                <>
                  <Text style={{ color: colors.muted, lineHeight: 20 }}>
                    Verify a .edu inbox, then choose a student ID to unlock the verified-student badge and student-only sessions. This is optional and checks email ownership plus a name match—not enrollment status.
                  </Text>
                  <TextInput
                    value={universityEmail}
                    onChangeText={setUniversityEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="you@school.edu"
                    placeholderTextColor={colors.muted}
                    editable={!universityBusy}
                    accessibilityLabel="University email address"
                    style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: colors.ink, backgroundColor: colors.page }}
                  />
                  <PrimaryButton label={universityCodeSent ? 'Send a new code' : 'Send verification code'} icon="mail-outline" disabled={universityBusy} onPress={requestUniversityCode} />
                  {universityCodeSent ? (
                    <>
                      <TextInput
                        value={universityCode}
                        onChangeText={setUniversityCode}
                        keyboardType="number-pad"
                        maxLength={6}
                        placeholder="6-digit code"
                        placeholderTextColor={colors.muted}
                        editable={!universityBusy}
                        accessibilityLabel="University email verification code"
                        style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: colors.ink, backgroundColor: colors.page }}
                      />
                      <PrimaryButton label="Verify code" icon="checkmark-circle-outline" variant="secondary" disabled={universityBusy} onPress={verifyUniversityCode} />
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={{ color: colors.text, lineHeight: 20 }}>Your university email is verified. Finish with a clear image of your student card to confirm the name matches your profile.</Text>
                  <Text style={{ color: colors.muted, lineHeight: 20 }}>FieldDay reads the image in memory and immediately discards the image and recognized text. We keep only the result.</Text>
                  <PrimaryButton label={studentEvidenceBusy ? 'Reading student ID…' : 'I consent — choose student ID'} icon="card-outline" disabled={studentEvidenceBusy} onPress={chooseStudentId} />
                </>
              )}
            </View>
          ) : null}
        </Card>

        <Card>
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '900', marginBottom: 12 }}>Sports preferences</Text>
          {sportSkills.length === 0 ? (
            <Text style={{ color: colors.muted, lineHeight: 20 }}>No sports yet. Add some from Edit Profile.</Text>
          ) : null}
          <View style={{ gap: 10 }}>
            {sportSkills.map(({ sport, skillLevel }) => (
              <View key={sport} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.purpleSoft, borderRadius: 16, padding: 12 }}>
                <SportIcon sport={sport} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: '900' }}>{sport}</Text>
                  <Text style={{ color: colors.muted, marginTop: 2 }}>Skill level {Math.round(skillLevel)} of 5</Text>
                </View>
              </View>
            ))}
          </View>
        </Card>

        <Card>
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '900', marginBottom: 12 }}>Usually free</Text>
          {availability.length === 0 ? (
            <Text style={{ color: colors.muted, lineHeight: 20 }}>No availability yet. Add it from Edit Profile.</Text>
          ) : (
            <View style={{ gap: 6 }}>
              {availability.map((line) => (
                <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="time-outline" size={16} color={colors.purple} />
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{line}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card>
          {/* Friends has no tab of its own since #363; requests and search open from here. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8 }}>
            <Text style={{ color: colors.ink, fontSize: 20, fontWeight: '900' }}>
              Friends{friends.length > 0 ? ` (${friends.length})` : ''}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('Friends')}>
              <Text style={{ color: colors.purple, fontWeight: '900' }}>Find & requests</Text>
            </TouchableOpacity>
          </View>
          {friends.length === 0 ? (
            <Text style={{ color: colors.muted, lineHeight: 20 }}>No friends yet. Rate a session to add the people you played with, or search for someone you know.</Text>
          ) : null}
          {friends.map((friend, index) => (
            <TouchableOpacity
              key={friend.id}
              accessibilityRole="button"
              accessibilityLabel={`View ${friend.name}'s profile`}
              onPress={() => navigation.navigate('UserProfile', { userId: friend.id })}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.line }}
            >
              <Avatar name={friend.name} uri={friend.profilePicture} color={colors.green} size={42} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Text style={{ color: colors.ink, fontWeight: '900' }}>{friend.name}</Text>
                  {friend.studentVerified ? <StudentBadge compact /> : null}
                </View>
                {friend.sports?.length ? <Text style={{ color: colors.muted, marginTop: 2 }}>{friend.sports.join(', ')}</Text> : null}
              </View>
              {friend.socialRating > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Ionicons name="star" size={14} color={colors.gold} />
                  <Text style={{ color: colors.gold, fontWeight: '900' }}>{friend.socialRating.toFixed(1)}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          ))}
        </Card>

        <PrimaryButton label="Log Out" icon="log-out-outline" variant="destructive" onPress={handleLogout} />
      </ScrollView>
    </View>
  );
}
