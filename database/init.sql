CREATE DATABASE IF NOT EXISTS pharmacy_rag
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE pharmacy_rag;

SET NAMES utf8mb4;

-- 1. 系统用户表（普通咨询用户 USER / 药房管理员 ADMIN）
CREATE TABLE IF NOT EXISTS sys_user (
  id BIGINT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(120) NOT NULL,
  display_name VARCHAR(80) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'USER',
  phone VARCHAR(30) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_sys_user_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. 药品分类表
CREATE TABLE IF NOT EXISTS drug_category (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_drug_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. 药品说明书主表（结构化适应症/用法用量/禁忌/不良反应/注意事项/相互作用/贮藏）
CREATE TABLE IF NOT EXISTS drug (
  id BIGINT NOT NULL AUTO_INCREMENT,
  category_id BIGINT NOT NULL,
  generic_name VARCHAR(120) NOT NULL,
  brand_name VARCHAR(120) DEFAULT NULL,
  approval_no VARCHAR(80) DEFAULT NULL,
  dosage_form VARCHAR(80) DEFAULT NULL,
  specification VARCHAR(120) DEFAULT NULL,
  manufacturer VARCHAR(150) DEFAULT NULL,
  rx_type VARCHAR(20) NOT NULL DEFAULT 'RX',
  aliases VARCHAR(255) DEFAULT NULL,
  indications TEXT,
  dosage_usage TEXT,
  contraindications TEXT,
  adverse_reactions TEXT,
  precautions TEXT,
  interactions TEXT,
  storage TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  current_version INT NOT NULL DEFAULT 1,
  updated_by VARCHAR(60) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_drug_category (category_id),
  KEY idx_drug_status (status),
  KEY idx_drug_generic_name (generic_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. 药品知识库版本快照记录表
CREATE TABLE IF NOT EXISTS drug_version (
  id BIGINT NOT NULL AUTO_INCREMENT,
  drug_id BIGINT NOT NULL,
  version_no INT NOT NULL,
  change_summary VARCHAR(255) DEFAULT NULL,
  operator VARCHAR(60) DEFAULT NULL,
  snapshot_json LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_drug_version_drug (drug_id, version_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. 用户常用药登记表（用于问答时自动检查重复用药与相互作用风险）
CREATE TABLE IF NOT EXISTS user_medication (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  drug_id BIGINT DEFAULT NULL,
  drug_name VARCHAR(120) NOT NULL,
  dosage VARCHAR(120) DEFAULT NULL,
  frequency VARCHAR(80) DEFAULT NULL,
  start_date VARCHAR(30) DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user_med_user (user_id, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. 咨询历史与问答审计日志表
CREATE TABLE IF NOT EXISTS consultation_log (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  username VARCHAR(50) DEFAULT NULL,
  question TEXT NOT NULL,
  normalized_question VARCHAR(255) DEFAULT NULL,
  search_mode VARCHAR(20) DEFAULT 'AUTO',
  answer LONGTEXT NOT NULL,
  matched_drugs_json TEXT,
  citations_json LONGTEXT,
  contraindication_alerts_json LONGTEXT,
  interaction_alerts_json LONGTEXT,
  personal_alerts_json TEXT,
  out_of_scope TINYINT(1) NOT NULL DEFAULT 0,
  out_of_scope_reason VARCHAR(255) DEFAULT NULL,
  confidence_score DOUBLE DEFAULT 0,
  llm_mode VARCHAR(30) DEFAULT NULL,
  model_name VARCHAR(80) DEFAULT NULL,
  latency_ms INT DEFAULT 0,
  feedback_rating INT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_consultation_user (user_id, created_at),
  KEY idx_consultation_oos (out_of_scope, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. 问题反馈表
CREATE TABLE IF NOT EXISTS consultation_feedback (
  id BIGINT NOT NULL AUTO_INCREMENT,
  consultation_id BIGINT DEFAULT NULL,
  user_id BIGINT NOT NULL,
  username VARCHAR(50) DEFAULT NULL,
  rating INT NOT NULL DEFAULT 1,
  category VARCHAR(50) NOT NULL DEFAULT 'OTHER',
  comment TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  admin_reply VARCHAR(255) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_feedback_user (user_id),
  KEY idx_feedback_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. 知识库缺失问题收集表
CREATE TABLE IF NOT EXISTS knowledge_gap (
  id BIGINT NOT NULL AUTO_INCREMENT,
  question VARCHAR(500) NOT NULL,
  extracted_topic VARCHAR(120) DEFAULT NULL,
  source_type VARCHAR(30) NOT NULL DEFAULT 'OUT_OF_SCOPE',
  hit_count INT NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  resolution_note VARCHAR(255) DEFAULT NULL,
  last_asked_by VARCHAR(50) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_gap_status_hits (status, hit_count)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
