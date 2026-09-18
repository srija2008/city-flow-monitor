-- ============================================================
-- SMART CITY TRAFFIC SENSOR SYSTEM — database script (MySQL)
-- Run:  mysql -u root -p < database/traffic_database.sql
-- ============================================================

DROP DATABASE IF EXISTS traffic_db;
CREATE DATABASE traffic_db;
USE traffic_db;

-- ---------- 1. sensors ----------
CREATE TABLE sensors (
    sensor_id   VARCHAR(10)  PRIMARY KEY,
    road_name   VARCHAR(60)  NOT NULL,
    location    VARCHAR(60)  NOT NULL,          -- junction
    status      ENUM('ONLINE','OFFLINE','WARNING') NOT NULL DEFAULT 'ONLINE'
);

-- ---------- 2. roads (edges of the city graph) ----------
CREATE TABLE roads (
    road_id        INT PRIMARY KEY,
    road_name      VARCHAR(60) NOT NULL UNIQUE,
    start_junction VARCHAR(60) NOT NULL,
    end_junction   VARCHAR(60) NOT NULL,
    distance_km    DECIMAL(5,2) NOT NULL,
    travel_minutes INT NOT NULL
);

-- ---------- 3. traffic_readings ----------
CREATE TABLE traffic_readings (
    reading_id       INT AUTO_INCREMENT PRIMARY KEY,
    sensor_id        VARCHAR(10) NOT NULL,
    road_name        VARCHAR(60) NOT NULL,
    reading_time     DATETIME    NOT NULL,
    vehicle_count    INT         NOT NULL,
    average_speed    DECIMAL(5,1) NOT NULL,
    congestion_level ENUM('LOW','MEDIUM','HIGH') NOT NULL,
    CONSTRAINT fk_reading_sensor FOREIGN KEY (sensor_id)
        REFERENCES sensors(sensor_id) ON DELETE CASCADE,
    INDEX idx_road_time (road_name, reading_time)
);

-- ---------- 4. predictions (written by the Python ML module) ----------
CREATE TABLE predictions (
    prediction_id           INT AUTO_INCREMENT PRIMARY KEY,
    road_name               VARCHAR(60) NOT NULL,
    prediction_time         DATETIME    NOT NULL,
    predicted_vehicle_count INT         NOT NULL,
    predicted_speed         DECIMAL(5,1) NOT NULL,
    congestion_level        ENUM('LOW','MEDIUM','HIGH') NOT NULL,
    confidence              DECIMAL(5,2) NOT NULL,
    UNIQUE KEY uq_road_time (road_name, prediction_time)
);

-- ============================================================
-- SAMPLE DATA
-- ============================================================

INSERT INTO roads VALUES
 (1 ,'Main Road',      'Junction A','Junction B', 3.20, 5),
 (2 ,'Market Road',    'Junction A','Junction C', 4.10, 7),
 (3 ,'College Road',   'Junction B','Junction D', 5.00, 8),
 (4 ,'Ring Road',      'Junction C','Junction D', 6.40, 9),
 (5 ,'Station Road',   'Junction B','Junction C', 2.80, 4),
 (6 ,'Temple Street',  'Junction D','Junction E', 2.20, 4),
 (7 ,'Industrial Road','Junction E','Junction F', 7.50,11),
 (8 ,'Lake View Road', 'Junction C','Junction G', 3.90, 6),
 (9 ,'Airport Highway','Junction F','Junction H',12.60,14),
 (10,'Hospital Road',  'Junction G','Junction H', 4.40, 7);

INSERT INTO sensors VALUES
 ('S01','Main Road',      'Junction A','ONLINE'),
 ('S02','Market Road',    'Junction A','ONLINE'),
 ('S03','College Road',   'Junction B','ONLINE'),
 ('S04','Ring Road',      'Junction C','ONLINE'),
 ('S05','Station Road',   'Junction B','ONLINE'),
 ('S06','Temple Street',  'Junction D','ONLINE'),
 ('S07','Industrial Road','Junction E','WARNING'),
 ('S08','Lake View Road', 'Junction C','ONLINE'),
 ('S09','Airport Highway','Junction F','ONLINE'),
 ('S10','Hospital Road',  'Junction G','OFFLINE');

