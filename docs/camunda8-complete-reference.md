# Camunda 8 — Tài liệu Tổng quan Toàn diện

Từ cơ bản đến nâng cao. Ví dụ code lấy từ project demoCamunda8.

---

# PHẦN I — NỀN TẢNG

## 1. Camunda 8 là gì

Camunda 8 là **Process Orchestration Platform** — nền tảng điều phối quy trình nghiệp vụ, cho phép:
- Mô hình hóa quy trình bằng BPMN 2.0 (chuẩn quốc tế)
- Chạy quy trình tự động với engine Zeebe
- Phối hợp con người (User Task) và hệ thống (Service Task, API, microservices)
- Giám sát, debug, phân tích quy trình realtime

**Khác biệt với Camunda 7**: Camunda 8 dùng engine Zeebe (cloud-native, phân tán, log-based) thay vì engine chạy embedded trong app với DB quan hệ.

## 2. Kiến trúc Platform

```
┌──────────────────────────────────────────────────────────────┐
│                  CAMUNDA 8 PLATFORM                           │
│                                                               │
│  ┌────────┐  ┌─────────┐  ┌─────────┐  ┌────────┐  ┌──────┐ │
│  │ Zeebe  │  │Tasklist │  │ Operate │  │Optimize│  │Modeler│ │
│  │(Engine)│  │(Human)  │  │(Monitor)│  │(BI)    │  │(Design)│ │
│  └───┬────┘  └────┬────┘  └────┬────┘  └───┬────┘  └──────┘ │
│      │            │            │            │                 │
│      └────────────┴────────┬───┴────────────┘                 │
│                            │                                   │
│                  ┌─────────┴──────────┐                        │
│                  │   Elasticsearch    │                        │
│                  │   (Event Store)    │                        │
│                  └────────────────────┘                        │
│                                                               │
│  + Identity (Keycloak) — auth/authz                          │
│  + Connectors — tích hợp API ngoài không cần code            │
│  + Web Modeler — thiết kế BPMN trên web (collaborative)      │
└──────────────────────────────────────────────────────────────┘
```

| Component | Vai trò | Bắt buộc |
|---|---|---|
| **Zeebe** | Process engine — chạy BPMN, quản lý state, phân phối job | Có |
| **Elasticsearch** | Lưu event history cho Tasklist/Operate/Optimize | Có |
| **Tasklist** | REST API + UI quản lý User Task | Có (nếu có User Task) |
| **Operate** | Monitor process instances, resolve incidents | Nên có |
| **Optimize** | Analytics, KPI, báo cáo hiệu suất quy trình | Enterprise |
| **Identity** | OAuth2/OIDC (Keycloak) | Production |
| **Connectors** | Tích hợp API ngoài không cần viết worker | Tùy chọn |

## 3. Zeebe Engine — Cơ chế hoạt động

### 3.1 Bản chất
Zeebe là **distributed state machine** dựa trên log (append-only), không dùng DB quan hệ:
- Không có transaction ACID kiểu SQL
- Scale ngang bằng partition (sharding)
- Throughput cao, latency thấp
- Event sourcing: mọi thay đổi là 1 event bất biến

### 3.2 Vòng đời process
```
BPMN file → Deploy → Process Definition (có version)
                          ↓
              Create Instance (kèm variables)
                          ↓
                  Token sinh ra tại Start Event
                          ↓
    Token di chuyển: gặp node → xử lý → sang node kế
                          ↓
    Service Task → tạo Job → Worker poll → complete
    User Task    → tạo Task → chờ người → complete
    Gateway      → đánh giá condition → rẽ nhánh
    Timer        → chờ đến hạn → tiếp tục
                          ↓
                  End Event → Instance kết thúc
```

### 3.3 Cơ chế Pull (quan trọng)
Zeebe **không chủ động gọi** ứng dụng:
```
Zeebe: [Job queue: type="sendEmail"]
            ▲
            │ Long-polling gRPC (Spring Boot HỎI Zeebe)
            │
    [Spring Boot @JobWorker]
```
Triết lý: **"Workers pull, engine doesn't push"** → app nằm sau firewall vẫn chạy được, scale dễ.

---

# PHẦN II — BPMN ELEMENTS (ĐẦY ĐỦ)

## 4. Tasks

| Element | Ký hiệu | Mô tả | Camunda 8 |
|---|---|---|---|
| **Service Task** | ⚙️ bánh răng | Máy thực hiện — tạo job cho worker | ✅ Executable |
| **User Task** | 👤 người | Chờ người dùng hành động | ✅ Executable |
| **Send Task** | ✉️ | Gửi message ra ngoài | ✅ (như Service Task) |
| **Receive Task** | ✉️ (trống) | Chờ nhận message | ✅ Executable |
| **Business Rule Task** | 📋 | Chạy DMN decision table | ✅ Executable |
| **Script Task** | 📜 | Chạy script (FEEL expression) | ✅ Executable |
| **Manual Task** | ✋ | Việc thủ công không cần hệ thống (chỉ document) | ✅ (pass-through) |
| **Undefined Task** | (trống) | Chưa xác định loại | ✅ (pass-through) |

**Ví dụ Service Task từ project:**
```xml
<bpmn:serviceTask id="Task_EmailManagerApproved" name="Mail đồng ý">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="demo-leave:sendEmail" retries="3" />
    <zeebe:taskHeaders>
      <zeebe:header key="template" value="manager-approved" />
    </zeebe:taskHeaders>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Ví dụ User Task từ project:**
```xml
<bpmn:userTask id="Task_ManagerReview" name="Trưởng phòng">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:ioMapping>
      <zeebe:output source="=managerApproved" target="managerApproved" />
      <zeebe:output source="=managerComment" target="managerComment" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:userTask>
```

## 5. Gateways

| Gateway | Ký hiệu | Mô tả | Camunda 8 |
|---|---|---|---|
| **Exclusive (XOR)** | ✕ trong hình thoi | Rẽ nhánh — chỉ 1 nhánh được chọn | ✅ |
| **Parallel (AND)** | ✚ | Chia song song / gộp song song (chờ tất cả) | ✅ |
| **Inclusive (OR)** | ◯ | Chia nhiều nhánh cùng lúc (theo điều kiện) | ✅ |
| **Event-based** | ⬡ với vòng tròn | Chờ event nào đến trước thì đi nhánh đó | ✅ |
| **Complex** | ✳️ | Logic phức tạp tự định nghĩa | ❌ Không hỗ trợ |

**Exclusive Gateway (project):**
```xml
<bpmn:exclusiveGateway id="Gateway_ManagerDecision" name="Trưởng phòng duyệt?" />
<bpmn:sequenceFlow id="Flow_manager_yes" name="Đồng ý"
                   sourceRef="Gateway_ManagerDecision" targetRef="Task_EmailManagerApproved">
  <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">= managerApproved = true</bpmn:conditionExpression>
</bpmn:sequenceFlow>
```

**Parallel Gateway** — Manager và Director duyệt song song:
```xml
<bpmn:parallelGateway id="Gw_Fork" />
<!-- 2 nhánh chạy đồng thời -->
<bpmn:parallelGateway id="Gw_Join" />
<!-- chờ cả 2 xong mới tiếp tục -->
```

**Event-based Gateway** — chờ approve HOẶC timeout:
```xml
<bpmn:eventBasedGateway id="Gw_Event" />
<!-- nhánh 1: Message "approved" -->
<!-- nhánh 2: Timer 24h -->
<!-- event nào đến trước → đi nhánh đó, nhánh kia bị hủy -->
```

## 6. Events

Event = "cái gì xảy ra". Có 2 loại: **Catching** (bắt/chờ) và **Throwing** (phát ra).

### 6.1 Bảng đầy đủ event types

| Event Type | Start | Intermediate Catch | Boundary | Boundary (non-int) | Intermediate Throw | End |
|---|---|---|---|---|---|---|
| **None** | ✅ | — | — | — | ✅ | ✅ |
| **Message** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Timer** | ✅ | ✅ | ✅ | ✅ | — | — |
| **Error** | ✅ (event sub) | — | ✅ | — | — | ✅ |
| **Signal** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Conditional** | ✅ (event sub) | ✅ | ✅ | ✅ | — | — |
| **Escalation** | ✅ (event sub) | — | ✅ | ✅ | ✅ | ✅ |
| **Compensation** | ✅ (event sub) | — | ✅ | — | ✅ | ✅ |
| **Cancel** | — | — | ✅ (transaction) | — | — | ✅ |
| **Terminate** | — | — | — | — | — | ✅ |
| **Link** | — | ✅ | — | — | ✅ | — |
| **Multiple** | ✅ | ✅ | ✅ | ✅ | — | — |
| **Multiple Parallel** | ✅ | ✅ | ✅ | ✅ | — | — |

### 6.2 Chi tiết từng loại

**None Event** — không có trigger, chỉ bắt đầu/kết thúc.
```xml
<bpmn:startEvent id="StartEvent_1" name="Bắt đầu" />
<bpmn:endEvent id="EndEvent_Approved" name="Kết thúc" />
```

**Message Event** — chờ/gửi message. Dùng cho async communication.
```xml
<!-- Định nghĩa message -->
<bpmn:message id="Message_Cancel" name="cancel-leave-request">
  <bpmn:extensionElements>
    <zeebe:subscription correlationKey="=leaveDbId" />
  </bpmn:extensionElements>
</bpmn:message>

<!-- Boundary catch: hủy đơn khi đang chờ duyệt -->
<bpmn:boundaryEvent id="BE_Cancel" attachedToRef="Task_ManagerReview">
  <bpmn:messageEventDefinition messageRef="Message_Cancel" />
</bpmn:boundaryEvent>
```
Publish từ code:
```java
zeebeClient.newPublishMessageCommand()
    .messageName("cancel-leave-request")
    .correlationKey("123")           // khớp với correlationKey trong BPMN
    .variables(Map.of("cancelReason", "Đổi kế hoạch"))
    .timeToLive(Duration.ofHours(1))
    .send().join();
```

**Timer Event** — chờ theo thời gian.
```xml
<!-- Timer Boundary: 24h nhắc nhở (non-interrupting) -->
<bpmn:boundaryEvent id="BE_Reminder" cancelActivity="false" attachedToRef="Task_ManagerReview">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT24H</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>

<!-- Timer Boundary: 48h escalate (interrupting) -->
<bpmn:boundaryEvent id="BE_Escalate" attachedToRef="Task_ManagerReview">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT48H</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>
```

**Cú pháp Timer (ISO 8601):**
| Loại | Cú pháp | Ý nghĩa |
|---|---|---|
| `timeDuration` | `PT15M` | Sau 15 phút |
| | `PT24H` | Sau 24 giờ |
| | `P7D` | Sau 7 ngày |
| | `P1Y2M3DT4H5M6S` | 1 năm 2 tháng 3 ngày 4h 5m 6s |
| `timeDate` | `2026-12-31T23:59:59Z` | Tại thời điểm cụ thể |
| `timeCycle` | `R3/PT1H` | Lặp 3 lần, mỗi 1 giờ |
| | `R/PT1H` | Lặp vô hạn mỗi giờ |
| | `0 0 9 * * MON-FRI` | Cron: 9h sáng T2-T6 |

**Error Event** — xử lý lỗi nghiệp vụ (BPMN Error, khác exception).
```xml
<!-- Boundary catch error -->
<bpmn:boundaryEvent id="BE_Error" attachedToRef="Task_CallAPI">
  <bpmn:errorEventDefinition errorRef="Error_ApiFailed" />
