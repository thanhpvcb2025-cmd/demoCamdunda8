package com.demo.camunda.service;

import com.demo.camunda.dto.LeaveRequestDTO;
import com.demo.camunda.dto.LeaveResponseDTO;
import com.demo.camunda.entity.LeaveRecord;
import com.demo.camunda.repository.LeaveRecordRepository;
import io.camunda.zeebe.client.ZeebeClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class LeaveService {

    private static final Logger log = LoggerFactory.getLogger(LeaveService.class);

    private final ZeebeClient zeebeClient;
    private final LeaveRecordRepository leaveRecordRepository;

    public LeaveService(ZeebeClient zeebeClient, LeaveRecordRepository leaveRecordRepository) {
        this.zeebeClient = zeebeClient;
        this.leaveRecordRepository = leaveRecordRepository;
    }

    @Transactional
    public LeaveResponseDTO submitLeaveRequest(LeaveRequestDTO dto) {
        // 1. Save initial record to DB
        LeaveRecord record = new LeaveRecord();
        record.setEmployeeId(dto.getEmployeeId());
        record.setEmployeeName(dto.getEmployeeName());
        record.setStartDate(dto.getStartDate());
        record.setEndDate(dto.getEndDate());
        record.setTotalDays(dto.getTotalDays());
        record.setLeaveType(dto.getLeaveType());
        record.setReason(dto.getReason());
        record.setStatus(LeaveRecord.LeaveStatus.PENDING);
        record = leaveRecordRepository.save(record);

        log.info("leave_request_created employeeId={} leaveId={} startDate={} endDate={} totalDays={}",
                dto.getEmployeeId(), record.getId(), dto.getStartDate(), dto.getEndDate(), dto.getTotalDays());

        // 2. Start Camunda process instance
        var processVariables = Map.<String, Object>of(
                "leaveDbId",     record.getId(),
                "employeeId",    dto.getEmployeeId(),
                "employeeName",  dto.getEmployeeName(),
                "startDate",     dto.getStartDate().toString(),
                "endDate",       dto.getEndDate().toString(),
                "totalDays",     dto.getTotalDays(),
                "leaveType",     dto.getLeaveType(),
                "reason",        dto.getReason() != null ? dto.getReason() : ""
        );

        var processInstance = zeebeClient.newCreateInstanceCommand()
                .bpmnProcessId("demo-leave-request-process-thanhbc")
                .latestVersion()
                .variables(processVariables)
                .send()
                .join();

        String processInstanceKey = String.valueOf(processInstance.getProcessInstanceKey());
        log.info("camunda_process_started processInstanceKey={} leaveDbId={}", processInstanceKey, record.getId());

        // 3. Update record with process instance key
        record.setProcessInstanceKey(processInstanceKey);
        record = leaveRecordRepository.save(record);

        return LeaveResponseDTO.from(record);
    }

    public List<LeaveResponseDTO> getAllLeaves() {
        return leaveRecordRepository.findAll()
                .stream()
                .map(LeaveResponseDTO::from)
                .collect(Collectors.toList());
    }

    public List<LeaveResponseDTO> getLeavesByEmployee(String employeeId) {
        return leaveRecordRepository.findByEmployeeId(employeeId)
                .stream()
                .map(LeaveResponseDTO::from)
                .collect(Collectors.toList());
    }

    public LeaveResponseDTO getLeaveById(Long id) {
        return leaveRecordRepository.findById(id)
                .map(LeaveResponseDTO::from)
                .orElseThrow(() -> new IllegalArgumentException("Leave record not found: " + id));
    }
}