-- Peak-hour and off-peak readings for one full demo day
INSERT INTO traffic_readings (sensor_id, road_name, reading_time, vehicle_count, average_speed, congestion_level) VALUES
 ('S01','Main Road','2026-09-18 08:00:00',400,32.0,'MEDIUM'),
 ('S01','Main Road','2026-09-18 08:15:00',450,28.0,'MEDIUM'),
 ('S01','Main Road','2026-09-18 08:30:00',500,24.0,'MEDIUM'),
 ('S01','Main Road','2026-09-18 08:45:00',550,21.0,'HIGH'),
 ('S01','Main Road','2026-09-18 09:00:00',720,18.0,'HIGH'),
 ('S01','Main Road','2026-09-18 13:00:00',280,38.0,'MEDIUM'),
 ('S01','Main Road','2026-09-18 18:30:00',690,19.0,'HIGH'),
 ('S01','Main Road','2026-09-18 22:00:00',120,46.0,'LOW'),
 ('S02','Market Road','2026-09-18 09:00:00',430,32.0,'MEDIUM'),
 ('S02','Market Road','2026-09-18 18:30:00',610,20.0,'HIGH'),
 ('S02','Market Road','2026-09-18 22:00:00',110,44.0,'LOW'),
 ('S03','College Road','2026-09-18 09:00:00',180,45.0,'LOW'),
 ('S03','College Road','2026-09-18 17:45:00',390,30.0,'MEDIUM'),
 ('S04','Ring Road','2026-09-18 09:00:00',520,34.0,'MEDIUM'),
 ('S04','Ring Road','2026-09-18 18:30:00',660,26.0,'HIGH'),
 ('S05','Station Road','2026-09-18 09:00:00',480,22.0,'HIGH'),
 ('S05','Station Road','2026-09-18 15:00:00',240,34.0,'MEDIUM'),
 ('S06','Temple Street','2026-09-18 09:00:00',210,26.0,'MEDIUM'),
 ('S07','Industrial Road','2026-09-18 09:00:00',330,40.0,'MEDIUM'),
 ('S08','Lake View Road','2026-09-18 09:00:00',150,44.0,'LOW'),
 ('S09','Airport Highway','2026-09-18 09:00:00',540,52.0,'MEDIUM'),
 ('S09','Airport Highway','2026-09-18 19:00:00',600,44.0,'MEDIUM');

INSERT INTO predictions (road_name, prediction_time, predicted_vehicle_count, predicted_speed, congestion_level, confidence) VALUES
 ('Main Road',   '2026-09-19 09:00:00',850,18.0,'HIGH',  82.00),
 ('Market Road', '2026-09-19 18:30:00',640,21.0,'HIGH',  78.50),
 ('College Road','2026-09-19 17:45:00',410,29.0,'MEDIUM',74.20);

-- ============================================================
-- QUERIES USED BY THE PROJECT
-- ============================================================

-- Total + average + peak traffic per road (GROUP BY + aggregates + ORDER BY)
SELECT road_name,
       SUM(vehicle_count) AS total_vehicles,
       AVG(vehicle_count) AS avg_vehicles,
       AVG(average_speed) AS avg_speed,
       MAX(vehicle_count) AS peak_vehicles,
       MIN(average_speed) AS worst_speed
FROM traffic_readings
GROUP BY road_name
ORDER BY total_vehicles DESC;

-- Hourly aggregation for one road: 08:00-09:00 -> 1900 vehicles
SELECT HOUR(reading_time) AS hour_of_day,
       SUM(vehicle_count) AS vehicles
FROM traffic_readings
WHERE road_name = 'Main Road'
GROUP BY HOUR(reading_time)
ORDER BY hour_of_day;

-- Roads currently in HIGH congestion (WHERE)
SELECT road_name, vehicle_count, average_speed, reading_time
FROM traffic_readings
WHERE congestion_level = 'HIGH'
ORDER BY reading_time DESC;

-- Latest reading per road (sub-query)
SELECT t.road_name, t.vehicle_count, t.average_speed, t.congestion_level, t.reading_time
FROM traffic_readings t
JOIN (SELECT road_name, MAX(reading_time) AS mx
      FROM traffic_readings GROUP BY road_name) latest
  ON t.road_name = latest.road_name AND t.reading_time = latest.mx;

-- Sensor health count (GROUP BY on status)
SELECT status, COUNT(*) AS sensors FROM sensors GROUP BY status;
