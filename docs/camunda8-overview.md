# Tổng quan Camunda 8 — Lý thuyết và Thực hành

---

## 1. Camunda 8 là gì?

Camunda 8 là **Process Orchestration Platform** — nền tảng điều phối quy trình nghiệp vụ. Nó cho phép:
- Mô hình hóa quy trình bằng BPMN (Business Process Model and Notation)
- Chạy quy trình tự động với engine Zeebe
- Phối hợp giữa con người (User Task) và hệ thống (Service Task)
- Giám sát, debug, phân tích quy trình

---

## 2. Kiến trúc Camunda 8 Platform

Camunda 8 gồm nhiều microservices chạy độc lập:

```
┌─────────────────────────────────────────────────────────┐
│               CAMUNDA 8 PLATFORM                         │
│                                                          │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐ │
│   │  Zeebe   │  │ Tasklist │  │ Operate  │  │Optimize│ │
│   │ (Engine) │  │  (Tasks) │  │(Monitor) │  │(Analyt)│ │
│   └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┘ │
│        │              │              │                    │
│         ─────────────┴──────┬───────┘                   │
│                              │                           │
│                    ┌─────────┴─────────┐                 │
│                    │  Elasticsearch    │                 │
│                    │  (Event Store)    │                 │
│                    └───────────────────┘                 │
└─────────────────────────────────────────────────────────┘
```

| Component | Vai trò | Bắt buộc? |
|---|---|---|
| **Zeebe** | Process engine — chạy BPMN, phân phối job | Có |
| **Elasticsearch** | Lưu trữ event history | Có |
| **Tasklist** | REST API + UI quản lý User Task | Có (nếu có User Task) |
| **Operate** | Web UI monitor process instances | Nên có |
| **Optimize** | Analytics, báo cáo | Không bắt buộc |

---

## 3. Zeebe — Process Engine

### 3.1 Zeebe là gì?

Zeebe là bộ não của Camunda 8. Nó hoạt động như state machine phân tán:
- Nhận file BPMN → biên dịch thành internal state machine
- Nhận lệnh start process → tạo token chạy qua từng node
- Khi gặp Service Task → tạo job vào hàng đợi
- Khi gặp User Task → tạo task chờ complete
- Khi gặp Gateway → đánh giá condition, rẽ nhánh

### 3.2 Cơ chế giao tiếp

Zeebe **KHÔNG chủ động gọi** ứng dụng. Thay vào đó:
- Spring Boot **mở kết nối tới Zeebe** (gRPC long-polling)
- Khi có job mới → Zeebe đẩy cho worker đang chờ
- Worker làm xong → báo complete lại cho Zeebe

Đây là triết lý **"workers pull, engine doesn't push"**.

---

## 4. BPMN Elements

### 4.1 Start Event
Điểm bắt đầu quy trình. Token sinh ra từ đây.

### 4.2 User Task
Chờ con người hành động (phê duyệt, nhập liệu). Process dừng tại đây cho đến khi nhận lệnh complete.

**Ví dụ từ project** (BPMN):
```xml
<bpmn:userTask id="Task_ManagerReview" name="Trưởng phòng">
  <zeebe:userTask />
  <zeebe:ioMapping>
    <zeebe:output source="=managerApproved" target="managerApproved" />
    <zeebe:output source="=managerComment" target="managerComment" />
  </zeebe:ioMapping>
</bpmn:userTask>
```

### 4.3 Service Task
Việc do máy thực hiện (gửi email, lưu DB, gọi API). Zeebe tạo job → worker nhận và xử lý.

**Ví dụ từ project** (BPMN):
```xml
<bpmn:serviceTask id="Task_EmailManagerApproved" name="Mail đồng ý">
  <zeebe:taskDefinition type="demo-leave:sendEmail" retries="3" />
  <zeebe:taskHeaders>
    <zeebe:header key="template" value="manager-approved" />
  </zeebe:taskHeaders>
</bpmn:serviceTask>
```

### 4.4 Exclusive Gateway
Rẽ nhánh theo điều kiện (chỉ 1 nhánh được chọn).

**Ví dụ**: Gateway kiểm tra Manager đồng ý hay từ chối:
```xml
<bpmn:exclusiveGateway id="Gateway_ManagerDecision" name="Manager Approved?" />
<bpmn:sequenceFlow id="Flow_yes" sourceRef="Gateway_ManagerDecision" targetRef="...">
  <bpmn:conditionExpression>= managerApproved = true</bpmn:conditionExpression>
</bpmn:sequenceFlow>
```

### 4.5 Call Activity
Gọi chạy 1 process BPMN khác (sub-process). Process con chạy xong → trả kết quả → process chính tiếp tục.