</bpmn:boundaryEvent>
<bpmn:error id="Error_ApiFailed" errorCode="API_FAILED" name="API Failed" />
```
Throw từ worker:
```java
client.newThrowErrorCommand(job.getKey())
    .errorCode("API_FAILED")
    .errorMessage("External API returned 500")
    .variables(Map.of("failReason", "timeout"))
    .send().join();
```
→ Token nhảy sang Error Boundary Event, **không tạo incident**.

**Signal Event** — broadcast tới nhiều process instance cùng lúc.
```xml
<bpmn:intermediateCatchEvent id="Catch_Signal">
  <bpmn:signalEventDefinition signalRef="Signal_SystemMaintenance" />
</bpmn:intermediateCatchEvent>
```
Broadcast:
```java
zeebeClient.newBroadcastSignalCommand()
    .signalName("system-maintenance")
    .variables(Map.of("reason", "Bảo trì hệ thống"))
    .send().join();
```
Khác Message: Signal **không có correlationKey** → tất cả instance đang chờ đều nhận.

**Conditional Event** — trigger khi điều kiện biến thỏa mãn.
```xml
<bpmn:boundaryEvent id="BE_Condition" attachedToRef="Task_Review">
  <bpmn:conditionalEventDefinition>
    <bpmn:condition xsi:type="bpmn:tFormalExpression">= amount > 1000000</bpmn:condition>
  </bpmn:conditionalEventDefinition>
</bpmn:boundaryEvent>
```
Zeebe tự đánh giá lại khi biến thay đổi.

**Escalation Event** — báo lên cấp trên (không phải lỗi).
```xml
<bpmn:boundaryEvent id="BE_Escalate" cancelActivity="false" attachedToRef="Task_Review">
  <bpmn:escalationEventDefinition escalationRef="Escalation_Overdue" />
</bpmn:boundaryEvent>
```

**Compensation Event** — undo/rollback (Saga pattern).
```xml
<!-- Task cần compensate -->
<bpmn:serviceTask id="Task_ReserveRoom" name="Đặt phòng" />
<bpmn:boundaryEvent id="BE_Comp" attachedToRef="Task_ReserveRoom">
  <bpmn:compensateEventDefinition />
</bpmn:boundaryEvent>

<!-- Compensation Handler -->
<bpmn:serviceTask id="Task_CancelRoom" name="Hủy phòng" isForCompensation="true" />

<!-- Trigger compensation -->
<bpmn:endEvent id="End_Compensate">
  <bpmn:compensateEventDefinition />
</bpmn:endEvent>
```

**Terminate End Event** — hủy toàn bộ instance ngay lập tức (không chờ nhánh song song).
```xml
<bpmn:endEvent id="End_Terminate">
  <bpmn:terminateEventDefinition />
</bpmn:endEvent>
```

**Link Event** — nối 2 điểm trong cùng process (tránh vẽ đường dài).
```xml
<bpmn:intermediateThrowEvent id="Link_Throw">
  <bpmn:linkEventDefinition name="continueHere" />
</bpmn:intermediateThrowEvent>
<bpmn:intermediateCatchEvent id="Link_Catch">
  <bpmn:linkEventDefinition name="continueHere" />
</bpmn:intermediateCatchEvent>
```

### 6.3 Boundary Event — Interrupting vs Non-interrupting

| | Interrupting | Non-interrupting |
|---|---|---|
| Ký hiệu | Đường viền liền (solid) | Đường viền nét đứt (dashed) |
| XML | mặc định | `cancelActivity="false"` |
| Hành vi | Hủy task đang chạy, đi nhánh mới | Task vẫn chạy, tạo token mới song song |
| Dùng khi | Timeout → chuyển hướng | Nhắc nhở, gửi thông báo |

## 7. Subprocesses

| Loại | Mô tả | Camunda 8 |
|---|---|---|
| **Embedded Subprocess** | Gom nhóm node trong cùng file BPMN | ✅ |
| **Call Activity** | Gọi 1 process BPMN khác (reusable) | ✅ |
| **Event Subprocess** | Subprocess trigger bởi event, nằm trong scope | ✅ |
| **Transaction Subprocess** | Nhóm task có transaction boundary | ✅ |
| **Ad-Hoc Subprocess** | Task không có thứ tự cố định | ✅ (8.7+) |

**Call Activity (project):**
```xml
<bpmn:callActivity id="CallActivity_Validate" name="Kiểm tra đơn">
  <bpmn:extensionElements>
    <zeebe:calledElement processId="validate-leave-process"
                         propagateAllChildVariables="true"
                         propagateAllParentVariables="true" />
  </bpmn:extensionElements>
</bpmn:callActivity>
```

| Attribute | Ý nghĩa |
|---|---|
| `processId` | Process ID của BPMN con |
| `propagateAllParentVariables` | Truyền tất cả biến từ parent → child |
| `propagateAllChildVariables` | Truyền tất cả biến từ child → parent khi xong |

**Event Subprocess** — khác Boundary Event: nằm **trong** scope nên truy cập được local variables.
```xml
<bpmn:subProcess id="EventSub_Cancel" triggeredByEvent="true">
  <bpmn:startEvent id="Start_Cancel">
    <bpmn:messageEventDefinition messageRef="Message_Cancel" />
  </bpmn:startEvent>
  <!-- xử lý hủy -->
</bpmn:subProcess>
```

## 8. Markers (Activity Modifiers)

| Marker | Ký hiệu | Mô tả |
|---|---|---|
| **Multi-Instance Parallel** | ≡ (3 gạch dọc) | Chạy N lần song song |
| **Multi-Instance Sequential** | ≡ (3 gạch ngang) | Chạy N lần tuần tự |
| **Loop** | ↻ | Lặp cho đến khi điều kiện thỏa |
| **Compensation** | ◀◀ | Đây là compensation handler |
| **Ad-Hoc** | ~ | Không có thứ tự cố định |

**Multi-Instance** — duyệt nhiều người:
```xml
<bpmn:userTask id="Task_MultiApprove" name="Duyệt">
  <bpmn:multiInstanceLoopCharacteristics isSequential="false">
    <bpmn:extensionElements>
      <zeebe:loopCharacteristics inputCollection="=approvers"
                                 inputElement="approver"
                                 outputCollection="decisions"
                                 outputElement="=decision" />
    </bpmn:extensionElements>
  </bpmn:multiInstanceLoopCharacteristics>
</bpmn:userTask>
```
- `inputCollection`: list biến (vd `["manager1","director1"]`)
- `inputElement`: tên biến local cho mỗi instance
- `outputCollection` / `outputElement`: gom kết quả

## 9. Data & Artifacts

| Element | Camunda 8 |
|---|---|
| **Data Object** | Chỉ để modeling, không executable |
| **Data Store** | Chỉ để modeling, không executable |
| **Text Annotation** | Ghi chú (không ảnh hưởng execution) |
| **Group** | Nhóm visual (không ảnh hưởng execution) |

Camunda 8 dùng **Process Variables** (JSON) thay vì Data Object.

## 10. Participants

| Element | Mô tả |
|---|---|
| **Pool** | 1 participant (1 tổ chức/hệ thống) |
| **Lane** | Phân vai trong pool (Manager, HR...) |

Camunda 8: Pool/Lane chỉ để **modeling**, không ảnh hưởng execution. Phân quyền thực tế dùng `candidateGroups`/`assignee` trên User Task.

---

# PHẦN III — ZEEBE CLIENT COMMANDS

## 11. Danh sách đầy đủ

### Process Commands
| Command | Mô tả |
|---|---|
| `newCreateInstanceCommand()` | Start process instance mới |
| `newCancelInstanceCommand(key)` | Hủy instance đang chạy |
| `newModifyProcessInstanceCommand(key)` | Move token giữa các node (chữa cháy) |
| `newMigrateProcessInstanceCommand(key)` | Migrate instance sang version BPMN mới |

**Ví dụ từ project:**
```java
var processInstance = zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("demo-leave-request-process-thanhbc")
    .latestVersion()
    .variables(processVariables)
    .send()
    .join();
```

### Job Commands (Service Task)
| Command | Mô tả |
|---|---|
| `newCompleteCommand(jobKey)` | Complete job thành công |
| `newFailCommand(jobKey)` | Job thất bại → retry hoặc incident |
| `newThrowErrorCommand(jobKey)` | Throw BPMN Error → rẽ nhánh Error Boundary |
| `newActivateJobsCommand()` | Lấy jobs (SDK tự gọi khi dùng `@JobWorker`) |
| `newUpdateRetriesCommand(jobKey)` | Cập nhật số retries |
| `newUpdateTimeoutCommand(jobKey)` | Gia hạn timeout job |

**Ví dụ từ project (SendEmailWorker):**
```java
// Complete
client.newCompleteCommand(job.getKey())
    .variables(Map.of("notificationSent", true))
    .send().join();

// Fail (retry)
client.newFailCommand(job.getKey())
    .retries(job.getRetries() - 1)
    .errorMessage(ex.getMessage())
    .retryBackoff(Duration.ofSeconds(30))
    .send().join();
```

### User Task Commands
| Command | Mô tả |
|---|---|
| `newUserTaskCompleteCommand(key)` | Complete user task |
| `newUserTaskAssignCommand(key)` | Assign cho 1 người |
| `newUserTaskUnassignCommand(key)` | Bỏ assign |
| `newUserTaskUpdateCommand(key)` | Update metadata (dueDate, priority...) |

**Ví dụ từ project (TasklistProxyController):**
```java
zeebeClient.newUserTaskCompleteCommand(userTaskKey)
    .variables(variables)
    .send()
    .join();
