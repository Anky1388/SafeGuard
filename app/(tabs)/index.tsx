import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Platform, Linking, ImageBackground, Dimensions } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Shield, AlertCircle, MapPin, Users as UsersIcon } from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';

interface Profile {
  full_name: string;
  is_tracking_enabled: boolean;
  emergency_message: string;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sosLoading, setSosLoading] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [emergencyContactsCount, setEmergencyContactsCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadData();
      }
    }, [user])
  );

  const loadData = async () => {
    setLoading(true);
    await Promise.all([loadProfile(), loadEmergencyContactsCount()]);
    setLoading(false);
  };

  const loadProfile = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const loadEmergencyContactsCount = async () => {
    if (!user) return;
    try {
      const { count, error } = await supabase
        .from('emergency_contacts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      if (error) throw error;
      setEmergencyContactsCount(count || 0);
    } catch (error) {
      console.error('Error loading contacts count:', error);
    }
  };

  const toggleTracking = async () => {
    if (emergencyContactsCount === 0) {
      const msg = 'Please add emergency contacts before enabling location tracking.';
      if (isWeb) alert(msg);
      else Alert.alert('No Contacts', msg);
      return;
    }

    setTrackingLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const msg = 'Location permission is required for tracking.';
        if (isWeb) alert(msg);
        else Alert.alert('Permission Denied', msg);
        setTrackingLoading(false);
        return;
      }

      const newStatus = !profile?.is_tracking_enabled;

      const { error } = await supabase
        .from('profiles')
        .update({ is_tracking_enabled: newStatus })
        .eq('id', user?.id);

      if (error) throw error;

      if (newStatus) {
        const location = await Location.getCurrentPositionAsync({});
        await supabase.from('location_tracking').insert({
          user_id: user?.id,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy,
          is_active: true,
        });
      }

      setProfile(profile ? { ...profile, is_tracking_enabled: newStatus } : null);
    } catch (error: any) {
      if (isWeb) alert(error.message);
      else Alert.alert('Error', error.message);
    } finally {
      setTrackingLoading(false);
    }
  };

  const triggerSOS = async () => {
    if (emergencyContactsCount === 0) {
      const msg = 'Please add emergency contacts first.';
      if (isWeb) alert(msg);
      else Alert.alert('No Contacts', msg);
      return;
    }

    if (isWeb) {
      if (window.confirm('Trigger SOS via WhatsApp?')) {
        sendSOSAlert();
      }
    } else {
      Alert.alert(
        'Trigger SOS Alert',
        'Send automatic SMS to ALL contacts and open WhatsApp?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'SEND SOS', style: 'destructive', onPress: sendSOSAlert },
        ]
      );
    }
  };

  const sendSOSAlert = async () => {
    setSosLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const msg = 'Location permission is required.';
        if (isWeb) alert(msg);
        else Alert.alert('Permission Denied', msg);
        setSosLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const { data: contacts, error: contactsError } = await supabase
        .from('emergency_contacts')
        .select('contact_phone')
        .eq('user_id', user?.id)
        .order('priority', { ascending: true });

      if (contactsError) throw contactsError;

      const message = `${profile?.emergency_message || 'Emergency! I need help!'} My Location: https://www.google.com/maps/search/?api=1&query=${location.coords.latitude},${location.coords.longitude}`;

      if (contacts && contacts.length > 0) {
        const phoneNumbers = contacts.map((c) => c.contact_phone);

        if (isWeb) {
          // Open WhatsApp for each contact sequentially on web
          for (const phone of phoneNumbers) {
            const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
          }
        } else {
          // 1. Automatic Group SMS to ALL
          const isSmsAvailable = await SMS.isAvailableAsync();
          if (isSmsAvailable) {
            await SMS.sendSMSAsync(phoneNumbers, message);
          }

          // 2. Open WhatsApp for contacts sequentially
          for (const phone of phoneNumbers) {
            const whatsappUrl = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`;
            const canOpen = await Linking.canOpenURL(whatsappUrl);
            if (canOpen) {
              await Linking.openURL(whatsappUrl);
              await new Promise(resolve => setTimeout(resolve, 1500));
            } else {
              const webWhatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
              await Linking.openURL(webWhatsappUrl);
              await new Promise(resolve => setTimeout(resolve, 1500));
            }
          }
        }
      }

      await supabase.from('sos_alerts').insert({
        user_id: user?.id,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        message: profile?.emergency_message || 'Emergency! I need help!',
        status: 'active',
      });

      if (isWeb) alert('SOS Alert Sent!');
      else Alert.alert('SOS Alert Sent', 'Your emergency contacts have been notified!');
    } catch (error: any) {
      if (isWeb) alert(error.message);
      else Alert.alert('Error', error.message);
    } finally {
      setSosLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E91E63" />
      </View>
    );
  }

  return (
    <ImageBackground
      source={require('../../assets/images/Airport.gif')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.4)']}
        style={styles.fullScreen}
      >
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollPadding}>
          <View style={styles.contentMaxWidth}>
            <BlurView intensity={80} tint="light" style={styles.header}>
              <View style={styles.headerTop}>
                <Shield size={32} color="#E91E63" strokeWidth={2} />
                <Text style={styles.headerTitle}>SafeGuard</Text>
              </View>
              <Text style={styles.greeting}>Welcome, {profile?.full_name || 'User'}!</Text>
            </BlurView>

            <View style={styles.statsContainer}>
              <BlurView intensity={60} tint="light" style={styles.statCard}>
                <UsersIcon size={24} color="#E91E63" />
                <Text style={styles.statNumber}>{emergencyContactsCount}</Text>
                <Text style={styles.statLabel}>Contacts</Text>
              </BlurView>
              <BlurView intensity={60} tint="light" style={styles.statCard}>
                <MapPin size={24} color={profile?.is_tracking_enabled ? '#4CAF50' : '#9E9E9E'} />
                <Text style={styles.statNumber}>{profile?.is_tracking_enabled ? 'Active' : 'Inactive'}</Text>
                <Text style={styles.statLabel}>Tracking</Text>
              </BlurView>
            </View>

            <View style={styles.sosContainer}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={triggerSOS}
                disabled={sosLoading}
              >
                <LinearGradient
                  colors={['#FF5252', '#D32F2F']}
                  style={[styles.sosButton, sosLoading && styles.sosButtonDisabled]}
                >
                  {sosLoading ? (
                    <ActivityIndicator size="large" color="#FFFFFF" />
                  ) : (
                    <>
                      <AlertCircle size={64} color="#FFFFFF" strokeWidth={2} />
                      <Text style={styles.sosText}>SOS</Text>
                      <Text style={styles.sosSubtext}>Send Alert to All</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <BlurView intensity={60} tint="light" style={styles.trackingCard}>
              <View style={styles.trackingHeader}>
                <MapPin size={20} color="#424242" />
                <Text style={styles.trackingTitle}>Location Tracking</Text>
              </View>
              <Text style={styles.trackingDescription}>
                {profile?.is_tracking_enabled
                  ? 'Your location is being shared with emergency contacts.'
                  : 'Enable to share your live location with emergency contacts.'}
              </Text>
              <TouchableOpacity
                onPress={toggleTracking}
                disabled={trackingLoading}
              >
                <LinearGradient
                  colors={profile?.is_tracking_enabled ? ['#9E9E9E', '#757575'] : ['#E91E63', '#C2185B']}
                  style={styles.trackingButton}
                >
                  {trackingLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.trackingButtonText}>
                      {profile?.is_tracking_enabled ? 'Stop Tracking' : 'Start Tracking'}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </BlurView>

            <BlurView intensity={40} tint="light" style={styles.infoContainer}>
              <Text style={styles.infoTitle}>Quick Guide</Text>
              <View style={styles.infoItem}>
                <Text style={styles.infoBullet}>•</Text>
                <Text style={styles.infoText}>SOS sends an immediate SMS to ALL contacts at once.</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoBullet}>•</Text>
                <Text style={styles.infoText}>WhatsApp chats will open for additional alerts.</Text>
              </View>
            </BlurView>
          </View>
        </ScrollView>
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: { flex: 1, width: '100%' },
  fullScreen: { flex: 1 },
  container: { flex: 1 },
  scrollPadding: { paddingBottom: 30 },
  contentMaxWidth: { maxWidth: isWeb ? 500 : '100%', alignSelf: 'center', width: '100%' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F5F5' },
  header: {
    padding: 20,
    paddingTop: 60,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#212121', marginLeft: 12, letterSpacing: 1 },
  greeting: { fontSize: 16, color: '#424242', fontWeight: '500' },
  statsContainer: { flexDirection: 'row', padding: 12, gap: 12 },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 20,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  statNumber: { fontSize: 18, fontWeight: '700', color: '#212121', marginTop: 4 },
  statLabel: { fontSize: 11, color: '#616161', marginTop: 2, textAlign: 'center', fontWeight: '600' },
  sosContainer: { padding: 15, alignItems: 'center' },
  sosButton: {
    width: isWeb ? 180 : width * 0.5,
    height: isWeb ? 180 : width * 0.5,
    borderRadius: isWeb ? 90 : (width * 0.5) / 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 12,
  },
  sosButtonDisabled: { opacity: 0.6 },
  sosText: { fontSize: isWeb ? 30 : 36, fontWeight: '900', color: '#FFFFFF', marginTop: 2, letterSpacing: 2 },
  sosSubtext: { fontSize: 10, color: 'rgba(255, 255, 255, 0.9)', marginTop: 0, textAlign: 'center', fontWeight: '600' },
  trackingCard: {
    margin: 12,
    marginTop: 4,
    padding: 20,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  trackingHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  trackingTitle: { fontSize: 18, fontWeight: '700', color: '#212121', marginLeft: 8 },
  trackingDescription: { fontSize: 14, color: '#424242', marginBottom: 16, lineHeight: 20 },
  trackingButton: { padding: 16, borderRadius: 15, alignItems: 'center' },
  trackingButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  infoContainer: {
    margin: 12,
    padding: 15,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  infoTitle: { fontSize: 16, fontWeight: '700', color: '#1565C0', marginBottom: 8 },
  infoItem: { flexDirection: 'row', marginBottom: 6 },
  infoBullet: { fontSize: 16, color: '#1976D2', marginRight: 10 },
  infoText: { flex: 1, fontSize: 13, color: '#0D47A1', lineHeight: 18, fontWeight: '500' },
});
