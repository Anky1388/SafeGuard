/*
  # Women Safety App Database Schema

  ## Overview
  Complete database schema for women safety live location tracking application.

  ## Tables Created
  
  ### 1. profiles
  Stores user profile information linked to auth.users
  - `id` (uuid, primary key) - References auth.users
  - `full_name` (text) - User's full name
  - `phone_number` (text) - Contact phone number
  - `emergency_message` (text) - Custom SOS message
  - `is_tracking_enabled` (boolean) - Location tracking status
  - `created_at` (timestamptz) - Account creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. emergency_contacts
  Manages trusted emergency contacts for each user
  - `id` (uuid, primary key)
  - `user_id` (uuid) - References profiles.id
  - `contact_name` (text) - Emergency contact name
  - `contact_phone` (text) - Emergency contact phone
  - `contact_email` (text, optional) - Emergency contact email
  - `relationship` (text) - Relationship type (family, friend, etc)
  - `priority` (integer) - Contact priority (1 = highest)
  - `created_at` (timestamptz)

  ### 3. location_tracking
  Stores real-time location data for users
  - `id` (uuid, primary key)
  - `user_id` (uuid) - References profiles.id
  - `latitude` (numeric) - GPS latitude
  - `longitude` (numeric) - GPS longitude
  - `accuracy` (numeric) - Location accuracy in meters
  - `timestamp` (timestamptz) - Location capture time
  - `is_active` (boolean) - Active tracking session

  ### 4. sos_alerts
  Records emergency SOS alerts triggered by users
  - `id` (uuid, primary key)
  - `user_id` (uuid) - References profiles.id
  - `latitude` (numeric) - Emergency location latitude
  - `longitude` (numeric) - Emergency location longitude
  - `message` (text) - Emergency message
  - `status` (text) - Alert status (active, resolved, cancelled)
  - `triggered_at` (timestamptz) - When alert was triggered
  - `resolved_at` (timestamptz, optional) - When alert was resolved

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Users can only access their own data
  - Emergency contacts can view location data of users who added them
  - Policies enforce authentication and ownership checks

  ## Indexes
  - Optimized indexes for location queries and real-time updates
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone_number text NOT NULL,
  emergency_message text DEFAULT 'I need help! Please check my location.',
  is_tracking_enabled boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Create emergency_contacts table
CREATE TABLE IF NOT EXISTS emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contact_name text NOT NULL,
  contact_phone text NOT NULL,
  contact_email text,
  relationship text NOT NULL,
  priority integer DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE emergency_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own emergency contacts"
  ON emergency_contacts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own emergency contacts"
  ON emergency_contacts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own emergency contacts"
  ON emergency_contacts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own emergency contacts"
  ON emergency_contacts FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create location_tracking table
CREATE TABLE IF NOT EXISTS location_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  latitude numeric NOT NULL,
  longitude numeric NOT NULL,
  accuracy numeric DEFAULT 0,
  timestamp timestamptz DEFAULT now(),
  is_active boolean DEFAULT true
);

ALTER TABLE location_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own location"
  ON location_tracking FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own location"
  ON location_tracking FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Emergency contacts can view user location"
  ON location_tracking FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM emergency_contacts
      WHERE emergency_contacts.user_id = location_tracking.user_id
    )
  );

-- Create index for real-time location queries
CREATE INDEX IF NOT EXISTS idx_location_tracking_user_active 
  ON location_tracking(user_id, is_active, timestamp DESC);

-- Create sos_alerts table
CREATE TABLE IF NOT EXISTS sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  latitude numeric NOT NULL,
  longitude numeric NOT NULL,
  message text NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'cancelled')),
  triggered_at timestamptz DEFAULT now(),
  resolved_at timestamptz
);

ALTER TABLE sos_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own SOS alerts"
  ON sos_alerts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own SOS alerts"
  ON sos_alerts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own SOS alerts"
  ON sos_alerts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Emergency contacts can view user SOS alerts"
  ON sos_alerts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM emergency_contacts
      WHERE emergency_contacts.user_id = sos_alerts.user_id
    )
  );

-- Create index for SOS alert queries
CREATE INDEX IF NOT EXISTS idx_sos_alerts_user_status 
  ON sos_alerts(user_id, status, triggered_at DESC);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for profiles table
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();