```

### Message & Signal Commands
| Command | Mô tả |
|---|---|
| `newPublishMessageCommand()` | Publish message (có correlationKey) |
| `newCorrelateMessageCommand()` | Correlate message với instance |
| `newBroadcastSignalCommand()` | Broadcast signal (tất cả instance nhận) |

### Deployment & Resource
| Command | Mô tả |
|---|---|
| `newDeployResourceCommand()` | Deploy BPMN/DMN/Form |
| `newDeleteResourceCommand(key)` | Xóa resource đã deploy |

### Variables & Decision
| Command | Mô tả |
|---|---|
| `newSetVariablesCommand(elementKey)` | Set biến cho 1 scope |
| `newEvaluateDecisionCommand()` | Chạy DMN decision |

### Incident & Admin
| Command | Mô tả |
|---|---|
| `newResolveIncidentCommand(key)` | Resolve incident (retry node kẹt) |
| `newTopologyRequest()` | Lấy thông tin cluster |

---

# PHẦN IV — JOB WORKER

## 12. autoComplete = true vs false

| | `autoComplete = true` | `autoComplete = false` |
|---|---|---|
| Complete | SDK tự gọi khi method return | Tự gọi `client.newCompleteCommand()` |
| Fail | SDK tự gọi khi throw exception | Tự gọi `client.newFailCommand()` |
| Trả biến | `return Map<String,Object>` | `.variables(...)` trong completeCommand |
| BPMN Error | Không hỗ trợ | `client.newThrowErrorCommand()` |
| Params | Chỉ `ActivatedJob job` | Cần thêm `JobClient client` |
| Dùng cho | Logic đơn giản, an toàn | I/O, external call, retry logic |

**Ví dụ autoComplete = true (ValidateLeaveWorker):**
```java
@JobWorker(type = "leave:validateDate", autoComplete = true)
public Map<String, Object> validateDate(ActivatedJob job) {
    Map<String, Object> vars = job.getVariablesAsMap();
    LocalDate start = LocalDate.parse((String) vars.get("startDate"));

    if (start.isBefore(LocalDate.now())) {
        return Map.of("validationPassed", false,
                "validationMessage", "Không thể nghỉ ngày trong quá khứ");
    }
    return Map.of("validationPassed", true, "validationMessage", "");
}
```

**Ví dụ autoComplete = false (SendEmailWorker):**
```java
@JobWorker(type = "demo-leave:sendEmail", autoComplete = false)
public void sendEmail(final JobClient client, final ActivatedJob job) {
    Map<String, Object> vars = job.getVariablesAsMap();
    String template = job.getCustomHeaders().get("template");

    try {
        emailService.sendManagerApprovedEmail(...);
        client.newCompleteCommand(job.getKey())
                .variables(Map.of("notificationSent", true))
                .send().join();
    } catch (Exception ex) {
        client.newFailCommand(job.getKey())
                .retries(job.getRetries() - 1)
                .errorMessage(ex.getMessage())
                .send().join();
    }
}
```

## 13. Cấu hình Worker

```java
@JobWorker(
    type = "demo-leave:sendEmail",      // khớp taskDefinition trong BPMN
    autoComplete = false,
    timeout = 30000,                     // ms — thời gian tối đa xử lý job
    maxJobsActive = 10,                  // số job tối đa nhận cùng lúc
    requestTimeout = 20000,              // long-poll timeout
    pollInterval = 100,                  // ms giữa các lần poll
    fetchVariables = {"employeeId", "startDate"},  // chỉ fetch biến cần
    name = "email-worker-1"              // tên worker (log/monitor)
)
```

| Config | Mặc định | Khi nào tune |
|---|---|---|
| `timeout` | 5 phút | Job chạy lâu (>5m) → tăng |
| `maxJobsActive` | 32 | Worker nặng → giảm; nhẹ → tăng |
| `fetchVariables` | tất cả | Process có nhiều biến lớn → chỉ lấy cần thiết |
| `pollInterval` | 100ms | Latency thấp → giảm; tiết kiệm → tăng |

## 14. Retries & Incident

```
Job fail lần 1 → retries = 3-1 = 2 → Zeebe gửi lại
Job fail lần 2 → retries = 1        → Zeebe gửi lại
Job fail lần 3 → retries = 0        → INCIDENT → process kẹt
```

**Retry Backoff** (chờ trước khi retry):
```java
client.newFailCommand(job.getKey())
    .retries(job.getRetries() - 1)
    .retryBackoff(Duration.ofSeconds(30))   // chờ 30s
    .send().join();
```

**Xử lý Incident:**
1. Sửa code → restart backend
2. Operate → View Incident → **Retry**
3. Nếu biến thiếu: set biến qua API rồi Retry
4. Nếu không cứu được: **Cancel** instance

---

# PHẦN V — VARIABLES & FEEL

## 15. Process Variables

Variables là **JSON document** gắn với scope. Mỗi scope (process, subprocess, task) có variables riêng, kế thừa từ scope cha.

```
Process scope: { employeeId: "thanhbc1", totalDays: 3 }
    ↓
Subprocess scope: { localVar: "x" }  ← truy cập được cả employeeId
    ↓
Task scope: { taskLocal: "y" }
```

**Set variables:**
| Cách | Code/XML |
|---|---|
| Start process | `.variables(Map.of(...))` |
| Complete job | `client.newCompleteCommand().variables(...)` hoặc `return Map` |
| Complete user task | Body: `{"variables": {...}}` |
| Set trực tiếp | `zeebeClient.newSetVariablesCommand(key).variables(...)` |
| ioMapping output | `<zeebe:output source="=x" target="y" />` |

## 16. ioMapping — Input/Output

**Input mapping** — tạo biến local cho task:
```xml
<zeebe:ioMapping>
  <zeebe:input source="=employeeId" target="empId" />
  <zeebe:input source="=totalDays * 8" target="totalHours" />
</zeebe:ioMapping>
```

**Output mapping** — merge biến từ task ra scope:
```xml
<zeebe:ioMapping>
  <zeebe:output source="=result.status" target="orderStatus" />
</zeebe:ioMapping>
```

**Không có ioMapping** → tất cả biến merge tự do. **Có ioMapping** → chỉ biến khai báo mới được set (an toàn hơn).

## 17. FEEL Expressions

FEEL = **Friendly Enough Expression Language** (chuẩn OMG DMN). Mọi expression bắt đầu bằng `=`.

### Toán tử
```feel
= a + b              // cộng
= a > 100            // so sánh
= a and b            // logic
= a or b
= not(a)
= if a > 5 then "big" else "small"   // điều kiện
```

### Kiểu dữ liệu
```feel
= 42                            // number
= "hello"                       // string
= true                          // boolean
= [1, 2, 3]                     // list
= {name: "A", age: 30}          // context (object)
= date("2026-08-20")            // date
= time("10:30:00")              // time
= date and time("2026-08-20T10:30:00")
= duration("P3D")               // duration
```

### Truy cập biến
```feel
= employeeId                    // biến đơn
= order.customer.name           // nested (context path)
= items[1]                      // list index (bắt đầu từ 1)
= items[item > 5]               // filter
```

### Built-in Functions (thường dùng)

**String:**
```feel
= contains("abc", "b")          // true
= string length("abc")          // 3
= upper case("abc")             // "ABC"
= substring("abcdef", 2, 3)     // "bcd"
= split("a,b,c", ",")           // ["a","b","c"]
= string join(["a","b"], "-")   // "a-b"
```

**List:**
```feel
= count([1,2,3])                // 3
= sum([1,2,3])                  // 6
= min([1,2,3])                  // 1
= max([1,2,3])                  // 3
= mean([1,2,3])                 // 2
= sort([3,1,2])                 // [1,2,3]
= append([1,2], 3)              // [1,2,3]
= contains([1,2,3], 2)          // true
= every x in [1,2,3] satisfies x > 0    // true
= some x in [1,2,3] satisfies x > 2     // true
```

**Number:**
```feel
= abs(-5)                       // 5
= round up(1.2)                 // 2
= round down(1.8)               // 1
= decimal(1.234, 2)             // 1.23
= modulo(7, 3)                  // 1
```

**Date/Time:**
```feel
= today()
= now()
= date and time("2026-08-20T10:00:00") + duration("P1D")
= day of week(date("2026-08-20"))     // "Thursday"
= month of year(date("2026-08-20"))   // "August"
```

**Control flow:**
```feel
// for loop
= for x in [1,2,3] return x * 2       // [2,4,6]

// filter
= [1,2,3,4][item > 2]                 // [3,4]

// nested condition
= if totalDays > 5 then "long" else if totalDays > 2 then "medium" else "short"
```

### Ví dụ thực tế trong BPMN
```xml
<!-- Gateway condition -->
<bpmn:conditionExpression>= managerApproved = true</bpmn:conditionExpression>
<bpmn:conditionExpression>= totalDays &gt; 5 and leaveType = "ANNUAL"</bpmn:conditionExpression>

<!-- Multi-instance collection -->
<zeebe:loopCharacteristics inputCollection="=approvers" inputElement="approver" />

<!-- Timer động -->
<bpmn:timeDuration>= if priority = "HIGH" then "PT1H" else "PT24H"</bpmn:timeDuration>

<!-- Input mapping với tính toán -->
<zeebe:input source="=totalDays * dailyRate" target="totalAmount" />
```

## 17b. FEEL — Tham chiếu đầy đủ

### Data Types

| Kiểu | Ví dụ | Java Type |
|---|---|---|
| Null | `null` | `null` |
| Number | `42`, `3.14`, `-5` | `BigDecimal` |
| String | `"hello"`, `"dòng 1\ndòng 2"` | `String` |
| Boolean | `true`, `false` | `Boolean` |
| Date | `date("2026-08-20")` hoặc `@"2026-08-20"` | `LocalDate` |
| Time | `time("14:30:00+07:00")` | `OffsetTime` |
| Date-time | `date and time("2026-08-20T14:30:00+07:00")` | `DateTime` |
| Days-time duration | `duration("P3DT2H")` hoặc `@"P3DT2H"` | `Duration` |
| Years-months duration | `duration("P1Y6M")` | `Period` |
| List | `[1, "a", true]` | `List` |
| Context | `{name: "A", age: 30}` | `Map` |

> **Lưu ý**: `@"..."` là viết tắt cho date/time/duration — cùng nghĩa với hàm tương ứng.

### Operators

| Operator | Ví dụ | Ghi chú |
|---|---|---|
| `+`, `-`, `*`, `/` | `= a + b * 2` | Number arithmetic |
| `**` | `= 2 ** 3` → 8 | Luỹ thừa |
| `=`, `!=` | `= status = "APPROVED"` | So sánh (dùng 1 dấu `=`, không phải `==`) |
| `<`, `>`, `<=`, `>=` | `= totalDays >= 5` | |
| `and`, `or`, `not()` | `= a > 5 and b < 3` | Logic |
| `between...and` | `= x between 1 and 10` | Range check |
| `in` | `= x in [1,2,3]` hoặc `= x in (1..10]` | Membership / range |
| `instance of` | `= x instance of number` | Type check |
| `string + string` | `= "Hello " + name` | Nối chuỗi |
| `date + duration` | `= today() + duration("P3D")` | Temporal arithmetic |

### Biểu thức điều kiện

```feel
// if-then-else (bắt buộc có else)
= if totalDays > 5 then "DIRECTOR" else "MANAGER"

// if lồng nhau
= if amount > 1000000 then "VIP"
  else if amount > 100000 then "PRIORITY"
  else "NORMAL"
```

### For Loop & Filter

```feel
// for ... return (tạo list mới)
= for item in orderItems return item.price * item.qty
// → [100, 200, 50]

// filter (lọc list)
= employees[department = "IT"]
// → [{name:"A", department:"IT"}, ...]

// list index (1-based, âm = từ cuối)
= items[1]    // phần tử đầu
= items[-1]   // phần tử cuối
```

### Context Operations

```feel
// Tạo context
= {
    fullName: firstName + " " + lastName,
    isManager: role = "MANAGER",
    displayDays: string(totalDays) + " ngày"
  }

// Merge context
= context merge([baseConfig, overrides])

// Thêm entry
= context put(order, "status", "SHIPPED")

