import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, ActivityIndicator, Alert, Linking, Platform } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { UserPlus, Trash2, Phone, Mail, Users as UsersIcon } from 'lucide-react-native';

interface EmergencyContact {
  id: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string | null;
  relationship: string;
  priority: number;
}

export default function ContactsScreen() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    relationship: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      loadContacts();
    }
  }, [user]);

  const loadContacts = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('emergency_contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('priority', { ascending: true });

      if (error) throw error;
      setContacts(data || []);
    } catch (error) {
      console.error('Error loading contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const addContact = async () => {
    if (!user) {
      const msg = 'You must be logged in to add a contact.';
      Platform.OS === 'web' ? alert(msg) : Alert.alert('Error', msg);
      return;
    }
    if (!formData.name || !formData.phone || !formData.relationship) {
      const msg = 'Please fill in all required fields';
      Platform.OS === 'web' ? alert(msg) : Alert.alert('Error', msg);
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('emergency_contacts').insert({
        user_id: user.id,
        contact_name: formData.name,
        contact_phone: formData.phone,
        contact_email: formData.email || null,
        relationship: formData.relationship,
        priority: contacts.length + 1,
      });

      if (error) throw error;

      setFormData({ name: '', phone: '', email: '', relationship: '' });
      setShowAddForm(false);
      loadContacts();
      const msg = 'Emergency contact added successfully';
      Platform.OS === 'web' ? alert(msg) : Alert.alert('Success', msg);
    } catch (error: any) {
      Platform.OS === 'web' ? alert(error.message) : Alert.alert('Error', error.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteContact = async (id: string) => {
    const performDelete = async () => {
      try {
        const { error } = await supabase
          .from('emergency_contacts')
          .delete()
          .eq('id', id);

        if (error) throw error;
        loadContacts();
      } catch (error: any) {
        Platform.OS === 'web' ? alert(error.message) : Alert.alert('Error', error.message);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to remove this emergency contact?')) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Delete Contact',
        'Are you sure you want to remove this emergency contact?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: performDelete,
          },
        ]
      );
    }
  };

  const handleCall = async (phoneNumber: string) => {
    const url = `tel:${phoneNumber}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        const msg = `Don't know how to open this URL: ${url}`;
        Platform.OS === 'web' ? alert(msg) : Alert.alert('Error', msg);
      }
    } catch (error) {
      const msg = 'An error occurred while trying to make a call.';
      Platform.OS === 'web' ? alert(msg) : Alert.alert('Error', msg);
      console.error('Failed to make a call', error);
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
        <View style={styles.headerTop}>
          <UsersIcon size={28} color="#E91E63" strokeWidth={2} />
          <Text style={styles.headerTitle}>Emergency Contacts</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          Manage your trusted contacts who will be notified in emergencies
        </Text>
      </View>

      <ScrollView style={styles.content}>
        {contacts.length === 0 && !showAddForm ? (
          <View style={styles.emptyContainer}>
            <UsersIcon size={64} color="#E0E0E0" strokeWidth={1.5} />
            <Text style={styles.emptyText}>No emergency contacts yet</Text>
            <Text style={styles.emptySubtext}>
              Add trusted contacts who will receive alerts when you trigger SOS
            </Text>
          </View>
        ) : (
          <View style={styles.contactsList}>
            {contacts.map((contact) => (
              <View key={contact.id} style={styles.contactCard}>
                <View style={styles.contactInfo}>
                  <Text style={styles.contactName}>{contact.contact_name}</Text>
                  <Text style={styles.contactRelationship}>{contact.relationship}</Text>
                  <View style={styles.contactDetails}>
                    <Phone size={14} color="#757575" />
                    <Text style={styles.contactDetailText}>{contact.contact_phone}</Text>
                  </View>
                  {contact.contact_email && (
                    <View style={styles.contactDetails}>
                      <Mail size={14} color="#757575" />
                      <Text style={styles.contactDetailText}>{contact.contact_email}</Text>
                    </View>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.callButton}
                  onPress={() => handleCall(contact.contact_phone)}
                >
                  <Phone size={20} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => deleteContact(contact.id)}
                >
                  <Trash2 size={20} color="#D32F2F" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {showAddForm ? (
          <View style={styles.addForm}>
            <Text style={styles.formTitle}>Add Emergency Contact</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              editable={!saving}
            />
            <TextInput
              style={styles.input}
              placeholder="Phone Number *"
              value={formData.phone}
              onChangeText={(text) => setFormData({ ...formData, phone: text })}
              keyboardType="phone-pad"
              editable={!saving}
            />
            <TextInput
              style={styles.input}
              placeholder="Email (Optional)"
              value={formData.email}
              onChangeText={(text) => setFormData({ ...formData, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!saving}
            />
            <TextInput
              style={styles.input}
              placeholder="Relationship (e.g., Mother, Friend) *"
              value={formData.relationship}
              onChangeText={(text) => setFormData({ ...formData, relationship: text })}
              editable={!saving}
            />
            <View style={styles.formButtons}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  setShowAddForm(false);
                  setFormData({ name: '', phone: '', email: '', relationship: '' });
                }}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.saveButton, saving && styles.buttonDisabled]}
                onPress={addContact}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Contact</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowAddForm(true)}
          >
            <UserPlus size={20} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add Emergency Contact</Text>
          </TouchableOpacity>
        )}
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
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#212121',
    marginLeft: 12,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#757575',
    lineHeight: 20,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#424242',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  contactsList: {
    marginBottom: 16,
  },
  contactCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 4,
  },
  contactRelationship: {
    fontSize: 14,
    color: '#E91E63',
    marginBottom: 8,
    fontWeight: '500',
  },
  contactDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  contactDetailText: {
    fontSize: 14,
    color: '#757575',
    marginLeft: 6,
  },
  callButton: {
    padding: 8,
  },
  deleteButton: {
    padding: 8,
  },
  addForm: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FAFAFA',
    marginBottom: 12,
  },
  formButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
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
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  addButton: {
    flexDirection: 'row',
    backgroundColor: '#E91E63',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E91E63',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
