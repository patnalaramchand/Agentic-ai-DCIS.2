-- =====================================================
-- DENTAL CLINIC AI - COMPLETE DATABASE SCHEMA
-- =====================================================
-- This SQL file creates the complete database structure for the Dental Clinic AI system
-- including all tables for users, appointments, billing, inventory, case tracking, and analytics.
--
-- Usage:
--   mysql -h localhost -P 3307 -u dental_app -p < Backend/sql/dental_clinic_complete.sql
--
-- Or via phpMyAdmin:
--   1. Copy entire contents of this file
--   2. Go to phpMyAdmin SQL tab
--   3. Paste and execute
-- =====================================================

SET SQL_MODE = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;
SET SESSION time_zone = '+05:30';

-- Drop existing database (optional - comment out if you want to preserve data)
-- DROP DATABASE IF EXISTS dental_clinic;

-- Create database if not exists
CREATE DATABASE IF NOT EXISTS dental_clinic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE dental_clinic;

-- =====================================================
-- TABLE 1: USERS (Core authentication and user roles)
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  uid VARCHAR(64) NOT NULL COMMENT 'Unique identifier (AD-xxxx, DC-xxxx, PT-xxxx)',
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NULL,
  phone VARCHAR(40) NULL,
  dob DATE NULL,
  gender VARCHAR(24) NULL,
  address VARCHAR(255) NULL,
  role ENUM('Admin','Doctor','Patient') NOT NULL COMMENT 'User role: Admin, Doctor, or Patient',
  password_hash VARCHAR(255) NULL,
  reset_code VARCHAR(16) NULL COMMENT 'OTP for password reset',
  reset_expires DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_uid (uid),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Core user authentication table';

