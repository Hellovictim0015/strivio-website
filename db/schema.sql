-- Strivio database schema (MySQL, raw SQL, no ORM)
-- Safe to re-run: uses CREATE TABLE IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(191) NOT NULL DEFAULT 'Admin',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  name VARCHAR(191) NULL,
  phone VARCHAR(20) NULL,
  gender VARCHAR(20) NULL,
  dob DATE NULL,
  city VARCHAR(120) NULL,
  pincode VARCHAR(10) NULL,
  fitness_goal VARCHAR(120) NULL,
  referral_code VARCHAR(12) NULL UNIQUE,
  referred_by INT NULL,
  profile_completed_at DATETIME NULL,
  status ENUM('active','blocked') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS partners (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  name VARCHAR(191) NOT NULL,
  business_name VARCHAR(191) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  staff_phone VARCHAR(20) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(120) NULL,
  pincode VARCHAR(10) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  opening_time VARCHAR(20) NULL,
  closing_time VARCHAR(20) NULL,
  description TEXT NULL,
  status ENUM('active','disabled') NOT NULL DEFAULT 'active',
  is_hidden TINYINT(1) NOT NULL DEFAULT 0,
  email_verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One-time-passwords for both user login and partner registration.
CREATE TABLE IF NOT EXISTS otps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL,
  purpose ENUM('user_login','partner_register') NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  last_sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otps_email_purpose (email, purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(500) NULL,
  image VARCHAR(500) NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A partner's bookable session slots (e.g. "Morning 6-9 AM"), shared across all
-- of their listings. If a partner has none, the frontend falls back to defaults.
CREATE TABLE IF NOT EXISTS partner_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  partner_id INT NOT NULL,
  label VARCHAR(60) NOT NULL,
  start_time VARCHAR(20) NULL,
  end_time VARCHAR(20) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_session_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  INDEX idx_sessions_partner (partner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS partner_listings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  partner_id INT NOT NULL,
  category_id INT NOT NULL,
  name VARCHAR(191) NOT NULL,
  description TEXT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  price_period VARCHAR(30) NOT NULL DEFAULT 'month',
  address VARCHAR(255) NULL,
  city VARCHAR(120) NULL,
  phone VARCHAR(20) NULL,
  opening_time VARCHAR(20) NULL,
  closing_time VARCHAR(20) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  services TEXT NULL,
  images JSON NULL,
  total_capacity INT NULL,
  local_occupancy INT NOT NULL DEFAULT 0,
  local_occupancy_date DATE NULL,
  status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  rejection_reason VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  qr_token VARCHAR(64) NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_listing_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT fk_listing_category FOREIGN KEY (category_id) REFERENCES categories(id),
  INDEX idx_listings_status (status),
  INDEX idx_listings_partner (partner_id),
  INDEX idx_listings_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Multiple pricing plans per listing (e.g. per day / per session / per month /
-- per quarter / per year), each with an optional group size ("persons").
CREATE TABLE IF NOT EXISTS listing_plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  period ENUM('day','session','month','quarter','year') NOT NULL DEFAULT 'month',
  price DECIMAL(10,2) NOT NULL,
  persons INT NULL,
  label VARCHAR(100) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_plan_listing FOREIGN KEY (listing_id) REFERENCES partner_listings(id) ON DELETE CASCADE,
  INDEX idx_plans_listing (listing_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Admin-managed, platform-wide membership catalog (a "universal pass" — not
-- tied to any single gym/listing). Shown publicly on /pricing.
CREATE TABLE IF NOT EXISTS membership_plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  period ENUM('day','month','quarter','half_year','year') NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  description VARCHAR(500) NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A user's purchased membership. Having a row here with expires_at >= today is
-- what lets a user book AND get scanned in at ANY approved gym on the platform.
CREATE TABLE IF NOT EXISTS user_memberships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  membership_code VARCHAR(20) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  membership_plan_id INT NULL,
  plan_name VARCHAR(120) NOT NULL,
  period ENUM('day','month','quarter','half_year','year') NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  original_price DECIMAL(10,2) NULL,
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  coupon_code VARCHAR(30) NULL,
  starts_at DATE NOT NULL,
  expires_at DATE NOT NULL,
  status ENUM('active','expired','cancelled') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_membership_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_membership_plan FOREIGN KEY (membership_plan_id) REFERENCES membership_plans(id) ON DELETE SET NULL,
  INDEX idx_memberships_user (user_id),
  INDEX idx_memberships_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_code VARCHAR(20) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  partner_id INT NOT NULL,
  listing_id INT NOT NULL,
  plan_id INT NULL,
  plan_name VARCHAR(60) NOT NULL DEFAULT 'Monthly',
  persons INT NULL,
  session_label VARCHAR(60) NULL,
  booking_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  membership_id INT NULL,
  status ENUM('confirmed','completed','cancelled') NOT NULL DEFAULT 'confirmed',
  checked_in_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_listing FOREIGN KEY (listing_id) REFERENCES partner_listings(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_plan FOREIGN KEY (plan_id) REFERENCES listing_plans(id) ON DELETE SET NULL,
  CONSTRAINT fk_booking_membership FOREIGN KEY (membership_id) REFERENCES user_memberships(id) ON DELETE SET NULL,
  INDEX idx_bookings_user (user_id),
  INDEX idx_bookings_partner (partner_id),
  INDEX idx_bookings_listing (listing_id),
  INDEX idx_bookings_status (status),
  INDEX idx_bookings_date (booking_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Events can be created by a partner OR a regular user (creator_type says which;
-- exactly one of partner_id / creator_user_id is set). A single one-off/scheduled
-- happening with its own capacity (limited total person-slots, or unlimited).
-- price is PER PERSON. visibility 'locked' events need an access_code to join.
-- Payment fields are a snapshot copied from the creator's payment_profiles at
-- creation time (editable per-event afterwards).
CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  creator_type ENUM('partner','user') NOT NULL DEFAULT 'partner',
  partner_id INT NULL,
  creator_user_id INT NULL,
  name VARCHAR(191) NOT NULL,
  description TEXT NULL,
  image VARCHAR(500) NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  capacity_type ENUM('limited','unlimited') NOT NULL DEFAULT 'unlimited',
  total_slots INT NULL,
  booked_slots INT NOT NULL DEFAULT 0,
  location VARCHAR(255) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  contact_phone VARCHAR(20) NULL,
  event_time DATETIME NOT NULL,
  visibility ENUM('public','locked') NOT NULL DEFAULT 'public',
  access_code VARCHAR(20) NULL,
  bank_account_name VARCHAR(191) NULL,
  bank_account_number VARCHAR(50) NULL,
  bank_ifsc VARCHAR(20) NULL,
  upi_id VARCHAR(100) NULL,
  qr_image VARCHAR(500) NULL,
  status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  rejection_reason VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_event_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_creator_user FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_events_partner (partner_id),
  INDEX idx_events_creator_user (creator_user_id),
  INDEX idx_events_status (status),
  INDEX idx_events_time (event_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- status: 'pending_payment' for paid events awaiting the organizer's manual
-- confirmation, 'confirmed' immediately for free events (or once paid), 'cancelled'.
CREATE TABLE IF NOT EXISTS event_registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_code VARCHAR(20) NOT NULL UNIQUE,
  event_id INT NOT NULL,
  user_id INT NOT NULL,
  persons INT NOT NULL DEFAULT 1,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  status ENUM('pending_payment','confirmed','cancelled') NOT NULL DEFAULT 'confirmed',
  checked_in_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_event_user (event_id, user_id),
  INDEX idx_reg_event (event_id),
  INDEX idx_reg_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Reusable payment collection details, one per partner or per user, prefilled
-- into new paid events they create (editable per-event afterwards).
CREATE TABLE IF NOT EXISTS payment_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_type ENUM('partner','user') NOT NULL,
  owner_id INT NOT NULL,
  bank_account_name VARCHAR(191) NULL,
  bank_account_number VARCHAR(50) NULL,
  bank_ifsc VARCHAR(20) NULL,
  upi_id VARCHAR(100) NULL,
  qr_image VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_payment_owner (owner_type, owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Admin-created discount codes applied at membership checkout.
CREATE TABLE IF NOT EXISTS coupons (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  discount_type ENUM('percent','flat') NOT NULL DEFAULT 'percent',
  discount_value DECIMAL(10,2) NOT NULL,
  max_uses INT NULL,
  used_count INT NOT NULL DEFAULT 0,
  expires_at DATE NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Admin-managed discount banner: a % off every membership plan, shown on the pricing page.
CREATE TABLE IF NOT EXISTS promotions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle VARCHAR(255) NULL,
  discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  starts_at DATE NULL,
  ends_at DATE NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per user who bought their first membership using someone's referral code.
CREATE TABLE IF NOT EXISTS referrals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  referrer_user_id INT NOT NULL,
  referred_user_id INT NOT NULL UNIQUE,
  membership_id INT NULL,
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_referrals_referrer (referrer_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Ratings & reviews: a user can rate a gym (listing) and its owner (partner) separately.
CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  listing_id INT NOT NULL,
  partner_id INT NOT NULL,
  target ENUM('gym','owner') NOT NULL,
  rating TINYINT NOT NULL,
  comment VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_review (user_id, listing_id, target),
  INDEX idx_reviews_listing (listing_id),
  INDEX idx_reviews_partner (partner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Match-making lobbies (e.g. badminton, turf): a user posts a game and others join.
CREATE TABLE IF NOT EXISTS lobbies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  creator_user_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  sport VARCHAR(80) NOT NULL,
  venue_type ENUM('gym','non_gym') NOT NULL DEFAULT 'non_gym',
  listing_id INT NULL,
  location VARCHAR(255) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  play_time DATETIME NOT NULL,
  players_needed INT NOT NULL,
  description VARCHAR(500) NULL,
  status ENUM('open','full','closed') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_lobbies_time (play_time),
  INDEX idx_lobbies_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lobby_players (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lobby_id INT NOT NULL,
  user_id INT NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_lobby_user (lobby_id, user_id),
  CONSTRAINT fk_lobby_players_lobby FOREIGN KEY (lobby_id) REFERENCES lobbies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
