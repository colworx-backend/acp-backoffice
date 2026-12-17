-- =====================================================================
-- NHC Chattanooga — baseline stuck investigation — READ ONLY (SELECT only)
-- Context: clinician cannot get past 3-breath baseline / cannot progress to exercise
-- Run each query separately in Workbench → Export results if needed.
-- DB: acp_pro1.3_db (prod)
-- =====================================================================

-- Q1 — Confirm facility
SELECT Facility_ID, Facility_Name
FROM tbl_facility1
WHERE Facility_Name LIKE '%Chattanooga%' OR Facility_Name LIKE '%Chatt%';


-- Q2 — ATA patients at Chattanooga (recently updated first)
SELECT p.ART_Patient_ID,
       p.Full_Name_Decrypted AS Patient_Name,
       p.Sex,
       p.Status,
       p.Created_At,
       p.Updated_At,
       (SELECT COUNT(*) FROM tbl_art_mini_ara m WHERE m.ART_Patient_ID = p.ART_Patient_ID) AS Baseline_Rows,
       (SELECT MAX(m.Created_At) FROM tbl_art_mini_ara m WHERE m.ART_Patient_ID = p.ART_Patient_ID) AS Last_Baseline,
       (SELECT COUNT(*) FROM tbl_art_spirometer_history h WHERE h.ART_Patient_ID = p.ART_Patient_ID) AS Exercise_Sessions,
       (SELECT MAX(h.Created_At) FROM tbl_art_spirometer_history h WHERE h.ART_Patient_ID = p.ART_Patient_ID) AS Last_Exercise
FROM tbl_art_patients p
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
ORDER BY p.Updated_At DESC;


-- Q3 — Baselines last 14 days (did save succeed? session linked?)
SELECT m.id,
       p.Full_Name_Decrypted AS Patient_Name,
       m.ART_Patient_ID,
       m.Game_Type,
       CASE
         WHEN m.Game_Type IN ('0','7') THEN 'Golf/FEV1'
         WHEN m.Game_Type IN ('6','10') THEN 'Blowfish/FIVC'
         ELSE CONCAT('Game ', m.Game_Type)
       END AS Game,
       m.Baseline_Type,
       m.Baseline_Value_L,
       m.Highest_FEV1_L,
       m.Average_FEV1_L,
       m.Highest_FIVC_L,
       m.Average_FIVC_L,
       m.Session_ID,
       CASE WHEN m.Session_ID IS NULL OR m.Session_ID = '' THEN 'NO_SESSION' ELSE 'HAS_SESSION' END AS Session_Flag,
       m.Created_At,
       LEFT(COALESCE(m.Trial_Values_JSON, ''), 300) AS Trials_Preview
FROM tbl_art_mini_ara m
JOIN tbl_art_patients p ON p.ART_Patient_ID = m.ART_Patient_ID
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
  AND m.Created_At >= NOW() - INTERVAL 14 DAY
ORDER BY m.Created_At DESC;