// Lấy entry
= get value(employee, "email")
```

### Hàm String — Đầy đủ

| Hàm | Ví dụ | Kết quả |
|---|---|---|
| `substring(s, pos)` | `substring("foobar", 3)` | `"obar"` |
| `substring(s, pos, len)` | `substring("foobar", 3, 3)` | `"oba"` |
| `string length(s)` | `string length("hello")` | `5` |
| `upper case(s)` | `upper case("abc")` | `"ABC"` |
| `lower case(s)` | `lower case("ABC")` | `"abc"` |
| `contains(s, match)` | `contains("email@x.com", "@")` | `true` |
| `starts with(s, prefix)` | `starts with("PRJ-001", "PRJ")` | `true` |
| `ends with(s, suffix)` | `ends with("file.pdf", ".pdf")` | `true` |
| `matches(s, regex)` | `matches("abc123", "[a-z]+\\d+")` | `true` |
| `replace(s, pattern, repl)` | `replace("2026-08-20", "-", "/")` | `"2026/08/20"` |
| `split(s, delim)` | `split("a,b,c", ",")` | `["a","b","c"]` |
| `string join(list, delim)` | `string join(["a","b"], "-")` | `"a-b"` |
| `trim(s)` ⚡ | `trim("  hi  ")` | `"hi"` |
| `uuid()` ⚡ | `uuid()` | `"7793aab1-..."` |
| `to base64(s)` ⚡ | `to base64("FEEL")` | `"RkVFTA=="` |
| `is blank(s)` ⚡ | `is blank("")` | `true` |
| `extract(s, regex)` ⚡ | `extract("ref 123, 456", "\\d+")` | `["123","456"]` |

> ⚡ = Camunda Extension (không có trong DMN spec gốc)

### Hàm List — Đầy đủ

| Hàm | Ví dụ | Kết quả |
|---|---|---|
| `count(list)` | `count([1,2,3])` | `3` |
| `min(list)` | `min([3,1,2])` | `1` |
| `max(list)` | `max([3,1,2])` | `3` |
| `sum(list)` | `sum([1,2,3])` | `6` |
| `product(list)` | `product([2,3,4])` | `24` |
| `mean(list)` | `mean([1,2,3])` | `2` |
| `median(list)` | `median([8,2,5,3,4])` | `4` |
| `stddev(list)` | `stddev([2,4,7,5])` | `≈2.08` |
| `mode(list)` | `mode([6,3,9,6,6])` | `[6]` |
| `all(list)` | `all([true,true])` | `true` |
| `any(list)` | `any([false,true])` | `true` |
| `append(list, items)` | `append([1,2], 3)` | `[1,2,3]` |
| `concatenate(lists)` | `concatenate([1,2],[3])` | `[1,2,3]` |
| `insert before(list, pos, item)` | `insert before([1,3], 2, 2)` | `[1,2,3]` |
| `remove(list, pos)` | `remove([1,2,3], 2)` | `[1,3]` |
| `reverse(list)` | `reverse([1,2,3])` | `[3,2,1]` |
| `index of(list, match)` | `index of([1,2,3,2], 2)` | `[2,4]` |
| `union(lists)` | `union([1,2],[2,3])` | `[1,2,3]` |
| `distinct values(list)` | `distinct values([1,2,2])` | `[1,2]` |
| `flatten(list)` | `flatten([[1],[2,3]])` | `[1,2,3]` |
| `sort(list, fn)` | `sort([3,1,2], function(x,y) x<y)` | `[1,2,3]` |
| `sublist(list, start)` | `sublist([1,2,3], 2)` | `[2,3]` |
| `list contains(list, el)` | `list contains([1,2], 2)` | `true` |
| `is empty(list)` ⚡ | `is empty([])` | `true` |
| `duplicate values(list)` ⚡ | `duplicate values([1,2,1])` | `[1]` |
| `partition(list, size)` ⚡ | `partition([1,2,3,4,5], 2)` | `[[1,2],[3,4],[5]]` |

### Hàm Numeric

| Hàm | Mô tả |
|---|---|
| `decimal(n, scale)` | Làm tròn đến `scale` chữ số |
| `floor(n)` / `ceiling(n)` | Làm tròn xuống / lên |
| `round up(n, scale)` / `round down(n, scale)` | Hướng ra xa 0 / về 0 |
| `round half up(n, scale)` / `round half down(n, scale)` | Quy tắc 0.5 |
| `abs(n)` | Giá trị tuyệt đối |
| `modulo(a, b)` | Phần dư |
| `sqrt(n)` / `log(n)` / `exp(n)` | Căn / ln / e^n |
| `odd(n)` / `even(n)` | Kiểm tra lẻ / chẵn |
| `random number()` ⚡ | Ngẫu nhiên 0..1 |

### Hàm Temporal

| Hàm | Ví dụ |
|---|---|
| `now()` | Thời điểm hiện tại (có timezone) |
| `today()` | Ngày hiện tại |
| `day of week(date)` | `"Monday"` ... `"Sunday"` |
| `day of year(date)` | 1..366 |
| `week of year(date)` | 1..53 (ISO 8601) |
| `month of year(date)` | `"January"` ... `"December"` |
| `last day of month(date)` ⚡ | Ngày cuối tháng |
| `abs(duration)` | Giá trị tuyệt đối duration |

### Hàm Conversion (Factory)

| Hàm | Mô tả |
|---|---|
| `string(value)` | Bất kỳ → string |
| `number(s)` | String → number |
| `date(s)` / `date(y,m,d)` | Tạo date |
| `time(s)` / `time(h,m,s)` | Tạo time |
| `date and time(s)` / `date and time(date, time)` | Tạo datetime |
| `date and time(dt, timezone)` ⚡ | Chuyển timezone |
| `duration(s)` | String ISO 8601 → duration |
| `years and months duration(from, to)` | Tính khoảng cách 2 date |
| `from json(s)` | JSON string → FEEL value |
| `to json(value)` | FEEL value → JSON string |
| `context(entries)` | List of {key,value} → context |

### Hàm Context

| Hàm | Mô tả |
|---|---|
| `get value(ctx, key)` | Lấy giá trị theo key |
| `get value(ctx, keys)` ⚡ | Lấy nested (path) |
| `get entries(ctx)` | Trả list [{key,value}] |
| `context put(ctx, key, val)` | Thêm/overwrite entry |
| `context put(ctx, keys, val)` | Thêm nested entry |
| `context merge(list)` | Merge nhiều context |

### Quantified Expressions

```feel
// Mọi phần tử thỏa mãn?
= every x in [1,2,3] satisfies x > 0              // true
= every item in orderItems satisfies item.qty > 0  // true

// Tồn tại ít nhất 1?
= some x in [1,2,3] satisfies x > 2               // true
= some emp in employees satisfies emp.role = "ADMIN"
```

### Comments

```feel
// single line comment
/* multi-line
   comment */
= [1,2,3,4][-1]  // returns last item
```

### FEEL ở đâu trong Camunda 8

| Vị trí | Ví dụ |
|---|---|
| Gateway condition | `= managerApproved = true` |
| Timer duration/date/cycle | `= if urgent then "PT1H" else "P1D"` |
| Message correlationKey | `= string(orderId)` |
| Task definition type | `= "payment-" + method` |
| Assignee / candidateGroups | `= managerId` |
| ioMapping source/target | `= totalDays * dailyRate` |
| Multi-instance collection | `= orderItems` |
| Completion condition | `= numberOfCompletedInstances >= 2` |
| Error code | `= "ERR_" + errorCategory` |
| Priority | `= if vip then 90 else 50` |
| DMN input/output expression | `= customer.segment` |
| Form field condition | `= selectedCountry = "VN"` |
| Connector input | `= "Bearer " + secrets.TOKEN` |

### Playground

Thử biểu thức FEEL trực tuyến:
- Java engine: https://camunda.github.io/feel-scala/docs/playground/
- JavaScript engine (feelin): https://nikku.github.io/feelin/

> Nguồn: Tổng hợp từ [FEEL documentation](https://docs.camunda.io/docs/components/modeler/feel/what-is-feel/) — nội dung đã được diễn giải lại kèm ví dụ thực tế.

---

# PHẦN VI — USER TASK

## 18. Zeebe User Task vs Job Worker User Task

| | Zeebe User Task (native) | Job Worker Task (legacy) |
|---|---|---|
| XML | `<zeebe:userTask />` | không có tag này |
| Complete | Zeebe REST/gRPC `newUserTaskCompleteCommand` | Job worker `newCompleteCommand` |
| Tasklist support | Full | Hạn chế |
| Khuyến nghị | ✅ Dùng cái này (8.5+) | Legacy |

## 19. Assignment

```xml
<bpmn:userTask id="Task_Review" name="Duyệt đơn">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:assignmentDefinition
        assignee="=managerId"
        candidateGroups="managers,directors"
        candidateUsers="user1,user2" />
    <zeebe:taskSchedule
        dueDate="=now() + duration(&quot;P3D&quot;)"
        followUpDate="=now() + duration(&quot;P1D&quot;)" />
    <zeebe:priorityDefinition priority="=if urgent then 100 else 50" />
  </bpmn:extensionElements>
</bpmn:userTask>
```

| Attribute | Mô tả |
|---|---|
| `assignee` | Gán trực tiếp 1 người |
| `candidateGroups` | Nhóm được quyền claim task |
| `candidateUsers` | Danh sách user được claim |
| `dueDate` | Hạn hoàn thành |
| `followUpDate` | Ngày cần follow up |
| `priority` | Độ ưu tiên (0-100) |

## 20. Camunda Forms

Camunda 8 hỗ trợ form gắn với User Task:
```xml
<bpmn:userTask id="Task_Review">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:formDefinition formId="leave-review-form" />
  </bpmn:extensionElements>
</bpmn:userTask>
```
3 cách:
- **Camunda Form** (embedded/linked) — thiết kế bằng Form Builder
- **External Form** — `formKey` trỏ tới form ngoài
- **Custom UI** — tự build (như project này dùng React)

---

# PHẦN VII — DMN (BUSINESS RULES)

## 21. Tổng quan DMN

**DMN** (Decision Model and Notation) là chuẩn OMG cho phép mô hình hóa **quyết định nghiệp vụ** tách biệt khỏi code và BPMN. Thay vì if-else trong Java, bạn viết bảng quyết định mà Business Analyst cũng đọc/sửa được.

**Khi nào dùng DMN:**
- Quy tắc thay đổi thường xuyên (bảng phí, điều kiện duyệt, mức ưu tiên...)
- Nhiều điều kiện kết hợp → khó viết if-else
- Cần business owner tự quản lý rule mà không cần developer

**Kiến trúc DMN:**
```
┌─────────────────────────────────────┐
│   Decision Requirements Diagram     │
│            (DRD)                     │
│                                     │
│  ┌──────────┐      ┌──────────┐    │
│  │Input Data│─────▶│ Decision │    │
│  └──────────┘      └─────┬────┘    │
│                           │         │
│  ┌──────────────┐         │         │
│  │Knowledge Src │─────────┘         │
│  └──────────────┘                   │
└─────────────────────────────────────┘
```

| Thành phần | Vai trò |
|---|---|
| **Decision** | Chứa logic quyết định (table hoặc literal expression) |
| **Input Data** | Dữ liệu đầu vào (từ process variables) |
| **Knowledge Source** | Tài liệu tham chiếu (SOP, quy định...) |
| **Business Knowledge Model (BKM)** | Hàm tái sử dụng (literal expression có param) |

## 21b. Decision Table — Chi tiết

### Cấu trúc

```
┌──────────────────────────────────────────────────────┐
│  Decision: "Cấp duyệt nghỉ phép"        Hit: U      │
├──────────┬──────────┬───────────────────────────────┤
│  Input 1 │  Input 2 │  Output                        │
│ totalDays│ leaveType│  approvalLevel                  │
├──────────┼──────────┼───────────────────────────────┤
│  < 3     │ "ANNUAL" │  "MANAGER"                      │
│  [3..5]  │ "ANNUAL" │  "DIRECTOR"                     │
│  > 5     │ "ANNUAL" │  "HR_DIRECTOR"                  │
│  -       │ "UNPAID" │  "HR_DIRECTOR"                  │
│  -       │ "SICK"   │  "MANAGER"                      │
└──────────┴──────────┴───────────────────────────────┘
```

### Input — Cột điều kiện

```xml
<input id="input1" label="Số ngày">
  <inputExpression id="expr1" typeRef="number">
    <text>totalDays</text>   <!-- FEEL expression lấy biến -->
  </inputExpression>
