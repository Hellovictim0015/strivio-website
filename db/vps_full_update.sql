-- Striveo: ek hi baar mein poora DB update. phpMyAdmin / MariaDB ke SQL tab mein paste karke chalao.
-- Dobara chalana safe hai (IF NOT EXISTS). Pehle DB ka backup le lena.

-- ===== partners =====
ALTER TABLE partners
  ADD COLUMN IF NOT EXISTS staff_phone VARCHAR(20) NULL AFTER phone,
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(10) NULL AFTER city,
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,7) NULL AFTER pincode,
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(10,7) NULL AFTER latitude,
  ADD COLUMN IF NOT EXISTS opening_time VARCHAR(20) NULL AFTER longitude,
  ADD COLUMN IF NOT EXISTS closing_time VARCHAR(20) NULL AFTER opening_time,
  ADD COLUMN IF NOT EXISTS is_hidden TINYINT(1) NOT NULL DEFAULT 0 AFTER status;

-- ===== partner_listings =====
ALTER TABLE partner_listings
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,7) NULL,
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(10,7) NULL,
  ADD COLUMN IF NOT EXISTS total_capacity INT NULL,
  ADD COLUMN IF NOT EXISTS local_occupancy INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS local_occupancy_date DATE NULL;

-- ===== bookings =====
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS plan_id INT NULL,
  ADD COLUMN IF NOT EXISTS persons INT NULL,
  ADD COLUMN IF NOT EXISTS membership_id INT NULL;

-- ===== events =====
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS creator_type ENUM('partner','user') NOT NULL DEFAULT 'partner',
  ADD COLUMN IF NOT EXISTS creator_user_id INT NULL,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS visibility ENUM('public','locked') NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS access_code VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(50) NULL,
  ADD COLUMN IF NOT EXISTS bank_ifsc VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS upi_id VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS qr_image VARCHAR(500) NULL;
ALTER TABLE events MODIFY COLUMN partner_id INT NULL;

-- ===== event_registrations =====
ALTER TABLE event_registrations
  ADD COLUMN IF NOT EXISTS persons INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS amount DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE event_registrations
  MODIFY COLUMN status ENUM('pending_payment','confirmed','cancelled') NOT NULL DEFAULT 'confirmed';

-- ===== users: poora profile + referral =====
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS dob DATE NULL,
  ADD COLUMN IF NOT EXISTS city VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(10) NULL,
  ADD COLUMN IF NOT EXISTS fitness_goal VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS referral_code VARCHAR(12) NULL,
  ADD COLUMN IF NOT EXISTS referred_by INT NULL,
  ADD COLUMN IF NOT EXISTS profile_completed_at DATETIME NULL;
ALTER TABLE users ADD UNIQUE INDEX IF NOT EXISTS uniq_users_referral_code (referral_code);

-- ===== membership: 6-month plan + discount info =====
ALTER TABLE membership_plans MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL;
ALTER TABLE user_memberships MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL;
ALTER TABLE user_memberships
  ADD COLUMN IF NOT EXISTS original_price DECIMAL(10,2) NULL,
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(30) NULL;

-- ===== naye tables =====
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

CREATE TABLE IF NOT EXISTS referrals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  referrer_user_id INT NOT NULL,
  referred_user_id INT NOT NULL UNIQUE,
  membership_id INT NULL,
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_referrals_referrer (referrer_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