-- =====================================================
-- TABLE 2: CLINIC SETTINGS (Global clinic configuration)
-- =====================================================
CREATE TABLE IF NOT EXISTS clinic_settings (
  id TINYINT NOT NULL COMMENT 'Always 1 for single clinic',
  clinic_name VARCHAR(120) NULL,
  clinic_phone VARCHAR(40) NULL,
  clinic_email VARCHAR(190) NULL,
  clinic_address TEXT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  working_hours_json LONGTEXT NULL COMMENT 'JSON: {"mon": {"start": "09:00", "end": "18:00"}, ...}',
  treatment_catalog_json LONGTEXT NULL COMMENT 'JSON array of available treatments',
  note_templates_json LONGTEXT NULL COMMENT 'JSON: pre-defined clinical note templates',
  ai_preferences_json LONGTEXT NULL COMMENT 'JSON: AI agent configurations',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Global clinic configuration';

-- =====================================================
-- TABLE 3: ROLE PERMISSIONS (RBAC configuration)
-- =====================================================
CREATE TABLE IF NOT EXISTS role_permissions (
  role ENUM('Admin','Doctor','Assistant','Patient') NOT NULL,
  permissions_json LONGTEXT NULL COMMENT 'JSON: {"permission_key": true, ...}',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Role-based access control';

-- =====================================================
-- TABLE 4: PATIENT PROFILES (Medical history and patient info)
-- =====================================================
CREATE TABLE IF NOT EXISTS patient_profiles (
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  medical_history TEXT NULL COMMENT 'Medical background and conditions',
  allergies TEXT NULL COMMENT 'Documented allergies',
  notes TEXT NULL COMMENT 'General patient notes',
  billed_override DECIMAL(10,2) NULL COMMENT 'Override total billed amount',
  paid_override DECIMAL(10,2) NULL COMMENT 'Override total paid amount',
  balance_override DECIMAL(10,2) NULL COMMENT 'Override balance amount',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_pp_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Patient medical profiles and history';

-- =====================================================
-- TABLE 5: OPERATORIES (Treatment rooms)
-- =====================================================
CREATE TABLE IF NOT EXISTS operatories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(64) NOT NULL COMMENT 'Room name (e.g., "Room 1", "OT-A")',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_operatories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Clinic treatment rooms/operatories';

-- =====================================================
-- TABLE 6: CASES (Patient cases/treatments)
-- =====================================================
CREATE TABLE IF NOT EXISTS cases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_uid VARCHAR(64) NOT NULL UNIQUE COMMENT 'Case unique identifier',
  patient_id BIGINT UNSIGNED NOT NULL,
  doctor_id BIGINT UNSIGNED NULL,
  case_type VARCHAR(255) NULL COMMENT 'Type of case (e.g., "Orthodontics", "Implant")',
  stage VARCHAR(32) NOT NULL DEFAULT 'NEW' COMMENT 'Case stage: NEW, IN_PROGRESS, COMPLETED, ON_HOLD',
  pending_stage VARCHAR(32) NULL COMMENT 'Stage pending approval',
  priority ENUM('LOW','MEDIUM','HIGH') NOT NULL DEFAULT 'MEDIUM',
  risk_score INT NOT NULL DEFAULT 0 COMMENT '0-100 risk assessment score',
  next_action VARCHAR(255) NULL COMMENT 'Recommended next action',
  next_review_date DATE NULL COMMENT 'Date for next review',
  agent_insights_json LONGTEXT NULL COMMENT 'JSON: AI-generated insights',
  agent_summary TEXT NULL COMMENT 'AI case summary',
  agent_recommendation TEXT NULL COMMENT 'AI recommendation for treatment',
  approval_required TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cases_case_uid (case_uid),
  KEY idx_cases_patient (patient_id),
  KEY idx_cases_doctor (doctor_id),
  KEY idx_cases_stage (stage),
  KEY idx_cases_updated_at (updated_at),
  CONSTRAINT fk_cases_patient
    FOREIGN KEY (patient_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_cases_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Patient dental cases';

-- =====================================================
-- TABLE 7: CASE TIMELINE (Case event history)
-- =====================================================
CREATE TABLE IF NOT EXISTS case_timeline (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_id BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(64) NOT NULL COMMENT 'Event type: STATUS_CHANGE, NOTE_ADDED, ATTACHMENT_ADDED, APPROVAL_REQUESTED',
  title VARCHAR(200) NULL,
  body TEXT NULL COMMENT 'Event details',
  meta_json LONGTEXT NULL COMMENT 'Additional metadata as JSON',
  created_by_user_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_case_time (case_id, created_at),
  KEY idx_case_event (case_id, event_type),
  CONSTRAINT fk_case_timeline_case
    FOREIGN KEY (case_id) REFERENCES cases(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_case_timeline_user
    FOREIGN KEY (created_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Case event timeline';

-- =====================================================
-- TABLE 8: CASE SUMMARIES (AI-generated case summaries)
-- =====================================================
CREATE TABLE IF NOT EXISTS case_summaries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_id BIGINT UNSIGNED NOT NULL,
  summary TEXT NOT NULL,
  recommendation TEXT NULL,
  confidence INT NOT NULL DEFAULT 50 COMMENT 'Confidence score 0-100',
  status ENUM('PENDING_REVIEW','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
  created_by_agent TINYINT(1) NOT NULL DEFAULT 1,
  approved_by_user_id BIGINT UNSIGNED NULL,
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_case_status (case_id, status),
  KEY idx_case_created (case_id, created_at),
  CONSTRAINT fk_case_summaries_case
    FOREIGN KEY (case_id) REFERENCES cases(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_case_summaries_approver
    FOREIGN KEY (approved_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI case summaries and recommendations';

-- =====================================================
-- TABLE 9: CASE ATTACHMENTS (Files uploaded to cases)
-- =====================================================
CREATE TABLE IF NOT EXISTS case_attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_id BIGINT UNSIGNED NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL COMMENT 'Full path to uploaded file',
  mime_type VARCHAR(120) NULL,
  uploaded_by_user_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_case_attach_case (case_id),
  KEY idx_case_attach_user (uploaded_by_user_id),
  CONSTRAINT fk_case_attach_case
    FOREIGN KEY (case_id) REFERENCES cases(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_case_attach_user
    FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Case attachments (images, documents)';

-- =====================================================
-- TABLE 10: CASE DOCTORS (Multiple doctors per case)
-- =====================================================
CREATE TABLE IF NOT EXISTS case_doctors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_id BIGINT UNSIGNED NOT NULL,
  doctor_id BIGINT UNSIGNED NOT NULL,
  role ENUM('PRIMARY','CONSULT') NOT NULL DEFAULT 'CONSULT' COMMENT 'Primary or consulting doctor',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_case_doc (case_id, doctor_id),
  KEY idx_case_doc_doc (doctor_id),
  CONSTRAINT fk_case_doctors_case
    FOREIGN KEY (case_id) REFERENCES cases(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_case_doctors_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Doctors assigned to cases';

-- =====================================================
-- TABLE 11: APPOINTMENTS
-- =====================================================
CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_uid VARCHAR(64) NOT NULL UNIQUE,
  appointment_code VARCHAR(64) NOT NULL UNIQUE COMMENT 'Human-readable appointment code',
  patient_id BIGINT UNSIGNED NOT NULL,
  doctor_id BIGINT UNSIGNED NOT NULL,
  scheduled_date DATE NOT NULL,
  scheduled_time TIME NOT NULL,
  predicted_duration_min INT NULL COMMENT 'Expected duration in minutes',
  scheduled_end_time TIME NULL COMMENT 'Calculated end time',
  follow_up_required TINYINT(1) NOT NULL DEFAULT 0,
  follow_up_date DATE NULL,
  type VARCHAR(120) NOT NULL DEFAULT 'General' COMMENT 'Appointment type',
  status VARCHAR(32) NOT NULL DEFAULT 'Requested' COMMENT 'Status: Requested, Confirmed, Completed, Cancelled, No-show',
  operatory_id BIGINT UNSIGNED NULL,
  clinic_id BIGINT UNSIGNED NULL COMMENT 'For multi-clinic support',
  actual_checkin_at DATETIME NULL,
  actual_start_at DATETIME NULL,
  actual_end_at DATETIME NULL,
  linked_case_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_appointments_uid (appointment_uid),
  UNIQUE KEY uq_appointments_code (appointment_code),
  KEY idx_appt_date_time (scheduled_date, scheduled_time),
  KEY idx_appt_doctor_date (doctor_id, scheduled_date),
  KEY idx_appt_patient_date (patient_id, scheduled_date),
  KEY idx_appt_status (status),
  KEY idx_appt_operatory (operatory_id),
  KEY idx_appt_linked_case (linked_case_id),
  CONSTRAINT fk_appt_patient
    FOREIGN KEY (patient_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_appt_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_appt_operatory
    FOREIGN KEY (operatory_id) REFERENCES operatories(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_appt_case
    FOREIGN KEY (linked_case_id) REFERENCES cases(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Patient appointments';

-- =====================================================
-- TABLE 12: APPOINTMENT AUDIT LOGS
-- =====================================================
CREATE TABLE IF NOT EXISTS appointment_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id BIGINT UNSIGNED NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL COMMENT 'User who made the change',
  action VARCHAR(64) NOT NULL COMMENT 'Action taken: CREATE, UPDATE, CANCEL, etc.',
  note TEXT NULL COMMENT 'Change details',
  meta_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_appt (appointment_id),
  KEY idx_audit_actor (actor_user_id),
  CONSTRAINT fk_audit_appt
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_audit_actor
    FOREIGN KEY (actor_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Appointment change history';

-- =====================================================
-- TABLE 13: VISITS (Clinical visit records)
-- =====================================================
CREATE TABLE IF NOT EXISTS visits (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  visit_uid VARCHAR(64) NOT NULL UNIQUE,
  appointment_id BIGINT UNSIGNED NULL,
  linked_case_id BIGINT UNSIGNED NULL,
  patient_id BIGINT UNSIGNED NOT NULL,
  doctor_id BIGINT UNSIGNED NOT NULL,
  status ENUM('OPEN','CLOSED','CANCELLED') NOT NULL DEFAULT 'OPEN',
  chief_complaint VARCHAR(255) NULL COMMENT 'Patient chief complaint',
  clinical_notes TEXT NULL COMMENT 'Clinical examination notes',
  diagnosis_text VARCHAR(255) NULL COMMENT 'Diagnosed condition',
  procedures_json LONGTEXT NULL COMMENT 'JSON: procedures performed',
  vitals_json LONGTEXT NULL COMMENT 'JSON: vital signs',
  findings_json LONGTEXT NULL COMMENT 'JSON: clinical findings',
  started_at DATETIME NULL,
  ended_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_visits_uid (visit_uid),
  KEY idx_visits_appt (appointment_id),
  KEY idx_visits_case (linked_case_id),
  KEY idx_visits_patient (patient_id),
  KEY idx_visits_doctor (doctor_id),
  KEY idx_visits_status (status),
  KEY idx_visits_created (created_at),
  CONSTRAINT fk_visits_patient
    FOREIGN KEY (patient_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_visits_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_visits_appt
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_visits_case
    FOREIGN KEY (linked_case_id) REFERENCES cases(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Clinical visit records';

-- =====================================================
-- TABLE 14: VISIT PROCEDURES
-- =====================================================
CREATE TABLE IF NOT EXISTS visit_procedures (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  visit_id BIGINT UNSIGNED NOT NULL,
  procedure_code VARCHAR(64) NOT NULL COMMENT 'Reference to procedure_catalog',
  tooth VARCHAR(16) NULL COMMENT 'Tooth number/identifier',
  surface VARCHAR(32) NULL COMMENT 'Surface worked on',
  qty INT NOT NULL DEFAULT 1,
  predicted_duration_min INT NULL,
  actual_duration_min INT NULL,
  unit_price DECIMAL(10,2) NULL,
  amount DECIMAL(10,2) NULL COMMENT 'Total procedure cost',
  notes VARCHAR(255) NULL,
  meta_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vp_visit (visit_id),
  KEY idx_vp_code (procedure_code),
  CONSTRAINT fk_vp_visit
    FOREIGN KEY (visit_id) REFERENCES visits(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Procedures performed in visits';

-- =====================================================
-- TABLE 15: PROCEDURE CATALOG
-- =====================================================
CREATE TABLE IF NOT EXISTS procedure_catalog (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL UNIQUE COMMENT 'Procedure code (e.g., "FILLING", "ROOT_CANAL")',
  name VARCHAR(120) NOT NULL COMMENT 'Procedure name',
  default_price DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT 'Default procedure cost',
  PRIMARY KEY (id),
  UNIQUE KEY uq_proc_code (code),
  KEY idx_proc_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Dental procedures catalog';

-- =====================================================
-- TABLE 16: VENDORS (Inventory suppliers)
-- =====================================================
CREATE TABLE IF NOT EXISTS vendors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vendor_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory vendors/suppliers';

-- =====================================================
-- TABLE 17: INVENTORY ITEMS
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_code VARCHAR(64) NOT NULL UNIQUE COMMENT 'Unique item code',
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Uncategorized' COMMENT 'Item category',
  stock INT NOT NULL DEFAULT 0 COMMENT 'Current stock quantity',
  status VARCHAR(32) NOT NULL DEFAULT 'Healthy' COMMENT 'Status: Healthy, Low Stock, Critical, Expired',
  reorder_threshold INT NULL DEFAULT 0 COMMENT 'Minimum stock level',
  target_stock INT NULL COMMENT 'Target stock level',
  expiry_date DATE NULL COMMENT 'Expiry date',
  vendor_id BIGINT UNSIGNED NULL,
  unit_cost DECIMAL(10,2) NULL COMMENT 'Cost per unit',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_inventory_item_code (item_code),
  KEY idx_inventory_name (name),
  KEY idx_inventory_category (category),
  KEY idx_inventory_stock (stock),
  KEY idx_inventory_vendor (vendor_id),
  KEY idx_inventory_expiry (expiry_date),
  CONSTRAINT fk_inventory_vendor
    FOREIGN KEY (vendor_id) REFERENCES vendors(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory items';

-- =====================================================
-- TABLE 18: PROCEDURE CONSUMABLES
-- =====================================================
CREATE TABLE IF NOT EXISTS procedure_consumables (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  procedure_type VARCHAR(120) NOT NULL COMMENT 'Procedure type',
  item_code VARCHAR(64) NOT NULL COMMENT 'Item code required',
  qty INT NOT NULL DEFAULT 1 COMMENT 'Quantity per procedure',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_proc_item (procedure_type, item_code),
  KEY idx_pc_proc (procedure_type),
  KEY idx_pc_item (item_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Consumables required per procedure';

-- =====================================================
-- TABLE 19: VISIT CONSUMABLES
-- =====================================================
CREATE TABLE IF NOT EXISTS visit_consumables (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  visit_id BIGINT UNSIGNED NOT NULL,
  appointment_id BIGINT UNSIGNED NULL,
  doctor_id BIGINT UNSIGNED NULL,
  item_code VARCHAR(64) NOT NULL,
  qty_used INT NOT NULL DEFAULT 0 COMMENT 'Quantity used',
  source ENUM('AUTO','MANUAL','ADJUSTMENT') NOT NULL DEFAULT 'AUTO' COMMENT 'How quantity was recorded',
  note VARCHAR(255) NULL,
  meta_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vc_visit (visit_id),
  KEY idx_vc_appt (appointment_id),
  KEY idx_vc_doctor (doctor_id),
  KEY idx_vc_item (item_code),
  KEY idx_vc_created (created_at),
  CONSTRAINT fk_vc_visit
    FOREIGN KEY (visit_id) REFERENCES visits(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_vc_appt
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_vc_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Consumables used in visits';

-- =====================================================
-- TABLE 20: INVENTORY USAGE LOGS
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_usage_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id BIGINT UNSIGNED NULL,
  visit_id BIGINT UNSIGNED NULL,
  doctor_id BIGINT UNSIGNED NULL,
  item_code VARCHAR(64) NULL,
  qty_used INT NOT NULL DEFAULT 0,
  source ENUM('AUTO','MANUAL','ADJUSTMENT') NOT NULL DEFAULT 'AUTO',
  meta_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_usage_appt (appointment_id),
  KEY idx_usage_visit (visit_id),
  KEY idx_usage_doctor (doctor_id),
  KEY idx_usage_item (item_code),
  CONSTRAINT fk_usage_appt
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_usage_visit
    FOREIGN KEY (visit_id) REFERENCES visits(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_usage_doctor
    FOREIGN KEY (doctor_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory usage tracking';

-- =====================================================
-- TABLE 21: INVENTORY USAGE DAILY (Analytics)
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_usage_daily (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usage_date DATE NOT NULL,
  doctor_id BIGINT UNSIGNED NULL,
  procedure_code VARCHAR(64) NULL,
  item_code VARCHAR(64) NOT NULL,
  qty_used INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usage_daily (usage_date, doctor_id, procedure_code, item_code),
  KEY idx_usage_date (usage_date),
  KEY idx_usage_doctor (doctor_id),
  KEY idx_usage_proc (procedure_code),
  KEY idx_usage_item (item_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Daily inventory usage analytics';

-- =====================================================
-- TABLE 22: INVENTORY ALERTS
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_alerts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_code VARCHAR(64) NULL,
  alert_type ENUM('LOW_STOCK','EXPIRING_SOON','EXPIRED','ANOMALY') NOT NULL,
  message TEXT NOT NULL COMMENT 'Alert message',
  status ENUM('OPEN','ACK','CLOSED') NOT NULL DEFAULT 'OPEN' COMMENT 'Alert status',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_item_type (item_code, alert_type),
  KEY idx_type_status (alert_type, status),
  KEY idx_alert_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory alerts and notifications';

-- =====================================================
-- TABLE 23: INVENTORY ANOMALY LOGS
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_anomaly_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  doctor_id BIGINT UNSIGNED NULL,
  item_code VARCHAR(64) NULL,
  qty INT NULL COMMENT 'Actual quantity used',
  avg_30d DECIMAL(10,2) NULL COMMENT '30-day average usage',
  appointment_id BIGINT UNSIGNED NULL,
  visit_id BIGINT UNSIGNED NULL,
  note VARCHAR(255) NULL COMMENT 'Anomaly description',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_anom_doctor (doctor_id),
  KEY idx_anom_item (item_code),
  KEY idx_anom_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory usage anomalies detected by agent';

-- =====================================================
-- TABLE 24: PURCHASE ORDERS
-- =====================================================
CREATE TABLE IF NOT EXISTS purchase_orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vendor_id BIGINT UNSIGNED NOT NULL,
  status ENUM('DRAFT','SENT','RECEIVED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  requested_by_user_id BIGINT UNSIGNED NULL COMMENT 'Admin/user who requested',
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vendor_status (vendor_id, status),
  KEY idx_po_requested_by (requested_by_user_id),
  CONSTRAINT fk_po_vendor
    FOREIGN KEY (vendor_id) REFERENCES vendors(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_po_requested_by
    FOREIGN KEY (requested_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inventory purchase orders';

-- =====================================================
-- TABLE 25: PURCHASE ORDER ITEMS
-- =====================================================
CREATE TABLE IF NOT EXISTS purchase_order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  purchase_order_id BIGINT UNSIGNED NOT NULL,
  item_code VARCHAR(64) NOT NULL,
  qty INT NOT NULL COMMENT 'Quantity ordered',
  unit_price DECIMAL(10,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_po_item (purchase_order_id, item_code),
  KEY idx_po (purchase_order_id),
  CONSTRAINT fk_poi_po
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Items in purchase orders';

-- =====================================================
-- TABLE 26: IDEMPOTENCY LOCKS
-- =====================================================
CREATE TABLE IF NOT EXISTS idempotency_locks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  lock_key VARCHAR(190) NOT NULL UNIQUE COMMENT 'Unique lock identifier',
  locked_by VARCHAR(64) NOT NULL COMMENT 'Process/agent holding lock',
  expires_at DATETIME NOT NULL COMMENT 'Lock expiration time',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lock_key (lock_key),
  KEY idx_expires_at (expires_at),
  KEY idx_locked_by (locked_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Idempotency locks for atomic operations';

-- =====================================================
-- TABLE 27: INVOICES (Billing)
-- =====================================================
CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id BIGINT UNSIGNED NOT NULL,
  issue_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT 'Total invoice amount',
  status ENUM('Pending','Paid','Overdue') NOT NULL DEFAULT 'Pending',
  claim_status VARCHAR(32) NULL COMMENT 'Insurance claim status',
  insurance_status VARCHAR(32) NULL,
  claim_submitted_at DATETIME NULL,
  claim_rejected_at DATETIME NULL,
  claim_denied_at DATETIME NULL,
  paid_date DATE NULL,
  appointment_id BIGINT UNSIGNED NULL,
  invoice_type ENUM('PROVISIONAL','FINAL') NOT NULL DEFAULT 'FINAL',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inv_patient (patient_id),
  KEY idx_inv_issue_date (issue_date),
  KEY idx_inv_status (status),
  KEY idx_inv_paid_date (paid_date),
  KEY idx_inv_appt (appointment_id),
  CONSTRAINT fk_inv_patient
    FOREIGN KEY (patient_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_inv_appt
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Patient invoices';

-- =====================================================
-- TABLE 28: INVOICE ITEMS
-- =====================================================
CREATE TABLE IF NOT EXISTS invoice_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_id BIGINT UNSIGNED NOT NULL,
  visit_procedure_id BIGINT UNSIGNED NULL,
  code VARCHAR(64) NOT NULL COMMENT 'Procedure code',
  description VARCHAR(200) NULL,
  qty INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT 'qty * unit_price',
  item_type ENUM('PROCEDURE', 'MATERIAL', 'APPARATUS') DEFAULT 'PROCEDURE' COMMENT 'Type of invoice item',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inv_items_invoice (invoice_id),
  KEY idx_inv_items_code (code),
  KEY idx_inv_items_vpid (visit_procedure_id),
  CONSTRAINT fk_inv_items_invoice
    FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_invoice_items_vpid
    FOREIGN KEY (visit_procedure_id) REFERENCES visit_procedures(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Line items in invoices';

-- =====================================================
-- TABLE 29: REVENUE ANALYTICS DAILY
-- =====================================================
CREATE TABLE IF NOT EXISTS revenue_analytics_daily (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usage_date DATE NOT NULL,
  doctor_id BIGINT UNSIGNED NULL,
  procedure_code VARCHAR(64) NULL,
  total_revenue DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Daily revenue',
  total_qty DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Procedures performed',
  appointment_count INT NOT NULL DEFAULT 0,
  chair_minutes INT NOT NULL DEFAULT 0 COMMENT 'Total chair time',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rev_daily (usage_date, doctor_id, procedure_code),
  KEY idx_rev_date (usage_date),
  KEY idx_rev_doctor (doctor_id),
  KEY idx_rev_proc (procedure_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Daily revenue analytics';

-- =====================================================
-- TABLE 30: REVENUE INSIGHTS
-- =====================================================
CREATE TABLE IF NOT EXISTS revenue_insights (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  as_of_date DATE NOT NULL,
  insight_type VARCHAR(64) NULL COMMENT 'Type of insight generated',
  range_label VARCHAR(16) NULL COMMENT 'Time range: DAILY, WEEKLY, MONTHLY',
  summary TEXT NULL COMMENT 'Text summary',
  raw_json LONGTEXT NULL COMMENT 'Raw data as JSON',
  forecast_json LONGTEXT NULL COMMENT 'Revenue forecast',
  kpi_json LONGTEXT NULL COMMENT 'Key performance indicators',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rev_as_of_type (as_of_date, insight_type, range_label),
  KEY idx_rev_date (as_of_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI-generated revenue insights';

-- =====================================================
-- TABLE 31: AGENT EVENTS (Event queue for background workers)
-- =====================================================
CREATE TABLE IF NOT EXISTS agent_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_type VARCHAR(64) NOT NULL COMMENT 'Event type: AppointmentMonitor, InventoryAgent, RevenueAgent, etc.',
  payload_json LONGTEXT NULL COMMENT 'Event payload as JSON',
  status ENUM('NEW','PROCESSING','DONE','FAILED','DEAD') NOT NULL DEFAULT 'NEW' COMMENT 'Event status',
  priority INT NOT NULL DEFAULT 50 COMMENT 'Processing priority',
  attempts INT NOT NULL DEFAULT 0 COMMENT 'Retry attempts',
  max_attempts INT NOT NULL DEFAULT 5,
  available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When event becomes available for processing',
  locked_by VARCHAR(64) NULL COMMENT 'Worker process holding lock',
  locked_until DATETIME NULL COMMENT 'Lock expiration',
  correlation_id VARCHAR(64) NULL COMMENT 'Trace ID for related events',
  created_by_user_id BIGINT UNSIGNED NULL,
  last_error TEXT NULL COMMENT 'Last error message',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_status_available (status, available_at, priority, id),
  KEY idx_locked_by (locked_by),
  KEY idx_correlation (correlation_id),
  KEY idx_event_type (event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Event queue for AI agents and background workers';

-- =====================================================
-- TABLE 32: NOTIFICATIONS
-- =====================================================
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  user_role VARCHAR(16) NULL COMMENT 'Target role when user_id is NULL',
  channel ENUM('IN_APP','EMAIL','SMS','WHATSAPP','CALL') NOT NULL DEFAULT 'IN_APP',
  type VARCHAR(64) NULL COMMENT 'Notification type',
  title VARCHAR(200) NULL,
  message TEXT NOT NULL,
  status ENUM('NEW','PENDING','SENT','FAILED','READ') NOT NULL DEFAULT 'NEW',
  scheduled_at DATETIME NULL COMMENT 'When to send',
  priority INT NOT NULL DEFAULT 100 COMMENT 'Priority level',
  related_entity_type VARCHAR(40) NULL COMMENT 'Related entity: APPOINTMENT, CASE, INVOICE',
  related_entity_id BIGINT NULL COMMENT 'Related entity ID',
  template_key VARCHAR(64) NULL COMMENT 'Notification template key',
  template_vars_json LONGTEXT NULL COMMENT 'Template variables',
  meta_json LONGTEXT NULL COMMENT 'Additional metadata',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  read_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user (user_id),
  KEY idx_role (user_role),
  KEY idx_status (status),
  KEY idx_type (type),
  KEY idx_scheduled (scheduled_at),
  KEY idx_created_at (created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='User notifications';

-- =====================================================
-- SEED DATA
-- =====================================================

-- Seed default clinic settings
INSERT IGNORE INTO clinic_settings (id, clinic_name, timezone)
VALUES (1, 'My Dental Clinic', 'Asia/Kolkata');

-- Seed operatories
INSERT IGNORE INTO operatories (id, name, is_active) VALUES
  (1, 'Room 1', 1),
  (2, 'Room 2', 1),
  (3, 'OT-A', 1);

-- Seed procedure catalog
INSERT IGNORE INTO procedure_catalog (code, name, default_price) VALUES
  ('GENERAL', 'General consultation', 500.00),
  ('SCALING', 'Scaling', 1000.00),
  ('FILLING', 'Filling', 1500.00),
  ('ROOT_CANAL', 'Root canal treatment', 5000.00),
  ('EXTRACTION', 'Tooth extraction', 2000.00),
  ('IMPLANT', 'Implant placement', 15000.00),
  ('CROWN', 'Crown', 3000.00),
  ('BRIDGE', 'Bridge', 4000.00),
  ('DENTURE', 'Denture', 5000.00),
  ('WHITENING', 'Teeth whitening', 2000.00);

-- Seed sample inventory items
INSERT IGNORE INTO inventory_items (item_code, name, category, stock, reorder_threshold, target_stock) VALUES
  ('AMALGAM-001', 'Amalgam Restoration Material', 'Materials', 50, 10, 50),
  ('COMPOSITE-001', 'Composite Resin White', 'Materials', 30, 5, 30),
  ('GI-001', 'Glass Ionomer Cement', 'Materials', 20, 5, 20),
  ('ENDO-FILE-001', 'Endodontic Files Set', 'Instruments', 10, 2, 10),
  ('BURS-001', 'Diamond Burs Assortment', 'Instruments', 15, 3, 15),
  ('SYRINGES-001', 'Disposable Syringes 3ml', 'Consumables', 100, 20, 100),
  ('NEEDLES-001', 'Needles 27G', 'Consumables', 200, 50, 200),
  ('GLOVES-001', 'Nitrile Gloves Box', 'PPE', 50, 10, 50),
  ('MASKS-001', '3-Ply Face Masks Box', 'PPE', 30, 10, 30),
  ('GAUZE-001', 'Gauze Pads 2x2', 'Supplies', 100, 20, 100);

-- Seed role permissions
INSERT IGNORE INTO role_permissions (role, permissions_json) VALUES
  ('Admin', '{"admin_all": true, "dashboard": true, "users": true, "clinic_settings": true, "reports": true}'),
  ('Doctor', '{"doctor_portal": true, "cases": true, "appointments": true, "billing_view": true, "patients": true}'),
  ('Assistant', '{"assistant_portal": true, "inventory": true, "appointments": true, "scheduling": true}'),
  ('Patient', '{"patient_portal": true, "appointments_book": true, "appointments_view": true, "billing": true, "documents": true}');

-- Insert initial monitor event to start appointment monitoring
INSERT IGNORE INTO agent_events (event_type, payload_json, status, available_at)
VALUES ('AppointmentMonitorTick', '{"_description": "Periodic appointment monitor tick"}', 'NEW', NOW());

-- =====================================================
-- END OF DATABASE SCHEMA
-- =====================================================
-- Schema created successfully with all tables for:
--   • User Management (Users, Auth)
--   • Case Tracking (Cases, Timelines, Attachments)
--   • Appointments (Scheduling, Auditing)
--   • Clinical Records (Visits, Procedures, Consumables)
--   • Inventory Management (Items, Alerts, Purchase Orders)
--   • Billing (Invoices, Revenue Analytics)
--   • AI Agent Events (Event Queue, Notifications)
--
-- All tables use InnoDB with proper indexing and foreign keys.
-- Compatible with timezone: Asia/Kolkata (+05:30)
-- =====================================================