</input>
```

**Input expression** là FEEL, có thể tính toán: `totalDays`, `order.amount`, `date(startDate) - date(endDate)`.

**Input entry** (ô trong bảng) là **Unary Test** — cú pháp so sánh FEEL:

| Unary Test | Ý nghĩa | Ví dụ |
|---|---|---|
| `<`, `>`, `<=`, `>=` | So sánh | `< 3`, `>= 100` |
| `[a..b]` | Range đóng | `[1..5]` (1 ≤ x ≤ 5) |
| `(a..b)` | Range mở | `(0..100)` (0 < x < 100) |
| `[a..b)` | Đóng-mở | `[1..10)` |
| `"value"` | Exact match | `"ANNUAL"` |
| `"A","B"` | Disjunction (OR) | `"ANNUAL","SICK"` |
| `not("X")` | Phủ định | `not("UNPAID")` |
| `-` (hoặc rỗng) | Any (luôn đúng) | `-` |
| `null` | Chỉ match null | `null` |
| `< date("2026-01-01")` | Temporal | Trước ngày cụ thể |

### Output — Cột kết quả

```xml
<output id="output1" label="Cấp duyệt" name="approvalLevel" typeRef="string" />
```

| Attribute | Tác dụng |
|---|---|
| `name` | Tên biến kết quả (quan trọng — code đọc theo cái này) |
| `typeRef` | Kiểu: `string`, `number`, `boolean`, `date` |
| `label` | Nhãn hiển thị (optional) |

**Output entry** là FEEL expression: `"MANAGER"`, `amount * 0.1`, `true`.

**Nhiều output** — trả về context:
```
| totalDays | → approvalLevel | → requiresHR |
| < 3       | "MANAGER"       | false         |
| >= 3      | "DIRECTOR"      | true          |
```
Kết quả: `{approvalLevel: "DIRECTOR", requiresHR: true}`

### Rule — Dòng trong bảng

Mỗi dòng = 1 rule. Rule thỏa mãn khi **TẤT CẢ** input entry đều match. Kết quả = output entry tương ứng.

```xml
<rule id="rule1">
  <inputEntry id="ie1"><text>&lt; 3</text></inputEntry>        <!-- totalDays < 3 -->
  <inputEntry id="ie2"><text>"ANNUAL"</text></inputEntry>      <!-- leaveType = "ANNUAL" -->
  <outputEntry id="oe1"><text>"MANAGER"</text></outputEntry>   <!-- → approvalLevel = "MANAGER" -->
  <description>Nghỉ dưới 3 ngày chỉ cần TP duyệt</description>
</rule>
```

### Hit Policy — Chi tiết

Hit Policy quyết định xử lý thế nào khi nhiều rule match:

| Policy | Ký hiệu | Kết quả | Use case |
|---|---|---|---|
| **Unique** | U | 1 rule duy nhất match | Default — logic không overlap |
| **Any** | A | Nhiều rule match nhưng cùng output | Rule có overlap nhưng kết quả giống nhau |
| **First** | F | Lấy rule đầu tiên match (theo thứ tự) | Rule có priority (viết rule quan trọng lên trên) |
| **Rule Order** | R | List tất cả output (theo thứ tự rule) | Gom nhiều kết quả có thứ tự |
| **Collect** | C | List tất cả output (không thứ tự) | Gom kết quả + có thể aggregate |

**Collect + Aggregator:**

| Aggregator | Ký hiệu | Kết quả |
|---|---|---|
| None | C | List tất cả output |
| SUM | C+ | Tổng tất cả output (number) |
| MIN | C< | Giá trị nhỏ nhất |
| MAX | C> | Giá trị lớn nhất |
| COUNT | C# | Đếm số rule match |

**Ví dụ Collect SUM** — tính tổng thưởng:
```
Hit Policy: C+ (Collect SUM)
| yearsWorked | → bonus |
| >= 1        | 200     |
| >= 2        | 200     |
| >= 5        | 200     |

Input: yearsWorked = 3 → match rule 1,2 → result = 400
```

### Literal Expression

Thay vì bảng, dùng 1 FEEL expression duy nhất:
```feel
if customer.segment = "VIP" then
  basePrice * 0.8
else if customer.orders > 10 then
  basePrice * 0.9
else
  basePrice
```

Dùng khi: logic đơn giản hơn bảng, hoặc cần tính toán phức tạp.

### Business Knowledge Model (BKM)

Hàm tái sử dụng — giống function:
```
BKM: calculateTax(amount, rate)
  = round up(amount * rate / 100, 0)
```

Gọi từ Decision khác: `= calculateTax(order.total, taxRate)`

### Gọi DMN từ BPMN

```xml
<bpmn:businessRuleTask id="Task_Decide" name="Xác định cấp duyệt">
  <bpmn:extensionElements>
    <zeebe:calledDecision decisionId="approval-level-decision"
                          resultVariable="decisionResult"
                          bindingType="latest" />
  </bpmn:extensionElements>
</bpmn:businessRuleTask>
```

| Attribute | Tác dụng |
|---|---|
| `decisionId` | ID của decision (không phải name) |
| `resultVariable` | Biến process nhận kết quả |
| `bindingType` | `latest` / `deployment` / `versionTag` |

**Mapping kết quả:**

| Hit Policy | Single output | Multiple output |
|---|---|---|
| U / A / F (1 rule) | `decisionResult = "MANAGER"` | `decisionResult = {level: "MANAGER", notify: true}` |
| R / C (nhiều rule) | `decisionResult = ["MANAGER","DIRECTOR"]` | `decisionResult = [{level:...}, {level:...}]` |

### Gọi DMN từ Java (không qua BPMN)

```java
var result = zeebeClient.newEvaluateDecisionCommand()
    .decisionId("approval-level-decision")
    .variables(Map.of("totalDays", 5, "leaveType", "ANNUAL"))
    .send().join();

String output = result.getDecisionOutput();  // JSON string
// Parse: {"approvalLevel": "DIRECTOR"}
```

### Deploy DMN

DMN file (`.dmn`) deploy cùng cách BPMN:
```java
@Deployment(resources = {
    "classpath:processes/leave-request.bpmn",
    "classpath:decisions/approval-level.dmn"   // ← thêm DMN
})
```

Hoặc deploy riêng:
```java
zeebeClient.newDeployResourceCommand()
    .addResourceFromClasspath("decisions/approval-level.dmn")
    .send().join();
```

### Ví dụ thực tế — Bảng phí dịch vụ

```
Decision ID: service-fee-decision
Hit Policy: F (First)

| customerType | amount        | → feePercent | → minFee |
|-------------|---------------|-------------|---------|
| "VIP"       | >= 1000000000 | 0.05        | 0       |
| "VIP"       | -             | 0.1         | 50000   |
| "NORMAL"    | >= 500000000  | 0.1         | 100000  |
| "NORMAL"    | -             | 0.15        | 200000  |
```

```java
var result = zeebeClient.newEvaluateDecisionCommand()
    .decisionId("service-fee-decision")
    .variables(Map.of("customerType", "VIP", "amount", 2000000000L))
    .send().join();
// → {feePercent: 0.05, minFee: 0}
```

> Nguồn: Tổng hợp từ [DMN in Modeler](https://docs.camunda.io/docs/components/modeler/dmn/), [Decision Table](https://docs.camunda.io/docs/components/modeler/dmn/decision-table/), [Hit Policy](https://docs.camunda.io/docs/components/modeler/dmn/decision-table-hit-policy/) — nội dung đã được diễn giải lại kèm ví dụ.

---

# PHẦN VIII — CONNECTORS

## 22. Connectors — Tích hợp không cần code

Connectors là **building blocks có sẵn** giúp kết nối process tới hệ thống bên ngoài mà không cần viết job worker. Camunda cung cấp sẵn 50+ connectors.

### Phân loại

| Loại | Chiều | BPMN element | Ví dụ |
|---|---|---|---|
| **Outbound** | Process → Hệ thống ngoài | Service Task | REST, Kafka Produce, SendGrid, Slack |
| **Inbound** | Hệ thống ngoài → Process | Start Event, Catch Event, Boundary Event | Webhook, Kafka Consume, RabbitMQ |

### Cách hoạt động

Connector = **Element Template** + **Connector Runtime**:
1. Template: cấu hình UI trong Modeler (input fields, auth, mapping)
2. Runtime: Java process chạy song song Zeebe, subscribe job type `io.camunda:http-json:1`, xử lý và complete

```
[BPMN] → deploy → [Zeebe tạo job type "io.camunda:http-json:1"]
                       ↓
              [Connector Runtime nhận job]
                       ↓
              [Gọi REST API theo config]
                       ↓
              [Complete job + trả response]
