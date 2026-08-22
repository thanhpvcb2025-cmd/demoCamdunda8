package com.demo.camunda.controller;

import com.demo.camunda.dto.LeaveRequestDTO;
import com.demo.camunda.dto.LeaveResponseDTO;
import com.demo.camunda.service.LeaveService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leaves")
public class LeaveController {

    private static final Logger log = LoggerFactory.getLogger(LeaveController.class);
    private final LeaveService leaveService;

    public LeaveController(LeaveService leaveService) {
        this.leaveService = leaveService;
    }

    @PostMapping
    public ResponseEntity<LeaveResponseDTO> submitLeave(
            @Valid @RequestBody LeaveRequestDTO dto,
            @AuthenticationPrincipal String authenticatedUsername) {

        // Lấy employeeId từ JWT token — không tin body
        String employeeId = authenticatedUsername != null ? authenticatedUsername : dto.getEmployeeId();
        dto.setEmployeeId(employeeId);

        log.info("leave_submit_received employeeId={} startDate={} endDate={}",
                employeeId, dto.getStartDate(), dto.getEndDate());
        LeaveResponseDTO response = leaveService.submitLeaveRequest(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<LeaveResponseDTO>> getAllLeaves() {
        return ResponseEntity.ok(leaveService.getAllLeaves());
    }

    @GetMapping("/{id}")
    public ResponseEntity<LeaveResponseDTO> getLeaveById(@PathVariable Long id) {
        return ResponseEntity.ok(leaveService.getLeaveById(id));
    }

    @GetMapping("/employee/{employeeId}")
    public ResponseEntity<List<LeaveResponseDTO>> getLeavesByEmployee(@PathVariable String employeeId) {
        return ResponseEntity.ok(leaveService.getLeavesByEmployee(employeeId));
    }
}