**Ví dụ từ project**:
```xml
<bpmn:callActivity id="CallActivity_Validate" name="Validate Leave Request">
  <zeebe:calledElement processId="validate-leave-process"
                       propagateAllChildVariables="true"
                       propagateAllParentVariables="true" />
</bpmn:callActivity>
```

### 4.6 End Event
Kết thúc quy trình. Token bị hủy.

---

## 5. Process Variables

Variables là `Map<String, Object>` sống suốt đời process instance. Mọi node đều truy cập được.

**Cách set variables:**
- Lúc start process: truyền qua `createInstanceCommand`
- Lúc complete User Task: gửi kèm trong body
- Lúc complete Service Task: worker return/set variables

**Ví dụ từ project** — LeaveService start process với variables:
```java
var processVariables = Map.<String, Object>of(
    "leaveDbId",     record.getId(),
    "employeeId",    dto.getEmployeeId(),
    "employeeName",  dto.getEmployeeName(),
    "startDate",     dto.getStartDate().toString(),
    "endDate",       dto.getEndDate().toString(),
    "totalDays",     dto.getTotalDays(),
    "leaveType",     dto.getLeaveType(),
    "reason",        dto.getReason()
);

zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("demo-leave-request-process-thanhbc")
    .latestVersion()
    .variables(processVariables)
    .send().join();
```

---

## 6. Job Worker

### 6.1 Khái niệm

Job Worker là code Java xử lý Service Task. Khi process chạy tới Service Task → Zeebe tạo job → Worker nhận và xử lý.

### 6.2 autoComplete = true

Worker đơn giản — return = complete.

**Ví dụ từ project** (ValidateLeaveWorker):
```java
@JobWorker(type = "leave:validateDate", autoComplete = true)
public Map<String, Object> validateDate(ActivatedJob job) {
    Map<String, Object> vars = job.getVariablesAsMap();
    String startDateStr = (String) vars.get("startDate");
    LocalDate start = LocalDate.parse(startDateStr);

    if (start.isBefore(LocalDate.now())) {
        return Map.of("validationPassed", false,
                "validationMessage", "Không thể nghỉ ngày trong quá khứ");
    }
    return Map.of("validationPassed", true, "validationMessage", "");
}
```

### 6.3 autoComplete = false

Worker kiểm soát hoàn toàn — tự gọi complete/fail.

**Ví dụ từ project** (SendEmailWorker):
```java
@JobWorker(type = "demo-leave:sendEmail", autoComplete = false)
public void sendEmail(final JobClient client, final ActivatedJob job) {
    Map<String, Object> vars = job.getVariablesAsMap();
    String template = job.getCustomHeaders().get("template");

    try {
        // Gửi email...
        emailService.sendManagerApprovedEmail(...);

        // Complete thành công
        client.newCompleteCommand(job.getKey())
                .variables(Map.of("notificationSent", true))
                .send().join();
    } catch (Exception ex) {
        // Fail → retry
        client.newFailCommand(job.getKey())
                .retries(job.getRetries() - 1)
                .errorMessage(ex.getMessage())
                .send().join();
    }
}
```

### 6.4 So sánh

| | autoComplete = true | autoComplete = false |
|---|---|---|
| Complete | SDK tự gọi khi return | Tự gọi `client.newCompleteCommand()` |
| Fail | SDK tự gọi khi throw exception | Tự gọi `client.newFailCommand()` |
| Trả biến | Return Map | `.variables(...)` trong completeCommand |
| Dùng cho | Logic đơn giản | I/O, external call, logic phức tạp |

---

## 7. User Task — Complete

User Task **bắt buộc phải được complete** (gọi API) mới chuyển sang element tiếp theo.

**API Complete** (Zeebe REST):
```
POST /v2/user-tasks/{taskKey}/completion
Body: { "variables": { "managerApproved": true, "managerComment": "OK" } }
```

**Ví dụ từ project** — TasklistProxyController forward request:
```java
@PostMapping("/tasks/{taskId}/complete")
public ResponseEntity<String> completeTask(@PathVariable String taskId, @RequestBody String body) {
    String targetUrl = zeebeRestAddress + "/v2/user-tasks/" + taskId + "/completion";
    HttpHeaders headers = new HttpHeaders();
    headers.setBearerAuth(getZeebeAccessToken());
    HttpEntity<String> entity = new HttpEntity<>(body, headers);
    return restTemplate.exchange(targetUrl, HttpMethod.POST, entity, String.class);
}
```

**Frontend gọi** (TaskList.tsx):
```typescript
await onComplete(activeTask, {
  [approvedKey]: approved,    // "managerApproved": true
  [commentKey]: comment,      // "managerComment": "Đồng ý"
})
```

---

## 8. ioMapping — Input/Output Variables

ioMapping kiểm soát biến nào được truyền vào/ra task.

- **Không có ioMapping** → tất cả biến merge tự do
- **Có ioMapping** → chỉ biến khai báo mới được set