```

### So sánh Connector vs Job Worker

| Tiêu chí | Connector | Job Worker tự viết |
|---|---|---|
| Cần code | ❌ Config trong Modeler | ✅ Java/TypeScript |
| Deploy | Connector Runtime (riêng) | Trong app Spring Boot |
| Logic phức tạp | Hạn chế | Tự do |
| Business logic riêng | Không phù hợp | ✅ |
| Tích hợp API đơn giản | ✅ Nhanh, 0 code | Overkill |
| Custom retry/error | Cơ bản | Toàn quyền |
| Production | Cần Connector Runtime | Chạy trong app |

### Outbound Connectors — Chi tiết

**Các connector phổ biến:**
| Connector | Job Type | Tác dụng |
|---|---|---|
| REST | `io.camunda:http-json:1` | Gọi REST API (GET/POST/PUT/DELETE) |
| GraphQL | `io.camunda:graphql:1` | Gọi GraphQL |
| Kafka Producer | `io.camunda:connector-kafka:1` | Publish message vào Kafka topic |
| RabbitMQ | `io.camunda:connector-rabbitmq:1` | Publish message |
| Slack | `io.camunda:slack:1` | Gửi tin nhắn Slack |
| SendGrid | `io.camunda:sendgrid:1` | Gửi email |
| AWS Lambda | `io.camunda:aws-lambda:1` | Invoke Lambda function |
| AWS SNS | `io.camunda:aws-sns:1` | Publish SNS message |
| AWS SQS | `io.camunda:aws-sqs:1` | Send SQS message |
| Google Drive | `io.camunda:google-drive:1` | Tạo file trên Drive |

## 22b. REST Connector — Chi tiết

### Authentication

| Type | Config |
|---|---|
| None | Không cần |
| API Key | `apiKeyName` + `apiKeyValue` (header hoặc query) |
| Basic | `username` + `password` |
| Bearer Token | `token` |
| OAuth 2.0 | `tokenEndpoint` + `clientId` + `clientSecret` + `scopes` + `audience` |

**Secrets** — không hard-code credential:
```
{{secrets.MY_API_KEY}}
{{secrets.OAUTH_CLIENT_SECRET}}
```

### Request Configuration

```xml
<!-- Ví dụ gọi API kiểm tra nhân viên -->
<bpmn:serviceTask id="Task_CheckEmployee" name="Check nhân viên">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="io.camunda:http-json:1" retries="3" />
    <zeebe:ioMapping>
      <!-- method, url, headers, body là biến connector đọc -->
      <zeebe:input source="GET" target="method" />
      <zeebe:input source='= "https://api.hr.com/v1/employees/" + employeeId' target="url" />
      <zeebe:input source='= {"Authorization": "Bearer " + secrets.HR_TOKEN, "Accept": "application/json"}' target="headers" />
      <zeebe:input source='= {"department": department}' target="queryParameters" />

      <!-- Output: connector trả về object {status, body, headers} -->
      <zeebe:output source="= response.body" target="employeeData" />
      <zeebe:output source="= response.body.remainingLeave" target="remainingLeave" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Biến connector dùng (không đặt trùng tên):**
`method`, `url`, `headers`, `body`, `authentication`, `queryParameters`, `connectionTimeoutInSeconds`, `readTimeoutInSeconds`

### Response

| Biến | Nội dung |
|---|---|
| `response.status` | HTTP status code (200, 404...) |
| `response.body` | Response body (đã parse JSON) |
| `response.headers` | Response headers |

### Error Handling

Connector trả error object khi HTTP ≥ 400:
```json
{
  "code": "400",
  "message": "Bad Request",
  "variables": {
    "response": {
      "body": {"error": "Invalid employeeId"},
      "headers": {"Content-Type": "application/json"}
    }
  }
}
```

Xử lý bằng **Error Boundary Event** + expression:
```feel
if matches(error.code, "404") then
  bpmnError("EMPLOYEE_NOT_FOUND", "Nhân viên không tồn tại")
else if matches(error.code, "5\\d\\d") then
  bpmnError("SERVER_ERROR", error.message)
else null
```

### Retry & Backoff

Mặc định: 3 retries, không delay. Muốn backoff:
```xml
<zeebe:taskDefinition type="io.camunda:http-json:1" retries="5" />
<!-- Trong element template, thêm task header: -->
<!-- key: retryBackoff, value: PT30S  (ISO 8601) -->
```

### Timeout

| Thuộc tính | Default | Ý nghĩa |
|---|---|---|
| `connectionTimeoutInSeconds` | 20 | Timeout kết nối |
| `readTimeoutInSeconds` | 20 | Timeout đọc response |

Đặt `0` = chờ vô hạn (không khuyến nghị).

## 22c. Inbound Connectors

Ngược với outbound — hệ thống ngoài gửi data **vào** process.

### Các loại inbound

| BPMN Element | Tác dụng |
|---|---|
| **Start Event** | Hệ thống ngoài trigger tạo process instance mới |
| **Message Start Event** | Như trên + có idempotency (message ID) |
| **Intermediate Catch Event** | Nhận data giữa process đang chạy |
| **Boundary Event** | Nhận data gắn vào task cụ thể |

### Webhook — phổ biến nhất

Config:
| Field | Mô tả | Ví dụ |
|---|---|---|
| Webhook ID | Path URL | `leave-callback` → `http://host/inbound/leave-callback` |
| Method | HTTP method chấp nhận | POST |
| HMAC auth | Xác thực request bằng HMAC | Optional |
| Activation condition | FEEL filter request | `= request.body.event = "approved"` |
| Result expression | Map vào process variable | `= {leaveId: request.body.id}` |
| Correlation key (payload) | Xác định match instance nào | `= request.body.requestId` |
| Correlation key (process) | Biến trong process | `= leaveDbId` |

**Request context có sẵn:**
```json
{
  "request": {
    "body": { ... },
    "headers": { "content-type": "application/json", ... },
    "params": { "param1": "value1" }
  }
}
```

### Subscription Connectors (Kafka, RabbitMQ, SQS)

Tương tự webhook nhưng lắng nghe message queue thay vì HTTP.

## 22d. Custom Connector

Khi connector sẵn có không đủ → tự viết:

**1. Implement interface:**
```java
@OutboundConnector(
    name = "HR_SYSTEM",
    inputVariables = {"employeeId", "action"},
    type = "hr:integration:1"
)
public class HrConnector implements OutboundConnectorFunction {
    @Override
    public Object execute(OutboundConnectorContext context) {
        var input = context.bindVariables(HrInput.class);
        // gọi HR API...
        return new HrOutput(result);
    }
}
```

**2. Tạo Element Template** (JSON) → publish lên Modeler để team dùng qua UI.

**3. Deploy** cùng Connector Runtime (bundle jar).

