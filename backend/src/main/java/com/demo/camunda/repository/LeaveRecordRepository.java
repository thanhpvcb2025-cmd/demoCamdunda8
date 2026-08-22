package com.demo.camunda.repository;

import com.demo.camunda.entity.LeaveRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LeaveRecordRepository extends JpaRepository<LeaveRecord, Long> {

    List<LeaveRecord> findByEmployeeId(String employeeId);

    List<LeaveRecord> findByStatus(LeaveRecord.LeaveStatus status);

    Optional<LeaveRecord> findByProcessInstanceKey(String processInstanceKey);
}
