package com.demo.camunda.worker;

import com.demo.camunda.entity.LeaveRecord;
import com.demo.camunda.repository.LeaveRecordRepository;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.spring.client.annotation.JobWorker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Component
public class ValidateLeaveWorker {

    private static final Logger log = LoggerFactory.getLogger(ValidateLeaveWorker.class);
    private final LeaveRecordRepository leaveRecordRepository;

    public ValidateLeaveWorker(LeaveRecordRepository leaveRecordRepository) {
        this.leaveRecordRepository = leaveRecordRepository;
    }

    /**
     * Check 1: Ngày hợp lệ (endDate >= startDate, startDate không trong quá khứ)
     */
    @JobWorker(type = "leave:validateDate", autoComplete = true)
    public Map<String, Object> validateDate(ActivatedJob job) {
        Map<String, Object> vars = job.getVariablesAsMap();
        String startDateStr = (String) vars.get("startDate");
        String endDateStr   = (String) vars.get("endDate");

        LocalDate start = LocalDate.parse(startDateStr);
        LocalDate end   = LocalDate.parse(endDateStr);
        LocalDate today = LocalDate.now();

        if (end.isBefore(start)) {
            log.info("validate_date_failed reason=end_before_start start={} end={}", start, end);
            return Map.of("validationPassed", false,
                    "validationMessage", "Ngày kết thúc không thể trước ngày bắt đầu");
        }
        if (start.isBefore(today)) {
            log.info("validate_date_failed reason=past_date start={} today={}", start, today);
            return Map.of("validationPassed", false,
                    "validationMessage", "Không thể nghỉ ngày trong quá khứ");
        }

        log.info("validate_date_passed start={} end={}", start, end);
        return Map.of("validationPassed", true, "validationMessage", "");
    }

    /**
     * Check 2: Trùng lịch với đơn đã có (APPROVED hoặc PENDING)
     */
    @JobWorker(type = "leave:validateDuplicate", autoComplete = true)
    public Map<String, Object> validateDuplicate(ActivatedJob job) {
        Map<String, Object> vars = job.getVariablesAsMap();

        // Nếu bước trước đã fail → skip
        Boolean passed = (Boolean) vars.getOrDefault("validationPassed", true);
        if (Boolean.FALSE.equals(passed)) return Map.of();

        String employeeId = (String) vars.get("employeeId");
        LocalDate start   = LocalDate.parse((String) vars.get("startDate"));
        LocalDate end     = LocalDate.parse((String) vars.get("endDate"));
        Long currentLeaveId = ((Number) vars.get("leaveDbId")).longValue();

        List<LeaveRecord> existing = leaveRecordRepository.findByEmployeeId(employeeId);
        boolean hasDuplicate = existing.stream()
                .filter(r -> !r.getId().equals(currentLeaveId)) // loại chính đơn này
                .filter(r -> r.getStatus() == LeaveRecord.LeaveStatus.APPROVED
                          || r.getStatus() == LeaveRecord.LeaveStatus.PENDING)
                .anyMatch(r -> !r.getEndDate().isBefore(start) && !r.getStartDate().isAfter(end));

        if (hasDuplicate) {
            log.info("validate_duplicate_failed employeeId={} start={} end={}", employeeId, start, end);
            return Map.of("validationPassed", false,
                    "validationMessage", "Bạn đã có đơn nghỉ trùng khoảng ngày này");
        }

        log.info("validate_duplicate_passed employeeId={}", employeeId);
        return Map.of("validationPassed", true, "validationMessage", "");
    }

    /**
     * Check 3: Còn đủ ngày phép (quota 12 ngày/năm)
     */
    @JobWorker(type = "leave:validateQuota", autoComplete = true)
    public Map<String, Object> validateQuota(ActivatedJob job) {
        Map<String, Object> vars = job.getVariablesAsMap();

        // Nếu bước trước đã fail → skip
        Boolean passed = (Boolean) vars.getOrDefault("validationPassed", true);
        if (Boolean.FALSE.equals(passed)) return Map.of();

        String employeeId = (String) vars.get("employeeId");
        int totalDays     = ((Number) vars.get("totalDays")).intValue();
        int quota         = 12; // ngày phép/năm
        int year          = LocalDate.now().getYear();

        long usedDays = leaveRecordRepository.findByEmployeeId(employeeId).stream()
                .filter(r -> r.getStatus() == LeaveRecord.LeaveStatus.APPROVED)
                .filter(r -> r.getStartDate().getYear() == year)
                .mapToLong(LeaveRecord::getTotalDays)
                .sum();

        long remaining = quota - usedDays;

        if (totalDays > remaining) {
            log.info("validate_quota_failed employeeId={} remaining={} requested={}",
                    employeeId, remaining, totalDays);
            return Map.of("validationPassed", false,
                    "validationMessage", "Bạn chỉ còn " + remaining + " ngày phép (yêu cầu " + totalDays + " ngày)");
        }

        log.info("validate_quota_passed employeeId={} remaining={}", employeeId, remaining);
        return Map.of("validationPassed", true, "validationMessage", "");
    }
}
