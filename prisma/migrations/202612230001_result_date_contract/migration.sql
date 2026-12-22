-- 先约束新写入。历史异常值不能通过截断或重算悄悄改变。
ALTER TABLE assessment_results ADD CONSTRAINT result_target_date_iso
  CHECK (target_date BETWEEN DATE '0001-01-01' AND DATE '9999-12-31') NOT VALID;

-- 干净库立即完成验证。旧库若有越界行，保留新写入保护，待核对原始记录后再验证。
DO $$
BEGIN
  ALTER TABLE assessment_results VALIDATE CONSTRAINT result_target_date_iso;
EXCEPTION WHEN check_violation THEN
  RAISE WARNING 'Existing target dates outside DTO range. Review assessment_results and validate result_target_date_iso.';
END $$;
