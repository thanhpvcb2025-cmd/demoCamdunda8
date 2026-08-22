package com.demo.camunda.worker;

import com.demo.camunda.entity.LeaveRecord;
import com.demo.camunda.repository.LeaveRecordRepository;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.client.api.worker.JobClient;
import io.camunda.zeebe.spring.client.annotation.JobWorker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Map;

@Component
public class SaveLeaveRecordWorker {

    private static final Logger log = LoggerFactory.getLogger(SaveLeaveRecordWorker.class);
    private final LeaveRecordRepository leaveRecordRepository;

    public SaveLeaveRecordWorker(LeaveRecordRepository leaveRecordRepository) {
        this.leaveRecordRepository = leaveRecordRepository;
    }

    @JobWorker(type = "demo-leave:saveRecord", autoComplete = false)
    public void saveLeaveRecord(final JobClient client, final ActivatedJob job) {
        Map<String, Object> vars = job.getVariablesAsMap();

        String statusHeader   = job.getCustomHeaders().get("status");
        Long leaveDbId        = ((Number) vars.get("leaveDbId")).longValue();
        String managerComment = (String) vars.getOrDefault("managerComment", "");
        String hrComment      = (String) vars.getOrDefault("hrComment", "");

        log.info("save_leave_record_start leaveDbId={} status={} jobKey={}",
                leaveDbId, statusHeader, job.getKey());

        try {
            LeaveRecord record = leaveRecordRepository.findById(leaveDbId)
                    .orElseThrow(() -> new IllegalStateException("LeaveRecord not found: " + leaveDbId));

            LeaveRecord.LeaveStatus finalStatus = LeaveRecord.LeaveStatus.valueOf(statusHeader);
            record.setStatus(finalStatus);
            record.setManagerComment(managerComment);
            record.setHrComment(hrComment);
            leaveRecordRepository.save(record);

            log.info("save_leave_record_done leaveDbId={} status={}", leaveDbId, finalStatus);

            client.newCompleteCommand(job.getKey())
                    .variables(Map.of(
                            "leaveRecordId", leaveDbId,
                            "savedAt", LocalDateTime.now().toString()
                    ))
                    .send()
                    .join();

        } catch (Exception ex) {
            log.error("save_leave_record_failed leaveDbId={} error={}", leaveDbId, ex.getMessage(), ex);
            client.newFailCommand(job.getKey())
                    .retries(job.getRetries() - 1)
                    .errorMessage(ex.getMessage())
                    .send()
                    .join();
        }
    }
}