> Nguồn: Tổng hợp từ [Introduction to Connectors](https://docs.camunda.io/docs/components/connectors/introduction-to-connectors/), [REST Connector](https://docs.camunda.io/docs/components/connectors/protocol/rest/), [Inbound Connectors](https://docs.camunda.io/docs/components/connectors/use-connectors/inbound/) — nội dung đã được diễn giải lại.

---

# PHẦN IX — PATTERNS NÂNG CAO

## 23. Saga Pattern (Compensation)

Rollback các bước đã thực hiện khi có lỗi ở bước sau.

```
[Đặt phòng] → [Đặt vé] → [Thanh toán] ✗ FAIL
     ↓            ↓
[Hủy phòng] ← [Hủy vé]     ← Compensation triggered
```

BPMN:
```xml
<bpmn:serviceTask id="Task_ReserveRoom" name="Đặt phòng" />
<bpmn:boundaryEvent id="BE_CompRoom" attachedToRef="Task_ReserveRoom">
  <bpmn:compensateEventDefinition />
</bpmn:boundaryEvent>
<bpmn:serviceTask id="Task_CancelRoom" name="Hủy phòng" isForCompensation="true" />
<bpmn:association associationDirection="One"
                  sourceRef="BE_CompRoom" targetRef="Task_CancelRoom" />

<!-- Trigger khi lỗi -->
<bpmn:endEvent id="End_Compensate">
  <bpmn:compensateEventDefinition />
</bpmn:endEvent>
```

## 24. Timeout & Escalation Pattern

```
[Manager duyệt]
    ├─ 24h boundary (non-interrupting) → Gửi nhắc nhở
    ├─ 48h boundary (interrupting)     → Escalate lên Director
    └─ Message boundary                → Nhân viên hủy đơn
```

## 25. Parallel Approval Pattern

```
        ┌─ [Manager duyệt] ─┐
[Fork] ─┤                    ├─ [Join] → [Cả 2 đồng ý?]
        └─ [Director duyệt] ─┘
```

## 26. Retry với Exponential Backoff

```java
@JobWorker(type = "call:externalApi", autoComplete = false)
public void callApi(JobClient client, ActivatedJob job) {
    int attempt = 3 - job.getRetries();  // lần thử thứ mấy
    try {
        externalApi.call();
        client.newCompleteCommand(job.getKey()).send().join();
    } catch (TransientException ex) {
        // Backoff tăng dần: 5s, 25s, 125s
        Duration backoff = Duration.ofSeconds((long) Math.pow(5, attempt));
        client.newFailCommand(job.getKey())
              .retries(job.getRetries() - 1)
              .retryBackoff(backoff)
              .errorMessage(ex.getMessage())
              .send().join();
    } catch (PermanentException ex) {
        // Lỗi không thể retry → BPMN Error để process xử lý
        client.newThrowErrorCommand(job.getKey())
              .errorCode("API_PERMANENT_FAILURE")
              .send().join();
    }
}
```

## 27. Idempotency

Zeebe có thể gửi lại job (at-least-once delivery). Worker phải **idempotent**:
```java
@JobWorker(type = "payment:charge", autoComplete = false)
public void charge(JobClient client, ActivatedJob job) {
    String idempotencyKey = String.valueOf(job.getKey());  // job key là unique

    if (paymentRepo.existsByIdempotencyKey(idempotencyKey)) {
        // Đã xử lý rồi → complete luôn, không charge lại
        client.newCompleteCommand(job.getKey()).send().join();
        return;
    }
    // ... charge và lưu idempotencyKey
}
```

---

# PHẦN X — VẬN HÀNH

## 28. Deploy & Versioning

```java
@SpringBootApplication
@Deployment(resources = {
    "classpath:processes/validate-leave.bpmn",
    "classpath:processes/leave-request.bpmn"
})
public class CamundaLeaveRequestApplication { }
```

**Versioning:**
- Deploy file thay đổi → Zeebe tạo version mới (v1, v2, v3...)
- Instance đang chạy → giữ nguyên version cũ
- Instance mới → dùng `latestVersion()` hoặc chỉ định `.version(2)`

## 29. Process Instance Migration

Chuyển instance đang chạy sang version mới:
```java
zeebeClient.newMigrateProcessInstanceCommand(instanceKey)
    .migrationPlan(targetProcessDefinitionKey)
    .addMappingInstruction("Task_OldName", "Task_NewName")
    .send().join();
```

**Hạn chế:**
| Được | Không được |
|---|---|
| Thêm/bớt node phía sau token | Đổi element type |
| Đổi condition | Migrate qua parallel gateway |
| Rename task (map ID) | Thay đổi cấu trúc lớn |

## 30. Modify Process Instance (chữa cháy)

Move token thủ công:
```java
zeebeClient.newModifyProcessInstanceCommand(instanceKey)
    .terminateElement(currentElementInstanceKey)
    .and()
    .activateElement("Task_Target")
    .withVariables(Map.of("fixedVar", true))
    .send().join();
```

Dùng khi: process kẹt ở node sai, cần đẩy token sang node khác.

## 31. Monitoring với Operate

| Chức năng | Mô tả |
|---|---|
| **Dashboard** | Tổng quan instances, incidents |
| **Processes** | Danh sách process definitions + versions |
| **Instance detail** | Xem BPMN + token position + variables + audit log |
| **Incidents** | Danh sách lỗi, retry/resolve |
| **Batch operations** | Cancel/retry/migrate nhiều instance cùng lúc |

## 32. Cấu hình môi trường

**Local (Podman/Docker):**
```yaml
camunda:
  client:
    mode: self-managed
    zeebe:
      grpc-address: http://localhost:26500
      rest-address: http://localhost:8080
      security:
        plaintext: true
  tasklist:
    base-url: http://localhost:8082
  operate:
    base-url: http://localhost:8081
```

**Self-Managed với Keycloak:**
```yaml
camunda:
  client:
    mode: self-managed
    auth:
      client-id: zeebe
      client-secret: ${ZEEBE_SECRET}
      token-url: https://keycloak/auth/realms/camunda-platform/protocol/openid-connect/token
    zeebe:
      grpc-address: https://zeebe.company.com:443
      audience: zeebe-api
```

**SaaS:**
```yaml
camunda:
  client:
    mode: saas
    cloud:
      cluster-id: ${CLUSTER_ID}
      client-id: ${CLIENT_ID}
      client-secret: ${CLIENT_SECRET}
      region: bru-2
```

---

## 31b. Operate — Hướng dẫn chi tiết

### Operate là gì

Operate là công cụ **giám sát và khắc phục sự cố** process instances chạy trong Zeebe. Cung cấp:
- Tầm nhìn vào instances đang chạy và đã hoàn thành
- Resolve incidents (update variables, retry)
- Cancel / modify instances
- Batch operations (retry/cancel/migrate hàng loạt)
- View audit log mỗi instance

### Giao diện chính

| Tab | Hiển thị |
|---|---|
| **Dashboard** | Tổng số instances (active, incidents, completed), chart theo thời gian |
| **Processes** | List process definitions + versions, instance counts per version |
| **Instances** | Filter theo state/process/version/errors, click vào instance → detail |
| **Instance Detail** | BPMN diagram + token position, Variables, Incidents, Audit Log |

### Incident — Khái niệm cốt lõi

**Incident = process instance bị kẹt, cần can thiệp.**

Incident xảy ra khi:
| Nguyên nhân | Ví dụ |
|---|---|
| Job failed + hết retries | Worker throw exception, retry = 0 |
| Expression lỗi | Gateway condition trả null thay vì boolean |
| Timer expression sai kiểu | Duration trả string thay ISO format |
| Decision evaluate lỗi | DMN input type mismatch |
| BPMN Error không bắt được | `throwErrorCommand` mà không có Error Boundary |

### Resolve Incident — Quy trình

```
1. Vào Operate → tab Incidents → chọn instance
2. Xem chi tiết lỗi (error message rất rõ ràng)
3. Xác định nguyên nhân:
   - Variable sai? → Sửa variable
   - Code worker lỗi? → Fix code, redeploy worker
   - Config sai? → Fix config
4. Sửa variable (nếu cần) — nhấn icon ✏️ bên cạnh biến
5. Click "Retry" → Zeebe thử lại element đó
6. Nếu vẫn lỗi → incident mới tạo → lặp lại
```

**Sửa bằng code (không qua UI):**
```java
// 1. Update biến
zeebeClient.newSetVariablesCommand(incident.getElementInstanceKey())
    .variables(Map.of("orderValue", 99))  // sửa từ "99" (string) thành 99 (number)
    .send().join();

// 2. Tăng retry cho job (nếu incident do job fail)
zeebeClient.newUpdateRetriesCommand(incident.getJobKey())
    .retries(3)
    .send().join();

// 3. Đánh dấu incident đã resolve
zeebeClient.newResolveIncidentCommand(incident.getKey())
    .send().join();
```

### Cancel Process Instance

Hủy instance đang chạy (khi không cần nữa hoặc bị stuck không thể fix):
```java
zeebeClient.newCancelInstanceCommand(processInstanceKey)
    .send().join();
```
Trong Operate: chọn instance → nút "Cancel" trên cùng.

### Batch Operations

| Operation | Tác dụng |
|---|---|
| Batch Cancel | Hủy nhiều instance cùng lúc (filter theo process/version/state) |
| Batch Retry | Retry tất cả incidents của 1 nhóm instance |
| Batch Migrate | Chuyển nhiều instance sang version mới |
| Batch Modify | Move token hàng loạt |

### Monitor Operation Status

Sau khi thực hiện batch operation, Operate cho phép theo dõi tiến trình:
- Xem % hoàn thành
- Xem instance nào fail (lý do)
- Retry riêng instance fail

### Tips sử dụng Operate hiệu quả

| Mẹo | Chi tiết |
|---|---|
| Filter thường xuyên | Bookmark filter "state = INCIDENT" cho process chính |
| Variable naming | Đặt tên biến rõ ràng → dễ debug trong Operate |
| Structured errors | Worker nên set error message mô tả → hiện trong Incidents |
| Tự động hóa | Dùng Operate API để tự động retry/cancel dựa trên rules |
| Version tracking | Luôn xem instance đang chạy version nào trước khi fix |

## 31c. Optimize — Analytics & BI

**Optimize** cung cấp phân tích hiệu suất quy trình (Enterprise feature).

| Tính năng | Mô tả |
|---|---|
| **Process KPIs** | Thời gian trung bình hoàn thành, % incident, bottleneck |
| **Heatmap** | Vẽ lên BPMN diagram node nào mất nhiều thời gian nhất |
| **Reports** | Custom report theo filter (thời gian, biến, assignee...) |
| **Dashboards** | Tổ hợp nhiều report trên 1 trang |
| **Alerts** | Gửi thông báo khi KPI vượt ngưỡng |
| **Branching analysis** | % đi nhánh nào ở gateway → tối ưu logic |

**Ví dụ**: quy trình nghỉ phép 2 tuần trước mất trung bình 4h duyệt, tuần này 12h → alert → phát hiện TP đi công tác → assign lại.

> Lưu ý: Optimize cần Enterprise license. Trong project demo (Self-Managed local) chỉ chạy Operate.

## 31d. Multi-Tenancy

### Khái niệm

Multi-tenancy cho phép **nhiều nhóm/phòng ban/khách hàng** dùng chung 1 cài đặt Camunda 8 mà dữ liệu cách ly logic.

| Đặc điểm | Chi tiết |
|---|---|
| Cách ly | Logic (tenant ID gắn mỗi data entry), không phải physical |
| Lưu trữ | Cùng database/elasticsearch |
| Bảo mật | Access control qua Identity (Keycloak) |
| Tenant ID | Alphanumeric + `-` `_` `.`, max 31 chars |
| Default tenant | `<default>` — reserved, không sửa được |
| Availability | **Self-Managed only** (không có trên SaaS) |

### Cách hoạt động

```
┌─────────────────────────────────────────────┐
│              Camunda 8 Installation          │
│                                              │
│  Tenant "dept-hr"    Tenant "dept-finance"   │
│  ┌─────────────┐    ┌─────────────────┐     │
│  │ Process A   │    │ Process B       │     │
│  │ Instances   │    │ Instances       │     │
│  │ Jobs, Tasks │    │ Jobs, Tasks     │     │
│  └─────────────┘    └─────────────────┘     │
│                                              │
│  ─────────── Shared Infrastructure ──────── │
│  Zeebe | Elasticsearch | Identity           │
└─────────────────────────────────────────────┘
```

**Inherited ownership:**
```
User deploy process → tenant "dept-hr"
  → Process definition thuộc "dept-hr"
    → Instance start → thuộc "dept-hr"
      → Job, User Task, Variables → đều thuộc "dept-hr"
```

### Cấu hình

**1. Enable trong Zeebe:**
```yaml
zeebe:
  broker:
    gateway:
      multitenancy:
        enabled: true
```

**2. Cấu hình Identity (Keycloak):**
- Tạo tenant trong Identity Admin
- Assign user/group vào tenant
- User chỉ thấy data của tenant được assign

**3. Client gửi tenant ID khi deploy/start:**
```java
// Deploy cho tenant cụ thể
zeebeClient.newDeployResourceCommand()
    .addResourceFromClasspath("leave-request.bpmn")
    .tenantId("dept-hr")
    .send().join();

// Start instance cho tenant
zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("leave-request")
    .latestVersion()
    .tenantId("dept-hr")
    .variables(Map.of("employeeId", "thanhbc1"))
    .send().join();
```

### Khi nào dùng Multi-Tenancy

| Use case | Ví dụ |
|---|---|
| Nhiều phòng ban dùng chung platform | HR, Finance, IT — mỗi phòng có process riêng |
| SaaS product dùng Camunda | Mỗi khách hàng = 1 tenant |
| Môi trường dev/staging/prod trên 1 cluster | `tenant-dev`, `tenant-staging` |
| Compliance isolation | Dữ liệu phòng ban A không nhìn được bởi B |

### Hạn chế

- Phải bật authentication (Identity/Keycloak) — không chạy được với `dev-data` profile
- Không hỗ trợ cross-tenant query trong 1 request
- Mỗi resource (process, decision, form) thuộc đúng 1 tenant
- SaaS không hỗ trợ (dùng Organizations thay thế)

## 31e. Authorization & Access Control

### Resource-Based Authorization

Camunda 8 cho phép kiểm soát ai được làm gì với từng loại resource:

| Resource | Permissions |
|---|---|
| Process Definition | CREATE, READ, UPDATE, DELETE |
| Process Instance | CREATE, READ, UPDATE, DELETE |
| Decision Definition | CREATE, READ, UPDATE, DELETE |
| Decision Instance | READ |
| User Task | CREATE, READ, UPDATE, DELETE |
| Authorization (meta) | CREATE, READ, UPDATE, DELETE |

### Cấu hình qua Identity

```
Identity (Keycloak)
  ├── Users: thanhbc1, manager01, hr01
  ├── Groups: employees, managers, hr-team
  ├── Roles: admin, process-deployer, task-user
  └── Tenants: dept-hr, dept-finance
       └── Members: [users/groups assigned]
```

**Mapping phổ biến:**
| Role | Quyền |
|---|---|
| `admin` | Full access mọi resource |
| `process-deployer` | Deploy process/decision, không cancel instance |
| `task-user` | Claim và complete user task được assign |
| `viewer` | Xem Operate dashboard, không sửa |

### Trong project demo

Project này chạy local với `SPRING_PROFILES_ACTIVE=dev-data` → **không có auth** (mọi request đều được phép). Trong production cần:
1. Bật Identity (Keycloak)
2. Cấu hình client ID/secret cho mỗi app
3. Assign roles + tenants cho users
4. Remove `dev-data` profile

> Nguồn: Tổng hợp từ [Incidents](https://docs.camunda.io/docs/8.7/components/concepts/incidents/), [Operate Introduction](https://docs.camunda.io/docs/components/operate/operate-introduction/), [Resolve Incidents](https://docs.camunda.io/docs/components/operate/userguide/resolve-incidents-update-variables/), [Multi-tenancy](https://docs.camunda.io/docs/8.7/self-managed/concepts/multi-tenancy/) — nội dung đã được diễn giải lại kèm ví dụ.

---

# PHẦN XI — BEST PRACTICES

## 33. Thiết kế BPMN

| Nên | Không nên |
|---|---|
| Đặt tên node theo nghiệp vụ ("Duyệt đơn") | Tên kỹ thuật ("callAPI1") |
| Giữ process phẳng, dùng Call Activity khi phức tạp | Nhồi 50 node vào 1 process |
| Explicit error handling (Error Boundary) | Dựa vào incident |
| ioMapping để kiểm soát biến | Merge biến tự do |
| 1 process = 1 mục tiêu nghiệp vụ | Process làm nhiều việc không liên quan |

## 34. Variables

| Nên | Không nên |
|---|---|
| Giữ variables nhỏ, chỉ ID/reference | Lưu cả object lớn (BLOB, list 10k items) |
| Dùng `fetchVariables` trong worker | Fetch tất cả biến mỗi job |
| Đặt tên camelCase, mô tả rõ | Tên viết tắt khó hiểu |
| Lưu chi tiết trong DB, chỉ ID trong process | Dùng Camunda như database |

Giới hạn: variable payload tối đa **4MB** (mặc định), nên giữ dưới 100KB.

## 35. Worker

| Nên | Không nên |
|---|---|
| Idempotent (dùng job key) | Giả định job chỉ chạy 1 lần |
| Timeout phù hợp với thời gian xử lý | Để mặc định cho job chạy 10 phút |
| Catch exception, quyết định retry/error | Để exception thoát ra tự do |
| Worker nhỏ, làm 1 việc | 1 worker làm 10 việc |
| Log có structure (key=value) | Log text tự do |

## 36. Error Handling Strategy

```
Lỗi tạm thời (network, timeout)
    → newFailCommand + retryBackoff

Lỗi nghiệp vụ (số dư không đủ, data invalid)
    → newThrowErrorCommand → Error Boundary → nhánh xử lý riêng

Lỗi lập trình (NPE, bug)
    → để thành incident → sửa code → retry
```

## 37. Performance

| Vấn đề | Giải pháp |
|---|---|
| Throughput thấp | Tăng `maxJobsActive`, thêm worker instance |
| Latency cao | Giảm `pollInterval`, dùng job streaming (8.4+) |
| Variables lớn | Chỉ lưu ID, dùng `fetchVariables` |
| Nhiều incident | Xem lại retry strategy, thêm Error Boundary |
| Elasticsearch chậm | Tăng resource ES, giảm export volume |

---

# PHẦN XII — LUỒNG THỰC TẾ (PROJECT DEMO)

## 38. Kiến trúc tích hợp

```
[React :5173]
    │  POST /api/leaves (submit)
    │  POST /api/tasklist/tasks/search (lấy task)
    │  POST /api/tasklist/tasks/{id}/complete (duyệt)
    ▼
[Spring Boot :8090]
    │  ZeebeClient: createInstance, userTaskComplete
    │  @JobWorker: poll jobs (gRPC long-polling)
    │  RestTemplate: proxy sang Tasklist API
    ▼
[Zeebe :26500 (gRPC) / :8080 (REST)]
    │  export events
    ▼
[Elasticsearch :9200]
    ├──▶ [Operate :8081]  monitor
    └──▶ [Tasklist :8082] user task API
    
[PostgreSQL] ← JPA (business data: users, leave_records)
```

## 39. Luồng nghiệp vụ

```
Submit đơn (React)
    ↓ POST /api/leaves + JWT
LeaveController (lấy employeeId từ JWT, không tin body)
    ↓
LeaveService:
    1. JPA save LeaveRecord (PENDING) → PostgreSQL
    2. zeebeClient.newCreateInstanceCommand() → Zeebe
    3. update processInstanceKey vào record
    ↓
Zeebe chạy BPMN:
    [Bắt đầu] → [Call Activity: Kiểm tra đơn]
                     ↓ sub-process
                [Kiểm tra ngày] → [Kiểm tra trùng lịch] → [Kiểm tra ngày phép]
                     ↓ trả validationPassed
                <Đơn hợp lệ?>
                     ├─ Không → [Lưu REJECTED] → [Mail] → End
                     └─ Đạt → [Trưởng phòng] (User Task, DỪNG)
                                   ↓ React duyệt
                              <Trưởng phòng duyệt?>
                                   ├─ Đồng ý → [Mail] → [Giám đốc] (DỪNG)
                                   │                        ↓
                                   │                   <Giám đốc duyệt?>
                                   │                        ├─ Đồng ý → [Lưu APPROVED] → [Mail] → End ✅
                                   │                        └─ Từ chối → [Lưu REJECTED] → [Mail] → End ❌
                                   └─ Từ chối → [Mail] → [Lưu REJECTED] → End ❌
```

## 40. Mapping variable giữa các tầng

| Frontend | Process Variable | BPMN sử dụng | Worker đọc |
|---|---|---|---|
| `employeeId` (từ JWT) | `employeeId` | ioMapping input | `vars.get("employeeId")` |
| `managerApproved` | `managerApproved` | Gateway condition | — |
| `hrApproved` | `hrApproved` | Gateway condition | — |
| — | `validationPassed` | Gateway condition | worker return |
| — | `leaveDbId` | ioMapping input | `vars.get("leaveDbId")` |

---

# PHẦN XIII — TROUBLESHOOTING

## 41. Lỗi thường gặp

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Attribute 'type' must be present` | Modeler tự thêm `executionListener` rỗng | Xóa block đó khỏi BPMN |
| `No enum constant ClientMode.simple` | Mode không hợp lệ | Dùng `self-managed`/`saas`/`oidc` |
| `Failed while requesting access token 400` | SDK cố lấy OAuth nhưng config sai | Local: bỏ/để rỗng auth config |
| `Connection refused :26500` | Zeebe chưa chạy hoặc sai address | Check container, dùng IP WSL |
| `401 Unauthorized` (Tasklist) | Container thiếu dev profile | `SPRING_PROFILES_ACTIVE=dev-data` |
| Incident ở Gateway | Biến điều kiện thiếu/sai tên | Set biến qua API → Retry, hoặc Cancel |
| Process kẹt ở Service Task | Worker không chạy / type không khớp | Check worker registered, khớp `type` |
| `no diagram to display` (Modeler) | BPMN thiếu `<bpmndi:BPMNDiagram>` | Bổ sung diagram section |

## 42. Debug checklist

```
1. Backend có start OK? → xem log "Started ...Application"
2. BPMN deploy OK?      → log "Deployed: <processId:version>"
3. Worker register OK?  → log "Starting Zeebe worker: type=..."
4. Process start OK?    → log "camunda_process_started processInstanceKey=..."
5. Token đang ở đâu?    → Operate → instance detail
6. Variables đúng?      → Operate → Variables tab
7. Có incident?         → Operate → Incidents
8. Worker nhận job?     → log "send_email_start ..." / "save_leave_record_start ..."
```

---

# PHẦN XIV — CHEAT SHEET

## 43. Timer cú pháp
```
PT15M          15 phút
PT2H           2 giờ
P3D            3 ngày
P1W            1 tuần
P1M            1 tháng
R3/PT1H        lặp 3 lần mỗi giờ
R/P1D          lặp vô hạn mỗi ngày
2026-12-31T23:59:59Z    thời điểm cụ thể
0 0 9 * * MON-FRI       cron
```

## 44. FEEL nhanh
```feel
= a > b                          so sánh
= a and b / a or b / not(a)      logic
= if x then "A" else "B"         điều kiện
= list[item > 5]                 filter
= for x in list return x * 2      map
= count(list) / sum(list)         aggregate
= contains(str, "sub")            string
= today() + duration("P1D")       date math
```

## 45. Worker template
```java
@JobWorker(type = "domain:action", autoComplete = false, timeout = 30000)
public void handle(JobClient client, ActivatedJob job) {
    Map<String, Object> vars = job.getVariablesAsMap();
    String header = job.getCustomHeaders().get("key");
    try {
        // logic
        client.newCompleteCommand(job.getKey())
              .variables(Map.of("result", value))
              .send().join();
    } catch (RetryableException e) {
        client.newFailCommand(job.getKey())
              .retries(job.getRetries() - 1)
              .retryBackoff(Duration.ofSeconds(30))
              .errorMessage(e.getMessage())
              .send().join();
    } catch (BusinessException e) {
        client.newThrowErrorCommand(job.getKey())
              .errorCode("BUSINESS_ERROR")
              .errorMessage(e.getMessage())
              .send().join();
    }
}
```

## 46. Command nhanh
```java
// Start
zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("id").latestVersion().variables(map).send().join();

// Cancel
zeebeClient.newCancelInstanceCommand(instanceKey).send().join();

// Complete user task
zeebeClient.newUserTaskCompleteCommand(taskKey).variables(map).send().join();

// Publish message
zeebeClient.newPublishMessageCommand()
    .messageName("name").correlationKey("key").variables(map).send().join();

// Broadcast signal
zeebeClient.newBroadcastSignalCommand().signalName("name").send().join();

// Set variables
zeebeClient.newSetVariablesCommand(elementKey).variables(map).send().join();

// Resolve incident
zeebeClient.newResolveIncidentCommand(incidentKey).send().join();
```

---

# PHẦN XV — LỘ TRÌNH HỌC

## 47. Cơ bản (1-2 tuần)
- [ ] Hiểu kiến trúc Zeebe/Tasklist/Operate/Elasticsearch
- [ ] Vẽ BPMN đơn giản: Start → User Task → Gateway → End
- [ ] Start process từ code (`newCreateInstanceCommand`)
- [ ] Viết Job Worker đơn giản (`autoComplete = true`)
- [ ] Complete User Task từ API
- [ ] Xem process trong Operate

## 48. Trung cấp (2-4 tuần)
- [ ] ioMapping input/output
- [ ] FEEL expressions (condition, filter, function)
- [ ] Timer Boundary Event (reminder, escalate)
- [ ] Message Event (cancel, external trigger)
- [ ] Error Boundary + `newThrowErrorCommand`
- [ ] Call Activity (sub-process)
- [ ] Parallel Gateway
- [ ] Retry strategy + incident handling

## 49. Nâng cao (1-3 tháng)
- [ ] Multi-instance (parallel/sequential)
- [ ] Compensation (Saga pattern)
- [ ] Event Subprocess
- [ ] DMN Decision Table
- [ ] Process Instance Migration
- [ ] Modify Process Instance
- [ ] Connectors (REST, Kafka)
- [ ] Performance tuning (partition, worker scaling)
- [ ] Multi-tenancy
- [ ] Zeebe cluster architecture (partition, replication, Raft)

---

## Nguồn tham khảo

- [Camunda 8 Docs — BPMN Coverage](https://docs.camunda.io/docs/components/modeler/bpmn/bpmn-coverage/) — danh sách element được hỗ trợ
- [Camunda 8 Docs — Events](https://docs.camunda.io/docs/components/modeler/bpmn/events/) — chi tiết event types
- [Camunda 8 Docs — Tasks](https://docs.camunda.io/docs/components/modeler/bpmn/tasks/) — chi tiết task types
- [Camunda 8 Docs — FEEL Language Guide](https://docs.camunda.io/docs/components/modeler/feel/language-guide/feel-functions/) — built-in functions
- [Camunda 8 Docs — Compensation Events](https://docs.camunda.io/docs/components/modeler/bpmn/compensation-events/) — Saga pattern
- [Camunda 8 Docs — Event Subprocess](https://docs.camunda.io/docs/components/modeler/bpmn/event-subprocesses/) — scope và variables
- [BPMN 2.0 Symbols Reference](https://camunda.com/en/bpmn/reference/) — ký hiệu BPMN đầy đủ

*Nội dung được tổng hợp và diễn giải lại từ tài liệu chính thức Camunda, kết hợp ví dụ thực tế từ project demoCamunda8.*

---

*Tài liệu tổng hợp — thanhbc, PVcomBank*
