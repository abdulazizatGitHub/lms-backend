-- RenameIndex
ALTER INDEX "created_at_rpt_idx" RENAME TO "report_created_at";

-- RenameIndex
ALTER INDEX "report_status_idx" RENAME TO "report_status";

-- RenameIndex
ALTER INDEX "token_id_rpt_idx" RENAME TO "report_token_id";

-- RenameIndex
ALTER INDEX "report_id_res_idx" RENAME TO "report_result_report_id";

-- RenameIndex
ALTER INDEX "test_id_res_idx" RENAME TO "report_result_test_id";

-- RenameIndex
ALTER INDEX "created_at_idx" RENAME TO "token_created_at";

-- RenameIndex
ALTER INDEX "patient_id_idx" RENAME TO "token_patient_id";

-- RenameIndex
ALTER INDEX "token_number_idx" RENAME TO "token_token_number";

-- RenameIndex
ALTER INDEX "token_status_idx" RENAME TO "token_status";

-- RenameIndex
ALTER INDEX "test_id_tt_idx" RENAME TO "token_test_test_id";

-- RenameIndex
ALTER INDEX "token_id_tt_idx" RENAME TO "token_test_token_id";

-- RenameIndex
ALTER INDEX "token_test_status_idx" RENAME TO "token_test_status";
