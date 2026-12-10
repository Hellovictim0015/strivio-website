-- Run in phpMyAdmin (MariaDB). Safe to re-run: uses IF NOT EXISTS everywhere.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL AFTER name,
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS dob DATE NULL,
  ADD COLUMN IF NOT EXISTS city VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(10) NULL,
  ADD COLUMN IF NOT EXISTS fitness_goal VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS referral_code VARCHAR(12) NULL,
  ADD COLUMN IF NOT EXISTS referred_by INT NULL,
  ADD COLUMN IF NOT EXISTS profile_completed_at DATETIME NULL;
ALTER TABLE users ADD UNIQUE INDEX IF NOT EXISTS uniq_users_referral_code (referral_code);

ALTER TABLE membership_plans MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL;
ALTER TABLE user_memberships MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL;
ALTER TABLE user_memberships
  ADD COLUMN IF NOT EXISTS original_price DECIMAL(10,2) NULL,
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(30) NULL;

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
