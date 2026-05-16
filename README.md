# SafeGuard 🛡️

> A comprehensive personal safety mobile application that empowers users with real-time location tracking and instant SOS emergency alerts. 


## 🌟 Features

- **🚨 One-Tap SOS Alert:** Triggers an immediate emergency sequence, sending an automatic SMS and opening WhatsApp messages to all registered emergency contacts with your precise live Google Maps location.
- **📍 Real-Time Location Tracking:** Securely track and log your coordinates to the cloud, allowing trusted contacts to monitor your location during uneasy situations.
- **👥 Emergency Contacts Management:** Easily add, edit, remove, and quickly call your trusted circle of friends and family.
- **🔐 Secure & Private:** Powered by Supabase Authentication and PostgreSQL Row Level Security (RLS) to ensure your location data is strictly accessible only to you and your authorized emergency contacts.
- **👤 Profile Customization:** Manage your personal details and set a custom emergency SOS message.

## 🛠️ Tech Stack

**Frontend:**
- [React Native](https://reactnative.dev/)
- [Expo](https://expo.dev/) (Including `expo-router`, `expo-location`, `expo-sms`)
- TypeScript
- Lucide Icons (`lucide-react-native`)

**Backend:**
- Supabase (PostgreSQL Database, Authentication, Row Level Security)

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or newer recommended)
- Expo CLI
- A Supabase Account and Project
- iOS Simulator, Android Emulator, or a physical device with the Expo Go app.

### Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/safeguard.git
   cd safeguard
   ```

2. **Install dependencies:**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Database Configuration:**
   Navigate to your Supabase project dashboard and open the SQL Editor. 
   Run the schema script provided in the repository to create the required tables, triggers, and security policies:
   ```text
   supabase/migrations/20251122201829_create_women_safety_schema.sql
   ```

4. **Environment Variables:**
   Copy the `.env.example` file to create a `.env` file in the root of your project and populate it with your Supabase keys:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_project_url_here
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
   ```

5. **Run the Application:**
   ```bash
   npx expo start
   ```
   Press `a` to run on Android, `i` to run on iOS, or scan the QR code with the Expo Go app on your physical device.

## 📂 Project Structure

- `/app`: Contains the Expo Router screen definitions (`(tabs)`, `+not-found.tsx`).
- `/contexts`: React Context providers (e.g., `AuthContext.tsx` for managing user sessions).
- `/lib`: Integrations and initializations (e.g., `supabase.ts`).
- `/supabase/migrations`: Database schema, table definitions, and RLS policies.

## 📄 License

This project is licensed under the MIT License.
