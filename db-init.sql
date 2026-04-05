CREATE DATABASE IF NOT EXISTS bloodbank;
USE bloodbank;

DROP DATABASE IF EXISTS bloodbank;
CREATE DATABASE bloodbank;
USE bloodbank;

CREATE TABLE IF NOT EXISTS units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  unit_id VARCHAR(16) NOT NULL UNIQUE,
  blood_type VARCHAR(4) NOT NULL,
  expiry_date DATETIME NOT NULL,
  storage_condition VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'available'
);

CREATE TABLE IF NOT EXISTS requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  requester_name VARCHAR(128) NOT NULL,
  blood_type VARCHAR(4) NOT NULL,
  units INT NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO units (unit_id, blood_type, expiry_date, storage_condition, status) VALUES
('HB-00124', 'A-', DATE_ADD(NOW(), INTERVAL 22 HOUR), 'Cold Chain', 'available'),
('HB-00301', 'AB-', DATE_ADD(NOW(), INTERVAL 8 HOUR), 'Cold Chain', 'available'),
('HB-00276', 'O-', DATE_ADD(DATE_ADD(NOW(), INTERVAL 13 HOUR), INTERVAL 32 MINUTE), 'Cold Chain', 'available'),
('HB-00455', 'B-', DATE_ADD(DATE_ADD(NOW(), INTERVAL 16 HOUR), INTERVAL 28 MINUTE), 'Cold Chain', 'available'),
('HB-00090', 'O+', DATE_ADD(DATE_ADD(NOW(), INTERVAL 56 HOUR), INTERVAL 42 MINUTE), 'Cold Chain', 'available'),
('HB-00210', 'A+', DATE_ADD(DATE_ADD(NOW(), INTERVAL 72 HOUR), INTERVAL 8 MINUTE), 'Cold Chain', 'available');

INSERT INTO requests (requester_name, blood_type, units, reason, status) VALUES
('Mary Ford', 'A-', 2, 'Emergency surgery required', 'pending'),
('Ravi Singh', 'O+', 3, 'Vehicle accident victims', 'pending');
