package com.demo.camunda.dto;

import com.demo.camunda.entity.LeaveRecord;
import java.time.LocalDate;
import java.time.LocalDateTime;

public class LeaveResponseDTO {

    private Long id;
    private String employeeId;
    private String employeeName;
    private LocalDate startDate;
    private LocalDate endDate;
    private int totalDays;
    private String leaveType;
    private String reason;
    private String status;
    private String managerComment;
    private String hrComment;
    private String processInstanceKey;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static LeaveResponseDTO from(LeaveRecord record) {
        LeaveResponseDTO dto = new LeaveResponseDTO();
        dto.id = record.getId();
        dto.employeeId = record.getEmployeeId();
        dto.employeeName = record.getEmployeeName();
        dto.startDate = record.getStartDate();
        dto.endDate = record.getEndDate();
        dto.totalDays = record.getTotalDays();
        dto.leaveType = record.getLeaveType();
        dto.reason = record.getReason();
        dto.status = record.getStatus().name();
        dto.managerComment = record.getManagerComment();
        dto.hrComment = record.getHrComment();
        dto.processInstanceKey = record.getProcessInstanceKey();
        dto.createdAt = record.getCreatedAt();
        dto.updatedAt = record.getUpdatedAt();
        return dto;
    }

    // Getters
    public Long getId() { return id; }
    public String getEmployeeId() { return employeeId; }
    public String getEmployeeName() { return employeeName; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public int getTotalDays() { return totalDays; }
    public String getLeaveType() { return leaveType; }
    public String getReason() { return reason; }
    public String getStatus() { return status; }
    public String getManagerComment() { return managerComment; }
    public String getHrComment() { return hrComment; }
    public String getProcessInstanceKey() { return processInstanceKey; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
