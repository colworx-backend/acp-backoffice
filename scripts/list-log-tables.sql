-- READ ONLY — list every log-like table in current DB + counts
-- Run on acp_pro1.3_db (prod) or acp_dev1.9_db (dev)

SELECT TABLE_NAME,
       TABLE_ROWS AS Approx_Rows,
       ROUND(DATA_LENGTH / 1024 / 1024, 2) AS MB
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND (
    TABLE_NAME LIKE '%log%'
    OR TABLE_NAME LIKE '%crash%'
    OR TABLE_NAME LIKE '%audit%'
    OR TABLE_NAME LIKE '%curl%'
    OR TABLE_NAME LIKE '%session%'
  )
ORDER BY TABLE_NAME;

-- Exact counts for the ones we already wire / expect
SELECT 'tbl_ga_crash_log' AS tbl, COUNT(*) AS c FROM tbl_ga_crash_log
UNION ALL SELECT 'curl_logs', COUNT(*) FROM curl_logs
UNION ALL SELECT 'tbl_last_login', COUNT(*) FROM tbl_last_login
UNION ALL SELECT 'tbl_ga_activity_log', COUNT(*) FROM tbl_ga_activity_log
UNION ALL SELECT 'tbl_ga_defualt_log', COUNT(*) FROM tbl_ga_defualt_log
UNION ALL SELECT 'tbl_ga_login_sessions', COUNT(*) FROM tbl_ga_login_sessions
UNION ALL SELECT 'tbl_form_datas_logs', COUNT(*) FROM tbl_form_datas_logs
UNION ALL SELECT 'tbl_CP_Patient_Plans_Logs', COUNT(*) FROM tbl_CP_Patient_Plans_Logs;