-- Q4 — Summary: baselines vs exercise last 14 days (stuck = baseline without exercise same day?)
SELECT
  COUNT(*) AS Baselines_14d,
  COUNT(DISTINCT m.ART_Patient_ID) AS Patients_With_Baseline,
  SUM(CASE WHEN m.Session_ID IS NULL OR m.Session_ID = '' THEN 1 ELSE 0 END) AS Baselines_Missing_Session_ID,
  SUM(CASE WHEN CAST(m.Baseline_Value_L AS DECIMAL(10,3)) > 0 THEN 1 ELSE 0 END) AS Baselines_With_Value,
  (SELECT COUNT(*)
     FROM tbl_art_spirometer_history h
     JOIN tbl_art_patients p2 ON p2.ART_Patient_ID = h.ART_Patient_ID
     JOIN tbl_facility1 f2
       ON CONVERT(p2.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
        = CONVERT(f2.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
    WHERE f2.Facility_Name LIKE '%Chattanooga%'
      AND h.Created_At >= NOW() - INTERVAL 14 DAY
      AND h.Game_Type IN (0,6,7,10)) AS Exercise_Sessions_14d
FROM tbl_art_mini_ara m
JOIN tbl_art_patients p ON p.ART_Patient_ID = m.ART_Patient_ID
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
  AND m.Created_At >= NOW() - INTERVAL 14 DAY;


-- Q5 — Baseline saved but NO exercise session within 2 hours (classic "can't progress")
SELECT m.Created_At AS Baseline_At,
       p.Full_Name_Decrypted AS Patient_Name,
       m.Game_Type,
       m.Baseline_Value_L,
       m.Session_ID AS Baseline_Session_ID,
       (
         SELECT MIN(h.Created_At)
         FROM tbl_art_spirometer_history h
         WHERE h.ART_Patient_ID = m.ART_Patient_ID
           AND h.Game_Type = CAST(m.Game_Type AS UNSIGNED)
           AND h.Created_At BETWEEN m.Created_At AND m.Created_At + INTERVAL 2 HOUR
       ) AS Exercise_Within_2h
FROM tbl_art_mini_ara m
JOIN tbl_art_patients p ON p.ART_Patient_ID = m.ART_Patient_ID
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
  AND m.Created_At >= NOW() - INTERVAL 14 DAY
HAVING Exercise_Within_2h IS NULL
ORDER BY m.Created_At DESC;


-- Q6 — Exercise sessions last 14 days (by game)
SELECT h.Game_Type,
       CASE
         WHEN h.Game_Type IN (0,7) THEN 'Golf/FEV1'
         WHEN h.Game_Type IN (6,10) THEN 'Blowfish/FIVC'
         ELSE CONCAT('Game ', h.Game_Type)
       END AS Game,
       COUNT(*) AS Sessions,
       COUNT(DISTINCT h.ART_Patient_ID) AS Patients,
       MIN(h.Created_At) AS First_At,
       MAX(h.Created_At) AS Last_At
FROM tbl_art_spirometer_history h
JOIN tbl_art_patients p ON p.ART_Patient_ID = h.ART_Patient_ID
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
  AND h.Created_At >= NOW() - INTERVAL 14 DAY
GROUP BY h.Game_Type
ORDER BY Sessions DESC;


-- Q7 — Clinicians: Suzanne / Nick (directory lookup)
SELECT User_ID, First_Name, Last_Name, Username, Email
FROM tbl_user_directory
WHERE First_Name LIKE '%Suzanne%'
   OR Last_Name LIKE '%Roche%'
   OR Last_Name LIKE '%Dalton%'
   OR First_Name LIKE '%Nick%'
   OR CONCAT(First_Name, ' ', Last_Name) LIKE '%Roche%'
LIMIT 50;


-- Q8 — Their recent login sessions (replace User_IDs from Q7 if needed)
-- Example after you paste IDs:
-- WHERE s.User_ID IN ('uuid-1', 'uuid-2')
SELECT s.Session_ID,
       s.User_ID,
       COALESCE(NULLIF(TRIM(CONCAT_WS(' ', u.First_Name, u.Last_Name)), ''), s.User_ID) AS Clinician,
       s.Device_Model,
       s.OS_version,
       s.APP_version,
       s.Session_Date_Time,
       s.Session_Created_Date,
       s.PROID
FROM tbl_ga_login_sessions s
LEFT JOIN tbl_user_directory u
  ON CONVERT(u.User_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(s.User_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE (
        u.First_Name LIKE '%Suzanne%' OR u.Last_Name LIKE '%Roche%' OR u.Last_Name LIKE '%Dalton%'
     OR u.First_Name LIKE '%Nick%'
      )
  AND (s.Session_Created_Date >= NOW() - INTERVAL 14 DAY
       OR s.Session_Date_Time >= NOW() - INTERVAL 14 DAY)
ORDER BY s.Session_Created_Date DESC
LIMIT 50;


-- Q9 — Crash logs mentioning baseline / pre-exercise / ARA (last ~14d if date parses)
SELECT c.Log_ID,
       COALESCE(NULLIF(TRIM(CONCAT_WS(' ', u.First_Name, u.Last_Name)), ''), c.User_ID) AS Who,
       c.Screen_Name,
       c.APP_version,
       c.Device_Model,
       c.OS_version,
       c.Local_Date_Time,
       LEFT(COALESCE(c.Crash_Log, ''), 250) AS Crash_Preview
FROM tbl_ga_crash_log c
LEFT JOIN tbl_user_directory u
  ON CONVERT(u.User_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(c.User_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE (
     COALESCE(c.Crash_Log, '') LIKE '%baseline%'
  OR COALESCE(c.Crash_Log, '') LIKE '%Baseline%'
  OR COALESCE(c.Screen_Name, '') LIKE '%baseline%'
  OR COALESCE(c.Screen_Name, '') LIKE '%Baseline%'
  OR COALESCE(c.Screen_Name, '') LIKE '%Pre_Exercise%'
  OR COALESCE(c.Screen_Name, '') LIKE '%PreExercise%'
  OR COALESCE(c.Screen_Name, '') LIKE '%MiniARA%'
  OR COALESCE(c.Screen_Name, '') LIKE '%ARA%'
)
ORDER BY c.Log_ID DESC
LIMIT 40;


-- Q10 — Pre-exercise rows last 14 days (status / game) for Chattanooga patients
SELECT pe.ID,
       p.Full_Name_Decrypted AS Patient_Name,
       pe.User_ID,
       pe.Game_Type,
       pe.Status,
       pe.Pre_Exercise_Type,
       pe.Session_ID,
       pe.Created_At,
       pe.Updated_At,
       LEFT(COALESCE(pe.Exercise_Summary, ''), 200) AS Summary_Preview
FROM tbl_art_Pre_Exercise pe
JOIN tbl_art_patients p ON p.ART_Patient_ID = pe.ART_Patient_ID
JOIN tbl_facility1 f
  ON CONVERT(p.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
   = CONVERT(f.Facility_ID USING utf8mb4) COLLATE utf8mb4_unicode_ci
WHERE f.Facility_Name LIKE '%Chattanooga%'
  AND pe.Created_At >= NOW() - INTERVAL 14 DAY
ORDER BY pe.Created_At DESC
LIMIT 80;