**Ví dụ** — User Task output mapping:
```xml
<zeebe:ioMapping>
  <zeebe:output source="=hrApproved" target="hrApproved" />
  <zeebe:output source="=hrComment" target="hrComment" />
</zeebe:ioMapping>
```
→ Chỉ `hrApproved` và `hrComment` từ completion request được set vào process. Biến khác bị bỏ qua.

---

## 9. Retries và Incident

Khi worker fail:
- `retries > 0` → Zeebe retry (gửi lại job cho worker)
- `retries = 0` → Tạo **Incident** → process kẹt

**Xử lý Incident:**
1. Sửa code → restart backend
2. Vào Operate → Retry incident → process chạy tiếp

---

## 10. Deploy BPMN

Spring Boot tự deploy BPMN khi khởi động:

```java
@SpringBootApplication
@Deployment(resources = {
    "classpath:processes/validate-leave.bpmn",
    "classpath:processes/leave-request.bpmn"
})
public class CamundaLeaveRequestApplication { }
```

Mỗi lần deploy file thay đổi → Zeebe tạo version mới. Process instance cũ vẫn chạy version cũ.

---

## 11. Start Process Instance

**Ví dụ từ project** (LeaveService):
```java
var processInstance = zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("demo-leave-request-process-thanhbc")
    .latestVersion()
    .variables(processVariables)
    .send().join();

String processInstanceKey = String.valueOf(processInstance.getProcessInstanceKey());
```

3 cách start process:
| Cách | Trigger | Dùng khi |
|---|---|---|
| `createInstanceCommand` | Code gọi trực tiếp | User action, API call |
| Message Start Event | Publish message | Event-driven, Kafka |
| Timer Start Event | Tự động theo lịch | Cron job |

---

## 12. Kiến trúc tích hợp Spring Boot

```
[React :5173]
    │  POST /api/leaves
    ▼
[Spring Boot :8090]
    │  start process (gRPC)       job workers (gRPC poll)
    ▼
[Zeebe :26500/:8080]
    │  export events
    ▼
[Elasticsearch :9200]
    ├──▶ [Operate :8083]    — monitor
    └──▶ [Tasklist :8082]   — user task API
```

---

## 13. Luồng nghiệp vụ trong project

```
Submit đơn
    ↓
[Call Activity: Validate] → Check ngày → Check trùng → Check quota
    ↓
Validation Passed?
    ├─ Không → Save REJECTED → Email "Đơn không hợp lệ" → End
    └─ Đạt → [Trưởng phòng duyệt]
                ├─ Đồng ý → Email → [Giám đốc duyệt]
                │                     ├─ Đồng ý → Save APPROVED → Email → End
                │                     └─ Từ chối → Save REJECTED → Email → End
                └─ Từ chối → Email → Save REJECTED → End
```

---

## 14. Cấu hình môi trường

### Local (Podman)
```yaml
camunda:
  client:
    mode: self-managed
    zeebe:
      grpc-address: http://172.26.184.73:26500
      rest-address: http://172.26.184.73:8080
      security:
        plaintext: true
  tasklist:
    base-url: http://172.26.184.73:8082
  operate:
    base-url: http://172.26.184.73:8083
```

### Dev PVcomBank (có Keycloak)
```yaml
camunda:
  client:
    mode: self-managed
    auth:
      client-id: zeebe
      client-secret: Camunda@2025
      token-url: https://camunda.iba-support.nonprod.pvcombank.io/auth/...
    zeebe:
      grpc-address: https://zeebe.camunda.iba-support.nonprod.pvcombank.io:443
```

---

## 15. Các khái niệm quan trọng

| Thuật ngữ | Ý nghĩa |
|---|---|
| Process Definition | File BPMN đã deploy (template) |
| Process Instance | 1 lần chạy cụ thể của process definition |
| Token | Con trỏ di chuyển qua các node trong instance |
| Job | Đơn vị công việc cho Service Task (trong hàng đợi) |
| Task Key | ID unique của 1 user task instance |
| Job Key | ID unique của 1 job instance |
| taskDefinitionId | ID của node trong BPMN (dùng để filter) |
| Incident | Lỗi khi retries cạn → process kẹt |
| Version | Mỗi lần deploy = 1 version mới |

---

## 16. Xử lý lỗi trong process

| Tình huống | Cách xử lý |
|---|---|
| Worker code lỗi | Sửa code → restart → Retry incident (Operate) |
| Biến sai/thiếu | Set biến qua API → Retry |
| BPMN cần sửa | Deploy version mới → Migrate instance hoặc Cancel + tạo mới |
| Process kẹt (incident) | Operate → View incident → Retry/Cancel |

---

*Tài liệu tổng hợp từ project demoCamunda8 — thanhbc*
