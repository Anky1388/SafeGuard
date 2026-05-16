import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, ActivityIndicator, Alert, Platform } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { router } from 'expo-router';
import { User, Phone, MessageSquare, LogOut, Save, MapPin } from 'lucide-react-native';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';

interface Profile {
  full_name: string;
  phone_number: string;
  emergency_message: string;
  is_tracking_enabled: boolean;
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user?.id)
        .maybeSingle();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTracking = async () => {
    setTrackingLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const msg = 'Location permission is required for tracking.';
        if (Platform.OS === 'web') alert(msg);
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
      if (Platform.OS === 'web') alert(error.message);
      else Alert.alert('Error', error.message);
    } finally {
      setTrackingLoading(false);
    }
  };

  const saveProfile = async () => {
    if (!profile?.full_name || !profile?.phone_number) {
      if (Platform.OS === 'web') {
        alert('Name and phone number are required');
      } else {
        Alert.alert('Error', 'Name and phone number are required');
      }
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          phone_number: profile.phone_number,
          emergency_message: profile.emergency_message,
        })
        .eq('id', user?.id);

      if (error) throw error;

      setEditing(false);
      if (Platform.OS === 'web') {
        alert('Profile updated successfully');
      } else {
        Alert.alert('Success', 'Profile updated successfully');
      }
    } catch (error: any) {
      if (Platform.OS === 'web') {
        alert(error.message);
      } else {
        Alert.alert('Error', error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to sign out?')) {
        await signOut();
        router.replace('/auth/login');
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign Out',
            style: 'destructive',
            onPress: async () => {
              await signOut();
              router.replace('/auth/login');
            },
          },
        ]
      );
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
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <User size={48} color="#E91E63" strokeWidth={2} />
        </View>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location Sharing</Text>
          <View style={styles.trackingInfo}>
            <MapPin size={20} color={profile?.is_tracking_enabled ? '#4CAF50' : '#9E9E9E'} />
            <Text style={styles.trackingText}>
              Status: {profile?.is_tracking_enabled ? 'Active' : 'Inactive'}
            </Text>
          </View>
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
                <Text style={styles.buttonText}>
                  {profile?.is_tracking_enabled ? 'Stop Sharing Location' : 'Start Sharing Location'}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <User size={16} color="#757575" />
              <Text style={styles.label}>Full Name</Text>
            </View>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile?.full_name}
              onChangeText={(text) => setProfile({ ...profile!, full_name: text })}
              editable={editing && !saving}
            />
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <Phone size={16} color="#757575" />
              <Text style={styles.label}>Phone Number</Text>
            </View>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile?.phone_number}
              onChangeText={(text) => setProfile({ ...profile!, phone_number: text })}
              keyboardType="phone-pad"
              editable={editing && !saving}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Emergency Settings</Text>

          <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
              <MessageSquare size={16} color="#757575" />
              <Text style={styles.label}>Emergency Message</Text>
            </View>
            <TextInput
              style={[styles.textArea, !editing && styles.inputDisabled]}
              value={profile?.emergency_message}
              onChangeText={(text) => setProfile({ ...profile!, emergency_message: text })}
              multiline
              numberOfLines={3}
              editable={editing && !saving}
              placeholder="This message will be sent to your emergency contacts when you trigger SOS"
            />
          </View>
        </View>

        {editing ? (
          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => {
                setEditing(false);
                loadProfile();
              }}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.saveButton, saving && styles.buttonDisabled]}
              onPress={saveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Save size={20} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => setEditing(true)}
          >
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
          <LogOut size={20} color="#D32F2F" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    paddingTop: 60,
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FCE4EC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  email: {
    fontSize: 16,
    color: '#757575',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 16,
  },
  trackingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  trackingText: {
    fontSize: 16,
    color: '#424242',
    marginLeft: 8,
    fontWeight: '500',
  },
  trackingButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginLeft: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
  },
  inputDisabled: {
    backgroundColor: '#F5F5F5',
    color: '#757575',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  button: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
  },
  cancelButtonText: {
    color: '#424242',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#E91E63',
    flexDirection: 'row',
    gap: 8,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  editButton: {
    backgroundColor: '#E91E63',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  editButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  signOutButton: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  signOutText: {
    color: '#D32F2F',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  versionText: {
    fontSize: 14,
    color: '#9E9E9E',
  },
  versionSubtext: {
    fontSize: 12,
    color: '#BDBDBD',
    marginTop: 4,
  },
});
