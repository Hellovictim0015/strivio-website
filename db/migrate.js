// Safely evolves an already-running database: adds new columns to `bookings`
// if missing, and backfills a `listing_plans` row for any existing listing
// that doesn't have one yet (from its legacy price/price_period).
// Safe to re-run. Usage: node db/migrate.js
require("dotenv").config({ path: ".env.local" });
const mysql = require("mysql2/promise");

async function columnExists(conn, table, column) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows[0].cnt > 0;
}

async function constraintExists(conn, table, constraintName) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    [table, constraintName]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(conn, table, column, ddl) {
  if (!(await columnExists(conn, table, column))) {
    await conn.execute(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    console.log(`Added ${table}.${column}`);
  }
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "strivio",
  });

  await addColumnIfMissing(conn, "bookings", "plan_id", "plan_id INT NULL AFTER listing_id");
  await addColumnIfMissing(conn, "bookings", "persons", "persons INT NULL AFTER plan_name");
  await addColumnIfMissing(conn, "partner_listings", "latitude", "latitude DECIMAL(10,7) NULL AFTER closing_time");
  await addColumnIfMissing(conn, "partner_listings", "longitude", "longitude DECIMAL(10,7) NULL AFTER latitude");

  if (!(await constraintExists(conn, "bookings", "fk_booking_plan"))) {
    await conn.execute(
      `ALTER TABLE bookings ADD CONSTRAINT fk_booking_plan FOREIGN KEY (plan_id) REFERENCES listing_plans(id) ON DELETE SET NULL`
    );
    console.log("Added bookings.fk_booking_plan");
  }

  // --- Membership system (universal pass), occupancy, and extended partner profile ---
  await addColumnIfMissing(conn, "partners", "staff_phone", "staff_phone VARCHAR(20) NULL AFTER phone");
  await addColumnIfMissing(conn, "partners", "pincode", "pincode VARCHAR(10) NULL AFTER city");
  await addColumnIfMissing(conn, "partners", "latitude", "latitude DECIMAL(10,7) NULL AFTER pincode");
  await addColumnIfMissing(conn, "partners", "longitude", "longitude DECIMAL(10,7) NULL AFTER latitude");
  await addColumnIfMissing(conn, "partners", "opening_time", "opening_time VARCHAR(20) NULL AFTER longitude");
  await addColumnIfMissing(conn, "partners", "closing_time", "closing_time VARCHAR(20) NULL AFTER opening_time");
  await addColumnIfMissing(conn, "partners", "is_hidden", "is_hidden TINYINT(1) NOT NULL DEFAULT 0 AFTER status");

  await addColumnIfMissing(conn, "partner_listings", "total_capacity", "total_capacity INT NULL AFTER longitude");
  await addColumnIfMissing(conn, "partner_listings", "local_occupancy", "local_occupancy INT NOT NULL DEFAULT 0 AFTER total_capacity");
  await addColumnIfMissing(conn, "partner_listings", "local_occupancy_date", "local_occupancy_date DATE NULL AFTER local_occupancy");

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS membership_plans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      period ENUM('day','month','quarter','year') NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      description VARCHAR(500) NULL,
      status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log("Ensured membership_plans table");

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS user_memberships (
      id INT AUTO_INCREMENT PRIMARY KEY,
      membership_code VARCHAR(20) NOT NULL UNIQUE,
      user_id INT NOT NULL,
      membership_plan_id INT NULL,
      plan_name VARCHAR(120) NOT NULL,
      period ENUM('day','month','quarter','year') NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      starts_at DATE NOT NULL,
      expires_at DATE NOT NULL,
      status ENUM('active','expired','cancelled') NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_membership_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_membership_plan FOREIGN KEY (membership_plan_id) REFERENCES membership_plans(id) ON DELETE SET NULL,
      INDEX idx_memberships_user (user_id),
      INDEX idx_memberships_expiry (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log("Ensured user_memberships table");

  await addColumnIfMissing(conn, "bookings", "membership_id", "membership_id INT NULL AFTER amount");
  if (!(await constraintExists(conn, "bookings", "fk_booking_membership"))) {
    await conn.execute(
      `ALTER TABLE bookings ADD CONSTRAINT fk_booking_membership FOREIGN KEY (membership_id) REFERENCES user_memberships(id) ON DELETE SET NULL`
    );
    console.log("Added bookings.fk_booking_membership");
  }

  // --- Events open to users too, locked/private events, per-person pricing, payment collection ---
  await addColumnIfMissing(conn, "events", "creator_type", "creator_type ENUM('partner','user') NOT NULL DEFAULT 'partner' AFTER id");
  await addColumnIfMissing(conn, "events", "creator_user_id", "creator_user_id INT NULL AFTER partner_id");
  await addColumnIfMissing(conn, "events", "contact_phone", "contact_phone VARCHAR(20) NULL AFTER longitude");
  await addColumnIfMissing(conn, "events", "visibility", "visibility ENUM('public','locked') NOT NULL DEFAULT 'public' AFTER event_time");
  await addColumnIfMissing(conn, "events", "access_code", "access_code VARCHAR(20) NULL AFTER visibility");
  await addColumnIfMissing(conn, "events", "bank_account_name", "bank_account_name VARCHAR(191) NULL AFTER access_code");
  await addColumnIfMissing(conn, "events", "bank_account_number", "bank_account_number VARCHAR(50) NULL AFTER bank_account_name");
  await addColumnIfMissing(conn, "events", "bank_ifsc", "bank_ifsc VARCHAR(20) NULL AFTER bank_account_number");
  await addColumnIfMissing(conn, "events", "upi_id", "upi_id VARCHAR(100) NULL AFTER bank_ifsc");
  await addColumnIfMissing(conn, "events", "qr_image", "qr_image VARCHAR(500) NULL AFTER upi_id");

  // partner_id must become nullable now that a user can be the creator instead.
  await conn.execute(`ALTER TABLE events MODIFY COLUMN partner_id INT NULL`);
  if (!(await constraintExists(conn, "events", "fk_event_creator_user"))) {
    await conn.execute(
      `ALTER TABLE events ADD CONSTRAINT fk_event_creator_user FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE`
    );
    console.log("Added events.fk_event_creator_user");
  }

  await addColumnIfMissing(conn, "event_registrations", "persons", "persons INT NOT NULL DEFAULT 1 AFTER user_id");
  await addColumnIfMissing(conn, "event_registrations", "amount", "amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER persons");
  await conn.execute(
    `ALTER TABLE event_registrations MODIFY COLUMN status ENUM('pending_payment','confirmed','cancelled') NOT NULL DEFAULT 'confirmed'`
  );

  await conn.execute(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log("Ensured payment_profiles table");

  // --- User profile data, 6-month plan, coupons / referrals / promotions, reviews, match lobbies ---
  await addColumnIfMissing(conn, "users", "phone", "phone VARCHAR(20) NULL AFTER name");
  await addColumnIfMissing(conn, "users", "gender", "gender VARCHAR(20) NULL");
  await addColumnIfMissing(conn, "users", "dob", "dob DATE NULL");
  await addColumnIfMissing(conn, "users", "city", "city VARCHAR(120) NULL");
  await addColumnIfMissing(conn, "users", "pincode", "pincode VARCHAR(10) NULL");
  await addColumnIfMissing(conn, "users", "fitness_goal", "fitness_goal VARCHAR(120) NULL");
  await addColumnIfMissing(conn, "users", "referral_code", "referral_code VARCHAR(12) NULL UNIQUE");
  await addColumnIfMissing(conn, "users", "referred_by", "referred_by INT NULL");
  await addColumnIfMissing(conn, "users", "profile_completed_at", "profile_completed_at DATETIME NULL");

  await conn.execute(`ALTER TABLE membership_plans MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL`);
  await conn.execute(`ALTER TABLE user_memberships MODIFY COLUMN period ENUM('day','month','quarter','half_year','year') NOT NULL`);
  await addColumnIfMissing(conn, "user_memberships", "original_price", "original_price DECIMAL(10,2) NULL");
  await addColumnIfMissing(conn, "user_memberships", "discount_amount", "discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0");
  await addColumnIfMissing(conn, "user_memberships", "coupon_code", "coupon_code VARCHAR(30) NULL");

  const newTables = [
    `CREATE TABLE IF NOT EXISTS coupons (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS promotions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(150) NOT NULL,
      subtitle VARCHAR(255) NULL,
      discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
      starts_at DATE NULL,
      ends_at DATE NULL,
      status ENUM('active','inactive') NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS referrals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      referrer_user_id INT NOT NULL,
      referred_user_id INT NOT NULL UNIQUE,
      membership_id INT NULL,
      discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_referrals_referrer (referrer_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS reviews (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS lobbies (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS lobby_players (
      id INT AUTO_INCREMENT PRIMARY KEY,
      lobby_id INT NOT NULL,
      user_id INT NOT NULL,
      joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_lobby_user (lobby_id, user_id),
      CONSTRAINT fk_lobby_players_lobby FOREIGN KEY (lobby_id) REFERENCES lobbies(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ];
  for (const ddl of newTables) await conn.execute(ddl);
  console.log("Ensured coupons, promotions, referrals, reviews, lobbies, lobby_players tables");

  // Backfill: any listing without plans yet gets one plan derived from its legacy price/price_period.
  const [listings] = await conn.execute(
    `SELECT pl.id, pl.price, pl.price_period FROM partner_listings pl
     LEFT JOIN listing_plans lp ON lp.listing_id = pl.id
     WHERE lp.id IS NULL`
  );
  for (const l of listings) {
    const period = ["day", "session", "month", "quarter", "year"].includes(l.price_period) ? l.price_period : "month";
    await conn.execute(
      `INSERT INTO listing_plans (listing_id, period, price, persons, label) VALUES (?, ?, ?, NULL, NULL)`,
      [l.id, period, l.price]
    );
    console.log(`Backfilled plan for listing #${l.id}`);
  }

  await conn.end();
  console.log("Migration complete.");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
