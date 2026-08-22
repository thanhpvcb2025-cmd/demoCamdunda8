# Camunda 8 — Chi tiết Element & Properties

Tra cứu từng element BPMN: tác dụng gì, có những properties nào, mỗi property làm gì, kèm ví dụ XML.

---

# MỤC LỤC

**Tasks**: [Service Task](#1-service-task) · [User Task](#2-user-task) · [Receive Task](#3-receive-task) · [Send Task](#4-send-task) · [Business Rule Task](#5-business-rule-task) · [Script Task](#6-script-task) · [Manual Task](#7-manual-task--undefined-task)

**Subprocess**: [Embedded](#8-embedded-subprocess) · [Call Activity](#9-call-activity) · [Event Subprocess](#10-event-subprocess) · [Ad-Hoc Sub-Process](#101-ad-hoc-sub-process-87)

**Gateways**: [Exclusive](#11-exclusive-gateway-xor) · [Parallel](#12-parallel-gateway-and) · [Inclusive](#13-inclusive-gateway-or) · [Event-based](#14-event-based-gateway)

**Events**: [None](#15-none-event) · [Message](#16-message-event) · [Timer](#17-timer-event) · [Error](#18-error-event) · [Signal](#19-signal-event) · [Conditional](#20-conditional-event) · [Escalation](#21-escalation-event) · [Compensation](#22-compensation-event) · [Terminate](#23-terminate-end-event) · [Link](#24-link-event)

**Markers**: [Multi-Instance](#25-multi-instance) · [Loop](#26-loop-marker)

**Chung**: [ioMapping](#27-iomapping-inputoutput) · [Execution Listeners](#28-execution-listeners) · [Task Listeners](#29-task-listeners) · [Sequence Flow](#30-sequence-flow) · [Task Headers](#31-task-headers) · [Extension Properties](#32-extension-properties) · [Example Data](#33-example-data) · [Job Priority](#34-job-priority) · [Linked Resources](#35-linked-resources) · [Version Tag](#36-version-tag) · [General & Documentation](#37-general--documentation) · [Element Template](#38-element-template-metadata)

---

# TASKS

## 1. Service Task

**Tác dụng**: Đại diện công việc do **máy/hệ thống** thực hiện. Khi token đến, Zeebe tạo 1 **job** và dừng lại chờ worker xử lý xong.

**Properties:**

| Property | Bắt buộc | Kiểu | Tác dụng |
|---|---|---|---|
| `taskDefinition.type` | ✅ | String / FEEL | ID để worker biết job này của mình. Worker đăng ký cùng `type` sẽ nhận job |
| `taskDefinition.retries` | Không | Number (default 3) | Số lần retry khi worker báo fail. Hết retries → incident |
| `taskHeaders` | Không | key-value | Metadata tĩnh truyền cho worker. Dùng làm config, phân biệt hành vi |
| `ioMapping.input` | Không | FEEL | Tạo biến local cho task (transform data trước khi worker nhận) |
| `ioMapping.output` | Không | FEEL | Lọc biến từ worker trả về, chỉ merge cái khai báo |

**Ví dụ đầy đủ:**
```xml
<bpmn:serviceTask id="Task_SendEmail" name="Gửi email">
  <bpmn:extensionElements>
    <!-- type: worker nào xử lý; retries: retry 5 lần nếu fail -->
    <zeebe:taskDefinition type="demo-leave:sendEmail" retries="5" />

    <!-- headers: config tĩnh, worker đọc để biết dùng template nào -->
    <zeebe:taskHeaders>
      <zeebe:header key="template" value="manager-approved" />
      <zeebe:header key="priority" value="high" />
    </zeebe:taskHeaders>

    <!-- input: tạo biến local, có thể tính toán -->
    <zeebe:ioMapping>
      <zeebe:input source="=employeeId" target="recipientId" />
      <zeebe:input source="=totalDays * 8" target="totalHours" />
      <!-- output: chỉ merge biến này, biến khác worker trả về bị bỏ -->
      <zeebe:output source="=notificationSent" target="emailSent" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**`type` động bằng FEEL** — chọn worker theo runtime:
```xml
<zeebe:taskDefinition type='= "payment-" + paymentMethod' retries="3" />
```
Nếu `paymentMethod = "visa"` → job type = `payment-visa`.

**Worker Java tương ứng:**
```java
@JobWorker(type = "demo-leave:sendEmail", autoComplete = false)
public void sendEmail(JobClient client, ActivatedJob job) {
    // Đọc header (config từ BPMN)
    String template = job.getCustomHeaders().get("template");    // "manager-approved"
    String priority = job.getCustomHeaders().get("priority");     // "high"

    // Đọc variables (bao gồm biến từ input mapping)
    Map<String, Object> vars = job.getVariablesAsMap();
    String recipientId = (String) vars.get("recipientId");        // từ input mapping

    // Xử lý...
    client.newCompleteCommand(job.getKey())
          .variables(Map.of("notificationSent", true))            // output mapping lọc cái này
          .send().join();
}
```

---

## 2. User Task

**Tác dụng**: Công việc cần **con người** thực hiện. Zeebe tạo user task instance và dừng chờ đến khi có lệnh complete.

**2 kiểu implementation:**

| Kiểu | XML | Khuyến nghị |
|---|---|---|
| **Camunda User Task** (native) | Có `<zeebe:userTask />` | ✅ Từ 8.6+ |
| **Job Worker User Task** | Không có tag đó | Deprecated |

### Bản đồ panel Modeler → XML

Panel Properties của User Task trong Camunda Modeler có đúng các nhóm sau. Bảng này map từng nhóm sang XML để tra nhanh:

| Nhóm trong panel | Field hiển thị | XML sinh ra | Engine có đọc? |
|---|---|---|---|
| **General** | Name, ID, Documentation | `name` / `id` attr, `<bpmn:documentation>` | Chỉ `id` |
| **Assignment** | Assignee, Candidate groups, Candidate users | `<zeebe:assignmentDefinition>` | ✅ |
| **Assignment** | Due date, Follow up date | `<zeebe:taskSchedule>` | ✅ |
| **Assignment** | **Priority** *(fx)* | `<zeebe:priorityDefinition priority="…">` | ✅ |
| **Form** | Type = `<none>` | không sinh gì | — |
| **Form** | Type = Camunda Form → Form ID, Binding, Version tag | `<zeebe:formDefinition formId bindingType versionTag>` | ✅ |
| **Form** | Type = Custom form key / External → External reference | `<zeebe:formDefinition externalReference>` | ✅ (app tự đọc) |
| **Form** | Type = Embedded *(chỉ job worker)* | `<zeebe:formDefinition formKey>` + `<zeebe:userTaskForm>` | ✅ |
| **Input mapping** | Local variable name ← Assignment value | `<zeebe:ioMapping><zeebe:input>` | ✅ |
| **Output mapping** | Process variable name ← Variable assignment | `<zeebe:ioMapping><zeebe:output>` | ✅ |
| **Headers** | Key / Value | `<zeebe:taskHeaders><zeebe:header>` | ✅ (metadata tĩnh) |
| **Task listeners** | Event type, Listener type, Retries | `<zeebe:taskListeners>` | ✅ (8.7+) |
| **Execution listeners** | Event type, Listener type, Retries | `<zeebe:executionListeners>` | ✅ (8.6+) |
| **Extension properties** | Name / Value | `<zeebe:properties><zeebe:property>` | ❌ chỉ tooling |
| **Example data** | JSON | metadata Modeler | ❌ chỉ Modeler |
| **Multi-instance** *(khi bật marker)* | Input collection… | `<bpmn:multiInstanceLoopCharacteristics>` | ✅ |

> Trong ảnh panel: `Priority` để trống = dùng default `50`. `Form Type = <none>` = task không có form Camunda — đúng với project này vì UI duyệt đơn tự viết bằng React. `Output mapping (2)` = `managerApproved` + `managerComment`, tức **chỉ 2 biến này** được đẩy lên process scope khi complete.

**Properties:**

### assignmentDefinition — Ai làm task này

| Property | Kiểu | Tác dụng |
|---|---|---|
| `assignee` | String / FEEL | Gán trực tiếp 1 người. Tasklist tự claim cho người này |
| `candidateUsers` | List / FEEL | Danh sách user được phép claim |
| `candidateGroups` | List / FEEL | Nhóm được phép claim |

**Lưu ý**: giá trị phải **case-sensitive khớp chính xác** với user ID trong identity provider.

```xml
<zeebe:assignmentDefinition
    assignee="=managerId"
    candidateGroups="managers,directors"
    candidateUsers="user1,user2" />
```

Dùng FEEL để chọn người động:
```xml
<zeebe:assignmentDefinition
    assignee="= if totalDays > 5 then directorId else managerId"
    candidateGroups="= departmentGroups" />
```

### taskSchedule — Deadline

| Property | Kiểu | Tác dụng |
|---|---|---|
| `dueDate` | ISO 8601 / FEEL | Hạn hoàn thành task |
| `followUpDate` | ISO 8601 / FEEL | Ngày nên bắt đầu làm (nhắc nhở sớm hơn dueDate) |

```xml
<zeebe:taskSchedule
    dueDate="= now() + duration(&quot;P3D&quot;)"
    followUpDate="= now() + duration(&quot;P1D&quot;)" />
```

Định dạng ISO 8601 phải có timezone:
- `2026-08-20T12:00:00Z` (UTC)
- `2026-08-20T14:00:00+07:00` (UTC+7)
- `2026-08-20T14:00:00+07:00[Asia/Ho_Chi_Minh]`

### priorityDefinition — Độ ưu tiên

| Property | Kiểu | Tác dụng |
|---|---|---|
| `priority` | Integer 0-100 (default 50) | Sắp xếp task. Số cao = quan trọng hơn |

```xml
<zeebe:priorityDefinition priority="= if urgent then 90 else 50" />
```

### formDefinition — Form nhập liệu

| Property | Kiểu | Tác dụng |
|---|---|---|
| `formId` | String | ID của Camunda Form (deploy cùng BPMN) |
| `bindingType` | `latest`/`deployment`/`versionTag` | Version nào của form được dùng |
| `versionTag` | String | Tag version (khi bindingType=versionTag) |
| `externalReference` | String | Trỏ form/app ngoài (custom UI) |

| bindingType | Ý nghĩa |
|---|---|
| `latest` (default) | Version mới nhất tại thời điểm task activate |
| `deployment` | Version deploy cùng lúc với process version đang chạy |
| `versionTag` | Version có tag chỉ định |

```xml
<!-- Camunda Form, version mới nhất -->
<zeebe:formDefinition formId="leave-review-form" />

<!-- Cố định version theo lúc deploy -->
<zeebe:formDefinition formId="leave-review-form" bindingType="deployment" />

<!-- Custom UI (như project này dùng React) -->
<zeebe:formDefinition externalReference="custom-leave-review" />
```

Embedded form — **chỉ dùng được với job worker user task**, JSON form nhúng thẳng vào BPMN:
```xml
<bpmn:process id="leaveProcess" isExecutable="true">
  <bpmn:extensionElements>
    <zeebe:userTaskForm id="form_review">{ "components": [ ... ] }</zeebe:userTaskForm>
  </bpmn:extensionElements>
  <bpmn:userTask id="Task_Review">
    <bpmn:extensionElements>
      <!-- KHÔNG có <zeebe:userTask/> → job worker mode -->
      <zeebe:formDefinition formKey="camunda-forms:bpmn:form_review" />
    </bpmn:extensionElements>
  </bpmn:userTask>
</bpmn:process>
```

### taskHeaders — Metadata tĩnh (nhóm "Headers")

| Property | Kiểu | Tác dụng |
|---|---|---|
| `header.key` | String | Tên tham số |
| `header.value` | String tĩnh | Giá trị. **Không đánh giá FEEL** — luôn là literal |

Với **Camunda user task**, headers là metadata lưu cùng task trong Zeebe, dùng làm tham số cấu hình cho ứng dụng tasklist (đọc qua API). Với **job worker user task**, headers vào `job.getCustomHeaders()`.

```xml
<bpmn:userTask id="Task_ManagerReview" name="Trưởng phòng">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:taskHeaders>
      <zeebe:header key="screen" value="manager-review" />
      <zeebe:header key="allowReject" value="true" />
      <zeebe:header key="slaHours" value="48" />
    </zeebe:taskHeaders>
  </bpmn:extensionElements>
</bpmn:userTask>
```

UI đọc header để render đúng màn hình, không cần hard-code theo `elementId`:
```typescript
// task lấy từ Tasklist API
const screen = task.customHeaders?.screen;          // "manager-review"
const allowReject = task.customHeaders?.allowReject === 'true';
```

### taskListeners — Hook vào lifecycle (nhóm "Task listeners")

Chi tiết ở [§29 Task Listeners](#29-task-listeners). Tóm tắt: `eventType` = `assigning` / `assignment_updated` / `updating` / `completing` / `canceling`, mỗi listener là 1 job type riêng.

### executionListeners — Hook trước/sau element (nhóm "Execution listeners")

Chi tiết ở [§28 Execution Listeners](#28-execution-listeners). `eventType` chỉ có `start` / `end`.

**Khác biệt cần nhớ:**

| | Execution Listener | Task Listener |
|---|---|---|
| Áp dụng cho | Mọi element | Chỉ User Task |
| Event | `start`, `end` | `assigning`, `completing`, `updating`, `canceling`… |
| Chạy khi | Element activate / complete | Trạng thái task người dùng đổi |
| Từ version | 8.6 | 8.7 |

### properties — Extension properties (nhóm "Extension properties")

Chi tiết ở [§32 Extension Properties](#32-extension-properties). **Engine không đọc** — chỉ dành cho element template / tooling.

### Example data (nhóm "Example data")

Chi tiết ở [§33 Example Data](#33-example-data). **Không ảnh hưởng runtime** — chỉ giúp Modeler gợi ý biến trong editor FEEL và prefill khi dùng Play.

**Ví dụ đầy đủ (project):**
```xml
<bpmn:userTask id="Task_ManagerReview" name="Trưởng phòng">
  <bpmn:extensionElements>
    <zeebe:userTask />   <!-- native mode, bắt buộc -->

    <zeebe:assignmentDefinition candidateGroups="managers" />

    <zeebe:taskSchedule dueDate="= now() + duration(&quot;P2D&quot;)" />

    <zeebe:priorityDefinition priority="= if totalDays > 5 then 80 else 50" />

    <!-- output: chỉ nhận 2 biến này khi complete, biến khác bị bỏ -->
    <zeebe:ioMapping>
      <zeebe:output source="=managerApproved" target="managerApproved" />
      <zeebe:output source="=managerComment" target="managerComment" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:userTask>
```

**Complete từ code:**
```java
zeebeClient.newUserTaskCompleteCommand(userTaskKey)
    .variables(Map.of("managerApproved", true, "managerComment", "Đồng ý"))
    .send().join();
```

---

## 3. Receive Task

**Tác dụng**: Chờ nhận message. Giống Intermediate Message Catch Event nhưng **có thể attach boundary event**.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `messageRef` | ✅ | Trỏ tới `<bpmn:message>` định nghĩa |

```xml
<bpmn:message id="Msg_PaymentReceived" name="payment-received">
  <bpmn:extensionElements>
    <zeebe:subscription correlationKey="=orderId" />
  </bpmn:extensionElements>
</bpmn:message>

<bpmn:receiveTask id="Task_WaitPayment" name="Chờ thanh toán"
                  messageRef="Msg_PaymentReceived">
  <bpmn:incoming>Flow_1</bpmn:incoming>
  <bpmn:outgoing>Flow_2</bpmn:outgoing>
</bpmn:receiveTask>

<!-- Có thể attach timer boundary → timeout nếu không nhận được -->
<bpmn:boundaryEvent id="BE_Timeout" attachedToRef="Task_WaitPayment">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT30M</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>
```

**Khi nào dùng Receive Task vs Message Catch Event:**
| | Receive Task | Message Catch Event |
|---|---|---|
| Attach boundary event | ✅ Được | ❌ Không |
| Visual | Hình chữ nhật | Hình tròn |
| Ngữ nghĩa | "Task chờ" | "Điểm chờ" |

---

## 4. Send Task

**Tác dụng**: Gửi message ra ngoài. **Hoạt động y hệt Service Task** (tạo job cho worker), chỉ khác ký hiệu và ngữ nghĩa.

**Properties**: Giống Service Task hoàn toàn (`taskDefinition`, `taskHeaders`, `ioMapping`).

```xml
<bpmn:sendTask id="Task_NotifyPartner" name="Gửi thông báo đối tác">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="partner:notify" retries="3" />
    <zeebe:taskHeaders>
      <zeebe:header key="channel" value="kafka" />
    </zeebe:taskHeaders>
  </bpmn:extensionElements>
</bpmn:sendTask>
```

Dùng Send Task khi muốn **thể hiện rõ ý nghĩa "gửi đi"** trên diagram cho business đọc.

---

## 5. Business Rule Task

**Tác dụng**: Chạy **DMN Decision Table** — tách business rules ra khỏi code.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `calledDecision.decisionId` | ✅ | ID của DMN decision |
| `calledDecision.resultVariable` | Không | Tên biến lưu kết quả |
| `calledDecision.bindingType` | Không | `latest`/`deployment`/`versionTag` |

```xml
<bpmn:businessRuleTask id="Task_DecideApproval" name="Xác định cấp duyệt">
  <bpmn:extensionElements>
    <zeebe:calledDecision decisionId="approval-level-decision"
                          resultVariable="approvalLevel" />
    <zeebe:ioMapping>
      <zeebe:input source="=totalDays" target="days" />
      <zeebe:input source="=leaveType" target="type" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:businessRuleTask>
```

**Hoặc dùng như Service Task** (nếu muốn tự xử lý rule bằng code):
```xml
<bpmn:businessRuleTask id="Task_Rule">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="rules:evaluate" />
  </bpmn:extensionElements>
</bpmn:businessRuleTask>
```

**DMN Decision Table ví dụ:**
| totalDays (input) | leaveType (input) | approvalLevel (output) |
|---|---|---|
| < 3 | "ANNUAL" | "MANAGER" |
| >= 3 | "ANNUAL" | "DIRECTOR" |
| - | "UNPAID" | "HR_DIRECTOR" |

**Hit Policy** (quy tắc khi nhiều rule khớp):
| Policy | Ký hiệu | Ý nghĩa |
|---|---|---|
| Unique | U | Chỉ 1 rule được khớp, nhiều hơn → lỗi |
| First | F | Lấy rule đầu tiên khớp |
| Priority | P | Theo priority của output value |
| Any | A | Nhiều rule khớp nhưng phải cùng kết quả |
| Collect | C | Gom tất cả thành list |
| Collect Sum | C+ | Tổng các kết quả |
| Collect Min/Max | C</C> | Min/Max |
| Collect Count | C# | Đếm số rule khớp |

---

## 6. Script Task

**Tác dụng**: Chạy expression FEEL trực tiếp trong BPMN — không cần worker.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `script.expression` | ✅ | FEEL expression để chạy |
| `script.resultVariable` | ✅ | Tên biến lưu kết quả |

```xml
<bpmn:scriptTask id="Task_Calculate" name="Tính tổng tiền">
  <bpmn:extensionElements>
    <zeebe:script expression="= totalDays * dailyRate * (1 + taxRate)"
                  resultVariable="totalAmount" />
  </bpmn:extensionElements>
</bpmn:scriptTask>
```

**Hoặc dùng như Service Task** (chạy script bằng worker — vd Groovy, JS):
```xml
<bpmn:scriptTask id="Task_Script">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="script:groovy" />
    <zeebe:taskHeaders>
      <zeebe:header key="script" value="return a + b" />
    </zeebe:taskHeaders>
  </bpmn:extensionElements>
</bpmn:scriptTask>
```

**Khi nào dùng Script Task**: tính toán đơn giản (cộng trừ, format, filter list). Logic phức tạp → dùng Service Task + worker.

---

## 7. Manual Task & Undefined Task

**Tác dụng**: Chỉ để **documentation**. Không có properties executable. Token đi qua ngay không dừng.

```xml
<!-- Manual Task: việc làm thủ công ngoài hệ thống -->
<bpmn:manualTask id="Task_Print" name="In hồ sơ và ký tay" />

<!-- Undefined Task: chưa quyết định loại -->
<bpmn:task id="Task_TBD" name="Chưa xác định" />
```

Dùng khi vẽ business process cho stakeholder xem, chưa cần implement.

---

# SUBPROCESS

## 8. Embedded Subprocess

**Tác dụng**: Gom nhóm node vào 1 khối trong **cùng file BPMN**. Tạo **scope riêng** cho variables và boundary events.

**Properties:**

| Property | Tác dụng |
|---|---|
| `ioMapping` | Biến local cho subprocess scope |
| Boundary events | Attach được (timer, error, message...) |

```xml
<bpmn:subProcess id="SubProcess_Payment" name="Xử lý thanh toán">
  <!-- Biến local cho scope này -->
  <bpmn:extensionElements>
    <zeebe:ioMapping>
      <zeebe:input source="=orderId" target="localOrderId" />
      <zeebe:output source="=paymentResult" target="finalPaymentStatus" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>

  <!-- Nội dung bên trong -->
  <bpmn:startEvent id="Sub_Start" />
  <bpmn:serviceTask id="Sub_Charge" name="Trừ tiền" />
  <bpmn:endEvent id="Sub_End" />
  <bpmn:sequenceFlow sourceRef="Sub_Start" targetRef="Sub_Charge" />
  <bpmn:sequenceFlow sourceRef="Sub_Charge" targetRef="Sub_End" />
</bpmn:subProcess>

<!-- Timeout cho toàn bộ subprocess -->
<bpmn:boundaryEvent id="BE_SubTimeout" attachedToRef="SubProcess_Payment">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT10M</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>
```

**Ưu điểm**: 1 boundary event bao được nhiều task.

---

## 9. Call Activity

**Tác dụng**: Gọi **1 process BPMN khác** (file riêng). Process con là instance độc lập. Reusable cho nhiều process cha.

**Properties:**

| Property | Bắt buộc | Default | Tác dụng |
|---|---|---|---|
| `calledElement.processId` | ✅* | — | BPMN process ID của process con (giá trị tĩnh) |
| `calledElement.processIdExpression` | ✅* | — | FEEL expression trả về process ID — chọn process con **động** theo runtime |
| `calledElement.bindingType` | Không | `latest` | Version nào của process con được gọi |
| `calledElement.versionTag` | Không | — | Tag version (khi bindingType=versionTag) |
| `calledElement.propagateAllParentVariables` | Không | `true` | Truyền TẤT CẢ biến từ cha → con |
| `calledElement.propagateAllChildVariables` | Không | `true` | Truyền TẤT CẢ biến từ con → cha khi xong |
| `calledElement.businessId` | Không | — | Business key / ID nghiệp vụ gắn cho instance con, dùng để tra cứu |

*Phải có **một trong hai**: `processId` (tĩnh) hoặc `processIdExpression` (động). Trong Modeler đây là ô "Process ID" với toggle `fx`.

```xml
<!-- Chọn process con động: mỗi loại đơn 1 quy trình validate riêng -->
<zeebe:calledElement processIdExpression='= "validate-" + leaveType + "-process"'
                     businessId="=requestCode"
                     propagateAllChildVariables="true" />
```

**Cơ chế truyền biến:**

```
propagateAllParentVariables = true   → con nhận hết biến của cha
propagateAllParentVariables = false  → con chỉ nhận biến từ ioMapping input

propagateAllChildVariables = true    → cha nhận hết biến của con
propagateAllChildVariables = false + không có output mapping → biến con BỊ HỦY
propagateAllChildVariables = true + có output mapping → chỉ nhận biến trong mapping
```

**Ví dụ (project):**
```xml
<bpmn:callActivity id="CallActivity_Validate" name="Kiểm tra đơn">
  <bpmn:extensionElements>
    <zeebe:calledElement processId="validate-leave-process"
                         propagateAllChildVariables="true"
                         propagateAllParentVariables="true" />
  </bpmn:extensionElements>
</bpmn:callActivity>
```

**Ví dụ kiểm soát chặt biến:**
```xml
<bpmn:callActivity id="Call_Payment" name="Thanh toán">
  <bpmn:extensionElements>
    <zeebe:calledElement processId="payment-process"
                         propagateAllParentVariables="false"
                         propagateAllChildVariables="false" />
    <zeebe:ioMapping>
      <!-- Chỉ truyền 2 biến này vào con -->
      <zeebe:input source="=orderId" target="orderId" />
      <zeebe:input source="=amount" target="amount" />
      <!-- Chỉ nhận 1 biến này ra -->
      <zeebe:output source="=transactionId" target="paymentTxId" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:callActivity>
```

**Lưu ý quan trọng**:
- Process con **phải có None Start Event** (start event khác bị ignore)
- Interrupting boundary event trigger → **hủy cả process con**, biến con không được propagate
- Nếu Call Activity ở nhánh song song → **nên dùng output mapping** để tránh race condition ghi đè biến

---

## 10. Event Subprocess

**Tác dụng**: Subprocess được trigger bởi **event**, nằm **trong** scope (khác boundary event nằm ngoài).

**Điểm khác biệt với Boundary Event:**

| | Event Subprocess | Boundary Event |
|---|---|---|
| Vị trí | Trong scope | Attach ngoài scope |
| Truy cập local variables | ✅ Được | ❌ Không |
| Interrupting | Solid border start event | Solid border |
| Non-interrupting | Dashed border start event | Dashed border |

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `triggeredByEvent="true"` | ✅ | Khai báo đây là event subprocess |
| Start event bên trong | ✅ | Loại event trigger (message/timer/error/signal/escalation) |

```xml
<bpmn:subProcess id="EventSub_Cancel" triggeredByEvent="true">
  <!-- Start event quyết định trigger nào -->
  <bpmn:startEvent id="Start_CancelSignal">
    <bpmn:messageEventDefinition messageRef="Msg_Cancel" />
  </bpmn:startEvent>

  <bpmn:serviceTask id="Task_Rollback" name="Hoàn tác">
    <bpmn:extensionElements>
      <zeebe:taskDefinition type="order:rollback" />
    </bpmn:extensionElements>
  </bpmn:serviceTask>

  <bpmn:endEvent id="End_Cancelled" />
  <bpmn:sequenceFlow sourceRef="Start_CancelSignal" targetRef="Task_Rollback" />
  <bpmn:sequenceFlow sourceRef="Task_Rollback" targetRef="End_Cancelled" />
</bpmn:subProcess>
```

**Non-interrupting** (trigger nhiều lần, scope vẫn chạy):
```xml
<bpmn:startEvent id="Start_Reminder" isInterrupting="false">
  <bpmn:timerEventDefinition>
    <bpmn:timeCycle>R/PT1H</bpmn:timeCycle>
  </bpmn:timerEventDefinition>
</bpmn:startEvent>
```

**Khi nào dùng Event Subprocess**: cần truy cập biến local của scope (vd biến do input mapping tạo ra) — boundary event không làm được.

---

## 10.1 Ad-Hoc Sub-Process (8.7+)

**Tác dụng**: Subprocess chứa các activity **không nối sequence flow**. Element nào được chạy do **runtime quyết định** (một FEEL expression hoặc AI agent chọn), không do luồng vẽ sẵn. Đây là nền tảng cho agentic orchestration trong Camunda 8.7.

Khác biệt với Embedded Subprocess:

| | Embedded Subprocess | Ad-Hoc Sub-Process |
|---|---|---|
| Thứ tự chạy | Cố định theo sequence flow | Do biến runtime chọn |
| Cần start event | Không (implicit) | Không có start event |
| Activity bên trong | Nối với nhau | Rời rạc, độc lập |
| Use case | Gom nhóm logic | AI agent tự chọn tool/hành động |

**Properties (`zeebe:adHoc`):**

| Property | Kiểu | Tác dụng |
|---|---|---|
| `activeElementsCollection` | FEEL → list of string | Danh sách **ID element** cần kích hoạt. Engine chạy đúng các element có ID trong list |
| `outputCollection` | String | Tên biến (list) gom kết quả của các element đã chạy |
| `outputElement` | FEEL | Expression tính giá trị đóng góp vào `outputCollection` từ mỗi element |

```xml
<bpmn:adHocSubProcess id="AdHoc_Actions" name="Hành động cần làm">
  <bpmn:extensionElements>
    <zeebe:adHoc activeElementsCollection="=selectedActions"
                 outputCollection="actionResults"
                 outputElement="=actionResult" />
  </bpmn:extensionElements>

  <!-- Các task rời rạc, KHÔNG có sequenceFlow nối nhau -->
  <bpmn:serviceTask id="Act_NotifyHR" name="Thông báo HR">
    <bpmn:extensionElements>
      <zeebe:taskDefinition type="leave:notifyHR" />
    </bpmn:extensionElements>
  </bpmn:serviceTask>

  <bpmn:serviceTask id="Act_UpdateQuota" name="Trừ phép">
    <bpmn:extensionElements>
      <zeebe:taskDefinition type="leave:updateQuota" />
    </bpmn:extensionElements>
  </bpmn:serviceTask>

  <bpmn:serviceTask id="Act_SyncCalendar" name="Đồng bộ lịch">
    <bpmn:extensionElements>
      <zeebe:taskDefinition type="leave:syncCalendar" />
    </bpmn:extensionElements>
  </bpmn:serviceTask>
</bpmn:adHocSubProcess>
```

Runtime truyền biến để chọn nhánh nào chạy:
```java
// Chỉ chạy 2 trong 3 activity
zeebeClient.newCreateInstanceCommand()
    .bpmnProcessId("demo-leave-request-process-thanhbc").latestVersion()
    .variables(Map.of("selectedActions", List.of("Act_NotifyHR", "Act_UpdateQuota")))
    .send().join();
```

**Lưu ý**: element không có trong `activeElementsCollection` sẽ không chạy. Nếu list rỗng → subprocess hoàn thành ngay.

---

# GATEWAYS

## 11. Exclusive Gateway (XOR)

**Tác dụng**: Rẽ nhánh — **chỉ 1 nhánh** được chọn (nhánh đầu tiên có condition = true).

**Properties:**

| Property | Ở đâu | Tác dụng |
|---|---|---|
| `conditionExpression` | Trên sequence flow | Điều kiện chọn nhánh (FEEL, phải trả boolean) |
| `default` | Trên gateway | Nhánh mặc định khi không condition nào khớp |

```xml
<bpmn:exclusiveGateway id="Gw_Decision" name="Duyệt?" default="Flow_default" />

<bpmn:sequenceFlow id="Flow_approve" name="Đồng ý"
                   sourceRef="Gw_Decision" targetRef="Task_Next">
  <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">
    = approved = true
  </bpmn:conditionExpression>
</bpmn:sequenceFlow>

<bpmn:sequenceFlow id="Flow_reject" name="Từ chối"
                   sourceRef="Gw_Decision" targetRef="Task_Reject">
  <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">
    = approved = false
  </bpmn:conditionExpression>
</bpmn:sequenceFlow>

<!-- Nhánh default: không cần condition -->
<bpmn:sequenceFlow id="Flow_default" sourceRef="Gw_Decision" targetRef="Task_Unknown" />
```

**Quan trọng**: Nếu không có nhánh nào khớp và **không có default** → **incident**. Luôn nên có default hoặc cover đủ điều kiện.

**Condition phức tạp:**
```
= totalDays > 5 and leaveType = "ANNUAL"
= amount >= 1000000 or isVip = true
= not(isBlacklisted)
= status in ("PENDING", "REVIEWING")
= count(approvers) >= 2
```

---

## 12. Parallel Gateway (AND)

**Tác dụng**:
- **Fork**: chia token thành N nhánh chạy **đồng thời**
- **Join**: chờ **TẤT CẢ** nhánh đến rồi mới tiếp tục

**Properties**: Không có gì đặc biệt. Condition trên sequence flow **bị bỏ qua**.

```xml
<!-- Fork: 1 vào, nhiều ra -->
<bpmn:parallelGateway id="Gw_Fork" name="Chia song song">
  <bpmn:incoming>Flow_in</bpmn:incoming>
  <bpmn:outgoing>Flow_branch1</bpmn:outgoing>
  <bpmn:outgoing>Flow_branch2</bpmn:outgoing>
</bpmn:parallelGateway>

<!-- Join: nhiều vào, 1 ra — CHỜ CẢ 2 -->
<bpmn:parallelGateway id="Gw_Join" name="Gộp">
  <bpmn:incoming>Flow_branch1_done</bpmn:incoming>
  <bpmn:incoming>Flow_branch2_done</bpmn:incoming>
  <bpmn:outgoing>Flow_out</bpmn:outgoing>
</bpmn:parallelGateway>
```

**Cảnh báo race condition**: 2 nhánh song song ghi cùng 1 biến → giá trị không xác định. Dùng ioMapping output để tách biến:
```xml
<!-- Nhánh 1 -->
<zeebe:output source="=result" target="branch1Result" />
<!-- Nhánh 2 -->
<zeebe:output source="=result" target="branch2Result" />
```

---

## 13. Inclusive Gateway (OR)

**Tác dụng**: Chia **nhiều nhánh cùng lúc** theo điều kiện (khác XOR chỉ 1 nhánh, khác AND chạy hết).

**Properties:**

| Property | Tác dụng |
|---|---|
| `conditionExpression` | Trên mỗi flow. Tất cả flow có condition=true đều được chọn |
| `default` | Nhánh mặc định khi không có condition nào khớp |

```xml
<bpmn:inclusiveGateway id="Gw_Notify" name="Thông báo ai?" default="Flow_default" />

<!-- Có thể cả 2 nhánh cùng chạy -->
<bpmn:sequenceFlow id="Flow_email" sourceRef="Gw_Notify" targetRef="Task_Email">
  <bpmn:conditionExpression>= notifyByEmail = true</bpmn:conditionExpression>
</bpmn:sequenceFlow>
<bpmn:sequenceFlow id="Flow_sms" sourceRef="Gw_Notify" targetRef="Task_SMS">
  <bpmn:conditionExpression>= notifyBySms = true</bpmn:conditionExpression>
</bpmn:sequenceFlow>
```

**Join**: Inclusive Gateway join chờ **đúng số nhánh đã được kích hoạt** (thông minh hơn AND).

---

## 14. Event-based Gateway

**Tác dụng**: Chờ **nhiều event cùng lúc**, event nào đến **trước** thì đi nhánh đó, các nhánh khác bị hủy.

**Properties:**

| Yêu cầu | Chi tiết |
|---|---|
| Outgoing flows | Phải trỏ tới **Intermediate Catch Event** hoặc **Receive Task** |
| Loại event cho phép | Message, Timer, Signal, Conditional |
| Số nhánh | Tối thiểu 2 |

```xml
<bpmn:eventBasedGateway id="Gw_Wait" name="Chờ phản hồi">
  <bpmn:incoming>Flow_in</bpmn:incoming>
  <bpmn:outgoing>Flow_to_approve</bpmn:outgoing>
  <bpmn:outgoing>Flow_to_timeout</bpmn:outgoing>
</bpmn:eventBasedGateway>

<!-- Nhánh 1: chờ message -->
<bpmn:intermediateCatchEvent id="Catch_Approved">
  <bpmn:messageEventDefinition messageRef="Msg_Approved" />
</bpmn:intermediateCatchEvent>

<!-- Nhánh 2: timeout 24h -->
<bpmn:intermediateCatchEvent id="Catch_Timeout">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT24H</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:intermediateCatchEvent>
```

**Use case điển hình**: chờ khách hàng xác nhận, nếu 24h không phản hồi thì tự hủy đơn.

---

# EVENTS

## 15. None Event

**Tác dụng**: Không có trigger cụ thể — chỉ đánh dấu điểm bắt đầu/kết thúc/trung gian.

**Properties**: Không có (trừ ioMapping cho Start Event).

```xml
<!-- Start: điểm bắt đầu, không cần trigger -->
<bpmn:startEvent id="StartEvent_1" name="Bắt đầu">
  <bpmn:outgoing>Flow_1</bpmn:outgoing>
</bpmn:startEvent>

<!-- Intermediate throw: pass-through, thường dùng làm mốc -->
<bpmn:intermediateThrowEvent id="Milestone_1" name="Đã duyệt cấp 1" />

<!-- End: kết thúc nhánh này (nhánh khác vẫn chạy nếu có) -->
<bpmn:endEvent id="EndEvent_1" name="Kết thúc" />
```

---

## 16. Message Event

**Tác dụng**: Giao tiếp **1:1** (1 sender → 1 recipient) giữa process và bên ngoài, hoặc giữa 2 process.

**Định nghĩa Message (dùng chung):**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `name` | ✅ | Tên message. Code publish phải khớp tên này |
| `subscription.correlationKey` | ✅ (trừ Start Event) | FEEL expression xác định instance nào nhận message |

```xml
<bpmn:message id="Msg_Cancel" name="cancel-leave-request">
  <bpmn:extensionElements>
    <zeebe:subscription correlationKey="=leaveDbId" />
  </bpmn:extensionElements>
</bpmn:message>
```

**correlationKey giải thích**: Nếu process có biến `leaveDbId = 123`, message phải publish với `correlationKey = "123"` mới đến đúng instance đó.

### Message Start Event
Start process khi nhận message. **Không cần correlationKey** trong BPMN.

```xml
<bpmn:startEvent id="Start_OrderPlaced">
  <bpmn:messageEventDefinition messageRef="Msg_OrderPlaced" />
</bpmn:startEvent>
```

**Hành vi đặc biệt**: nếu publish message với `correlationKey` mà đã có instance active cùng key → **không tạo instance mới**, message được buffer (nếu TTL > 0).

### Message Intermediate Catch Event
Dừng chờ message giữa process.

```xml
<bpmn:intermediateCatchEvent id="Catch_Payment" name="Chờ thanh toán">
  <bpmn:messageEventDefinition messageRef="Msg_PaymentReceived" />
</bpmn:intermediateCatchEvent>
```

### Message Boundary Event
Attach vào task — nhận message trong khi task đang chạy.

| Property | Tác dụng |
|---|---|
| `attachedToRef` | Task nào được attach |
| `cancelActivity` | `true` (default) = interrupting; `false` = non-interrupting |

```xml
<!-- Interrupting: nhận message → hủy task, đi nhánh mới -->
<bpmn:boundaryEvent id="BE_Cancel" attachedToRef="Task_ManagerReview">
  <bpmn:messageEventDefinition messageRef="Msg_Cancel" />
</bpmn:boundaryEvent>

<!-- Non-interrupting: nhận message → task vẫn chạy, tạo token mới -->
<bpmn:boundaryEvent id="BE_Note" cancelActivity="false" attachedToRef="Task_Review">
  <bpmn:messageEventDefinition messageRef="Msg_AddNote" />
</bpmn:boundaryEvent>
```

### Message Throw Event / Message End Event
**Lưu ý**: Zeebe **không tự gửi message** — nó tạo **job** như Service Task. Bạn phải viết worker để publish thật.

```xml
<bpmn:intermediateThrowEvent id="Throw_Notify">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="kafka:publish" />
    <zeebe:taskHeaders>
      <zeebe:header key="topic" value="order-events" />
    </zeebe:taskHeaders>
  </bpmn:extensionElements>
  <bpmn:messageEventDefinition />
</bpmn:intermediateThrowEvent>
```

**Publish message từ code:**
```java
zeebeClient.newPublishMessageCommand()
    .messageName("cancel-leave-request")      // khớp name trong BPMN
    .correlationKey("123")                     // khớp giá trị correlationKey
    .variables(Map.of("cancelReason", "Đổi kế hoạch"))
    .timeToLive(Duration.ofHours(1))           // buffer 1h nếu chưa có instance chờ
    .messageId("unique-id-123")                // chống duplicate
    .send().join();
```

| Command property | Tác dụng |
|---|---|
| `messageName` | Khớp `name` của `<bpmn:message>` |
| `correlationKey` | Xác định instance nhận (khớp giá trị `correlationKey` expression) |
| `variables` | Biến đính kèm, merge vào process |
| `timeToLive` | Buffer bao lâu nếu chưa có instance chờ (default 0 = không buffer) |
| `messageId` | Chống publish trùng (idempotency) |

---

## 17. Timer Event

**Tác dụng**: Trigger theo thời gian.

**3 loại định nghĩa:**

| Định nghĩa | Cú pháp | Dùng cho |
|---|---|---|
| `timeDate` | ISO 8601 datetime | Thời điểm cụ thể |
| `timeDuration` | ISO 8601 duration | Sau khoảng thời gian |
| `timeCycle` | ISO 8601 repeating / cron | Lặp lại |

### timeDate
```xml
<bpmn:timerEventDefinition>
  <bpmn:timeDate>2026-12-31T23:59:59Z</bpmn:timeDate>
</bpmn:timerEventDefinition>
```
Bắt buộc có timezone: `Z` (UTC) hoặc offset `+07:00`.

### timeDuration
```xml
<bpmn:timerEventDefinition>
  <bpmn:timeDuration>PT24H</bpmn:timeDuration>
</bpmn:timerEventDefinition>
```

**Bảng cú pháp duration:**
| Cú pháp | Ý nghĩa |
|---|---|
| `PT15S` | 15 giây |
| `PT10M` | 10 phút |
| `PT1H30M` | 1 giờ 30 phút |
| `P3D` | 3 ngày |
| `P2W` | 2 tuần |
| `P1M` | 1 tháng |
| `P1Y` | 1 năm |
| `P14DT1H30M` | 14 ngày 1 giờ 30 phút |
| `P3Y6M4DT12H30M5S` | 3 năm 6 tháng 4 ngày 12h 30m 5s |

Ký hiệu: `P`=period, `Y`=year, `M`=month, `W`=week, `D`=day, `T`=time separator, `H`=hour, `M`=minute, `S`=second.

### timeCycle
```xml
<bpmn:timerEventDefinition>
  <bpmn:timeCycle>R3/PT1H</bpmn:timeCycle>
</bpmn:timerEventDefinition>
```

**Bảng cú pháp cycle:**
| Cú pháp | Ý nghĩa |
|---|---|
| `R5/PT10S` | Mỗi 10 giây, 5 lần |
| `R/P1D` | Mỗi ngày, vô hạn |
| `R3/2026-04-27T17:20:00Z/P1D` | Mỗi ngày, 3 lần, bắt đầu từ thời điểm chỉ định |
| `0 0 9-17 * * MON-FRI` | Cron: mỗi giờ từ 9h-17h, T2-T6 |

### Timer theo vị trí

| Vị trí | timeDate | timeDuration | timeCycle |
|---|---|---|---|
| **Start Event** | ✅ | ❌ | ✅ |
| **Intermediate Catch** | ✅ | ✅ | ❌ |
| **Boundary Interrupting** | ✅ | ✅ | ❌ |
| **Boundary Non-interrupting** | ✅ | ✅ | ✅ |

**Ví dụ thực tế:**
```xml
<!-- Timer Start: chạy batch mỗi ngày 9h sáng -->
<bpmn:startEvent id="Start_DailyBatch">
  <bpmn:timerEventDefinition>
    <bpmn:timeCycle>0 0 9 * * *</bpmn:timeCycle>
  </bpmn:timerEventDefinition>
</bpmn:startEvent>

<!-- Boundary non-interrupting: nhắc nhở mỗi giờ, tối đa 3 lần -->
<bpmn:boundaryEvent id="BE_Reminder" cancelActivity="false" attachedToRef="Task_Review">
  <bpmn:timerEventDefinition>
    <bpmn:timeCycle>R3/PT1H</bpmn:timeCycle>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>

<!-- Boundary interrupting: timeout 48h → escalate -->
<bpmn:boundaryEvent id="BE_Escalate" attachedToRef="Task_Review">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>PT48H</bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>

<!-- Timer động bằng FEEL -->
<bpmn:boundaryEvent id="BE_Dynamic" attachedToRef="Task_Review">
  <bpmn:timerEventDefinition>
    <bpmn:timeDuration>
      = if priority = "HIGH" then duration("PT2H") else duration("PT24H")
    </bpmn:timeDuration>
  </bpmn:timerEventDefinition>
</bpmn:boundaryEvent>
```

**Lưu ý**: Zeebe là hệ thống async — timer **không bao giờ trigger sớm hơn** hạn, nhưng có thể **trễ** khi tải cao.

---

## 18. Error Event

**Tác dụng**: Xử lý **lỗi nghiệp vụ** (business error) — cho process rẽ nhánh xử lý thay vì tạo incident.

**Định nghĩa Error:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `errorCode` | ✅ | Mã lỗi để match giữa throw và catch |
| `name` | Không | Tên mô tả (để đọc) |

```xml
<bpmn:error id="Err_InvalidCard" errorCode="INVALID_CREDIT_CARD" name="Thẻ không hợp lệ" />
```

**Quy tắc errorCode:**
- **Throw event**: có thể dùng FEEL expression (đánh giá lúc runtime)
- **Catch event**: phải là **static value**
- **Catch-all**: bỏ `errorRef` → bắt mọi lỗi

### Error End Event (throw)
```xml
<bpmn:endEvent id="End_Error">
  <bpmn:errorEventDefinition errorRef="Err_InvalidCard" />
</bpmn:endEvent>
```

### Error Boundary Event (catch)
```xml
<bpmn:boundaryEvent id="BE_InvalidCard" attachedToRef="Task_Payment">
  <bpmn:errorEventDefinition errorRef="Err_InvalidCard" />
</bpmn:boundaryEvent>

<!-- Catch-all: bắt mọi error -->
<bpmn:boundaryEvent id="BE_AnyError" attachedToRef="Task_Payment">
  <bpmn:errorEventDefinition id="catch-all" />
</bpmn:boundaryEvent>
```

**Error Boundary Event LUÔN interrupting** — không có non-interrupting.

### Error Event Subprocess (catch)
```xml
<bpmn:subProcess id="EventSub_Error" triggeredByEvent="true">
  <bpmn:startEvent id="Start_CatchError">
    <bpmn:errorEventDefinition errorRef="Err_InvalidCard" />
  </bpmn:startEvent>
  <!-- xử lý lỗi -->
</bpmn:subProcess>
```

**Throw error từ worker:**
```java
client.newThrowErrorCommand(job.getKey())
    .errorCode("INVALID_CREDIT_CARD")
    .errorMessage("Card expired on 2025-01-01")
    .variables(Map.of("failedCardLast4", "1234"))
    .send().join();
```

**Cơ chế propagate:**
```
Error throw tại scope A
    ↓ tìm error boundary/event-sub tại scope A có errorCode khớp
    ├─ Tìm thấy → catch, đi nhánh đó
    └─ Không thấy → propagate lên scope cha
                        ↓
                    ... tiếp tục lên
                        ↓
                Không ai catch → INCIDENT "Unhandled error event"
```

**Quy tắc trong 1 scope:**
- Không được có 2 error catch cùng `errorCode`
- Không được có 2 catch-all
- Được có 1 catch theo code + 1 catch-all → **catch theo code ưu tiên hơn**

**Business error vs Technical error:**
| | Business Error | Technical Error |
|---|---|---|
| Ví dụ | Thẻ hết hạn, số dư không đủ | Network timeout, NPE |
| Cách xử lý | `newThrowErrorCommand` → Error Boundary | `newFailCommand` retry → incident |
| Thể hiện trên diagram | ✅ Có (business đọc được) | ❌ Ẩn |

---

## 19. Signal Event

**Tác dụng**: Broadcast **1:N** — 1 signal đến **TẤT CẢ** instance đang chờ (khác Message 1:1).

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `name` | ✅ | Tên signal |
| — | — | **KHÔNG có correlationKey** (đó là điểm khác Message) |

```xml
<bpmn:signal id="Sig_Maintenance" name="system-maintenance" />

<!-- Signal Start Event: mỗi process có signal start sẽ tạo 1 instance -->
<bpmn:startEvent id="Start_Maintenance">
  <bpmn:signalEventDefinition signalRef="Sig_Maintenance" />
</bpmn:startEvent>

<!-- Signal Catch: mọi instance đang chờ đều nhận -->
<bpmn:intermediateCatchEvent id="Catch_Maintenance">
  <bpmn:signalEventDefinition signalRef="Sig_Maintenance" />
</bpmn:intermediateCatchEvent>

<!-- Signal Boundary -->
<bpmn:boundaryEvent id="BE_Maintenance" attachedToRef="Task_Process">
  <bpmn:signalEventDefinition signalRef="Sig_Maintenance" />
</bpmn:boundaryEvent>

<!-- Signal Throw: broadcast từ process -->
<bpmn:intermediateThrowEvent id="Throw_Signal">
  <bpmn:signalEventDefinition signalRef="Sig_Maintenance" />
</bpmn:intermediateThrowEvent>
```

**Broadcast từ code:**
```java
zeebeClient.newBroadcastSignalCommand()
    .signalName("system-maintenance")
    .variables(Map.of("reason", "Bảo trì DB", "estimatedMinutes", 30))
    .send().join();
```

**So sánh Message vs Signal:**

| | Message | Signal |
|---|---|---|
| Quan hệ | 1:1 | 1:N |
| correlationKey | ✅ Có (xác định instance) | ❌ Không |
| Buffer (TTL) | ✅ Có | ❌ Không |
| Dùng khi | Gửi cho 1 đơn hàng cụ thể | Thông báo toàn hệ thống |

---

## 20. Conditional Event

**Tác dụng**: Trigger khi **điều kiện biến** thỏa mãn. Zeebe tự đánh giá lại khi biến thay đổi.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `condition` | ✅ | FEEL expression trả boolean |

```xml
<!-- Boundary: khi số tiền vượt ngưỡng → cần duyệt thêm -->
<bpmn:boundaryEvent id="BE_HighAmount" attachedToRef="Task_Review">
  <bpmn:conditionalEventDefinition>
    <bpmn:condition xsi:type="bpmn:tFormalExpression">
      = amount > 1000000
    </bpmn:condition>
  </bpmn:conditionalEventDefinition>
</bpmn:boundaryEvent>

<!-- Intermediate catch: chờ đến khi điều kiện đúng -->
<bpmn:intermediateCatchEvent id="Catch_StockReady">
  <bpmn:conditionalEventDefinition>
    <bpmn:condition xsi:type="bpmn:tFormalExpression">
      = stockLevel >= requiredQuantity
    </bpmn:condition>
  </bpmn:conditionalEventDefinition>
</bpmn:intermediateCatchEvent>
```

**Lưu ý**: Condition được đánh giá lại mỗi khi variables trong scope thay đổi → cẩn thận performance nếu biến update thường xuyên.

### conditionalFilter — Giới hạn khi nào đánh giá lại

Để khỏi đánh giá condition mỗi lần bất kỳ biến nào đổi, dùng `zeebe:conditionalFilter` khoanh vùng lại:

| Property | Kiểu | Tác dụng |
|---|---|---|
| `variableNames` | Danh sách tên biến (cách nhau bằng `,`) | Chỉ đánh giá lại khi **những biến này** đổi |
| `variableEvents` | `create` / `update` (cách nhau bằng `,`) | Chỉ đánh giá khi biến được **tạo mới** hoặc **cập nhật** |

```xml
<bpmn:boundaryEvent id="BE_HighAmount" attachedToRef="Task_Review">
  <bpmn:extensionElements>
    <!-- chỉ re-evaluate khi amount hoặc currency đổi, và chỉ khi update -->
    <zeebe:conditionalFilter variableNames="amount,currency" variableEvents="update" />
  </bpmn:extensionElements>
  <bpmn:conditionalEventDefinition>
    <bpmn:condition xsi:type="bpmn:tFormalExpression">
      = amount &gt; 1000000
    </bpmn:condition>
  </bpmn:conditionalEventDefinition>
</bpmn:boundaryEvent>
```

Không khai báo filter → đánh giá lại với **mọi** thay đổi biến trong scope. Trên process nhiều biến, đây là chỗ dễ tạo tải vô ích.

---

## 21. Escalation Event

**Tác dụng**: Báo lên cấp trên — **không phải lỗi**, chỉ là "cần chú ý". Khác Error: escalation có thể non-interrupting.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `escalationCode` | ✅ | Mã escalation để match throw/catch |

```xml
<bpmn:escalation id="Esc_Overdue" escalationCode="ORDER_OVERDUE" name="Đơn quá hạn" />

<!-- Throw -->
<bpmn:intermediateThrowEvent id="Throw_Escalate">
  <bpmn:escalationEventDefinition escalationRef="Esc_Overdue" />
</bpmn:intermediateThrowEvent>

<!-- Catch non-interrupting: task vẫn chạy, đồng thời thông báo cấp trên -->
<bpmn:boundaryEvent id="BE_Escalation" cancelActivity="false" attachedToRef="SubProcess_Order">
  <bpmn:escalationEventDefinition escalationRef="Esc_Overdue" />
</bpmn:boundaryEvent>

<!-- Catch-all -->
<bpmn:boundaryEvent id="BE_AnyEscalation" attachedToRef="SubProcess_Order">
  <bpmn:escalationEventDefinition />
</bpmn:boundaryEvent>
```

**So sánh Error vs Escalation:**

| | Error | Escalation |
|---|---|---|
| Ngữ nghĩa | Lỗi, không thể tiếp tục | Cần chú ý, vẫn tiếp tục được |
| Interrupting | Bắt buộc | Tùy chọn |
| Từ worker | `newThrowErrorCommand` | Chỉ trong BPMN (throw event) |

---

## 22. Compensation Event

**Tác dụng**: **Undo/rollback** các bước đã làm — implement Saga pattern.

**3 thành phần:**

| Thành phần | Vai trò | Property |
|---|---|---|
| **Compensation Boundary Event** | Đánh dấu task này có thể compensate | `attachedToRef` |
| **Compensation Handler** | Task thực hiện undo | `isForCompensation="true"` |
| **Compensation Throw Event** | Trigger compensation | — |

```xml
<!-- 1. Task cần compensate -->
<bpmn:serviceTask id="Task_ReserveRoom" name="Đặt phòng">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="hotel:reserve" />
  </bpmn:extensionElements>
</bpmn:serviceTask>

<!-- 2. Compensation Boundary Event -->
<bpmn:boundaryEvent id="BE_CompRoom" attachedToRef="Task_ReserveRoom">
  <bpmn:compensateEventDefinition />
</bpmn:boundaryEvent>

<!-- 3. Compensation Handler -->
<bpmn:serviceTask id="Task_CancelRoom" name="Hủy phòng" isForCompensation="true">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="hotel:cancel" />
  </bpmn:extensionElements>
</bpmn:serviceTask>

<!-- 4. Liên kết boundary → handler -->
<bpmn:association associationDirection="One"
                  sourceRef="BE_CompRoom" targetRef="Task_CancelRoom" />

<!-- 5. Trigger compensation (khi có lỗi) -->
<bpmn:endEvent id="End_Compensate">
  <bpmn:compensateEventDefinition />
</bpmn:endEvent>
```

**Cơ chế**: Khi Compensation Throw trigger → Zeebe chạy **tất cả** compensation handler của các task **đã hoàn thành** trong scope, theo **thứ tự ngược** (LIFO).

```
Đã làm: [Đặt phòng] → [Đặt vé] → [Thanh toán] ✗ FAIL
Compensate:  [Hủy vé] → [Hủy phòng]      (ngược thứ tự)
```

**Với Multi-instance**: compensation handler chỉ chạy **1 lần** (không phải mỗi item). Muốn chạy mỗi item → mark handler là multi-instance luôn.

---

## 23. Terminate End Event

**Tác dụng**: **Hủy ngay toàn bộ scope** — kể cả các nhánh song song đang chạy. Khác None End Event chỉ kết thúc nhánh của nó.

**Properties**: Không có.

```xml
<bpmn:endEvent id="End_Terminate">
  <bpmn:terminateEventDefinition />
</bpmn:endEvent>
```

**So sánh:**
```
Parallel Gateway → [Nhánh A] → None End Event    (nhánh B vẫn chạy)
                 → [Nhánh B] → ...

Parallel Gateway → [Nhánh A] → Terminate End     (nhánh B BỊ HỦY NGAY)
                 → [Nhánh B] → ...
```

**Use case**: Phát hiện gian lận → hủy toàn bộ quy trình ngay, không chờ nhánh khác.

---

## 24. Link Event

**Tác dụng**: Nối 2 điểm trong **cùng scope** mà không cần vẽ đường dài — chỉ để diagram gọn.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `name` | ✅ | Tên link. Throw và Catch cùng name sẽ nối với nhau |

```xml
<!-- Throw: "nhảy đến" -->
<bpmn:intermediateThrowEvent id="Link_Throw">
  <bpmn:linkEventDefinition name="continueProcessing" />
</bpmn:intermediateThrowEvent>

<!-- Catch: "nhận từ" -->
<bpmn:intermediateCatchEvent id="Link_Catch">
  <bpmn:linkEventDefinition name="continueProcessing" />
</bpmn:intermediateCatchEvent>
```

**Quy tắc**: Trong 1 scope, 1 tên link chỉ có **1 catch** nhưng có thể có **nhiều throw**.

---

# MARKERS

## 25. Multi-Instance

**Tác dụng**: Chạy activity **nhiều lần** — mỗi lần cho 1 phần tử trong collection (như foreach loop).

**Properties:**

| Property | Bắt buộc | Kiểu | Tác dụng |
|---|---|---|---|
| `isSequential` | Không | boolean (default false) | `true`=tuần tự, `false`=song song |
| `loopCharacteristics.inputCollection` | ✅ | FEEL → array | Collection để iterate |
| `loopCharacteristics.inputElement` | Không | String | Tên biến local chứa phần tử hiện tại |
| `loopCharacteristics.outputCollection` | Không | String | Tên biến gom kết quả |
| `loopCharacteristics.outputElement` | Không | FEEL | Biến nào của instance được gom |
| `completionCondition` | Không | FEEL → boolean | Kết thúc sớm khi điều kiện đúng |

```xml
<bpmn:serviceTask id="Task_ProcessItems" name="Xử lý item">
  <bpmn:multiInstanceLoopCharacteristics isSequential="false">
    <bpmn:extensionElements>
      <zeebe:loopCharacteristics
          inputCollection="=orderItems"
          inputElement="item"
          outputCollection="results"
          outputElement="=processResult" />
    </bpmn:extensionElements>
    <bpmn:completionCondition xsi:type="bpmn:tFormalExpression">
      = numberOfCompletedInstances / numberOfInstances >= 0.5
    </bpmn:completionCondition>
  </bpmn:multiInstanceLoopCharacteristics>
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="order:processItem" />
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Cơ chế:**
```
inputCollection = ["A", "B", "C"]
    ↓
Tạo 3 instance:
  Instance 1: item = "A", loopCounter = 1
  Instance 2: item = "B", loopCounter = 2
  Instance 3: item = "C", loopCounter = 3
    ↓
Mỗi instance xong → outputElement được lấy → đưa vào outputCollection
    ↓
outputCollection = [result1, result2, result3]   (giữ đúng thứ tự!)
```

**Biến đặc biệt trong mỗi instance:**

| Biến | Tác dụng |
|---|---|
| `loopCounter` | Index của instance (bắt đầu từ **1**) |
| Biến từ `inputElement` | Phần tử hiện tại |

**Biến cho completionCondition:**

| Biến | Tác dụng |
|---|---|
| `numberOfInstances` | Tổng số instance đã tạo |
| `numberOfActiveInstances` | Số instance đang chạy |
| `numberOfCompletedInstances` | Số instance đã xong |
| `numberOfTerminatedInstances` | Số instance đã bị hủy |

**Ví dụ completionCondition:**
```
= numberOfCompletedInstances >= 2                                  // đủ 2 cái là xong
= numberOfCompletedInstances / numberOfInstances >= 0.5             // 50% xong là đủ
= result.isSuccessful                                                // có 1 cái thành công là đủ
```

**Iterate N lần (không có collection):**
```xml
<zeebe:loopCharacteristics inputCollection="= for i in 1..5 return i" inputElement="index" />
```

**Cảnh báo race condition (parallel)**: 3 instance cùng ghi biến `result` vào process scope → ghi đè nhau. **Giải pháp**: dùng output mapping để tách:
```xml
<zeebe:ioMapping>
  <zeebe:output source="=x" target="output" />
</zeebe:ioMapping>
```

**Boundary event trên Multi-Instance:**
| | Interrupting | Non-interrupting |
|---|---|---|
| Hành vi | Hủy tất cả instance | Instance vẫn chạy |
| outputCollection | **KHÔNG** được propagate | Không truy cập được (bound scope khác) |

**Nếu inputCollection rỗng** → không tạo instance nào, activity bị skip, `outputCollection = []`.

---

## 26. Loop Marker

**Tác dụng**: Lặp lại activity cho đến khi điều kiện thỏa. **Camunda 8 không hỗ trợ** loop marker chuẩn BPMN.

**Cách thay thế**: Dùng Exclusive Gateway tạo vòng lặp:
```xml
<bpmn:serviceTask id="Task_Retry" name="Thử lại" />
<bpmn:exclusiveGateway id="Gw_CheckRetry" name="Thành công?" />
<bpmn:sequenceFlow sourceRef="Task_Retry" targetRef="Gw_CheckRetry" />
<bpmn:sequenceFlow sourceRef="Gw_CheckRetry" targetRef="Task_Retry">
  <bpmn:conditionExpression>= not(success) and attempts &lt; 3</bpmn:conditionExpression>
</bpmn:sequenceFlow>
<bpmn:sequenceFlow sourceRef="Gw_CheckRetry" targetRef="Task_Next">
  <bpmn:conditionExpression>= success or attempts >= 3</bpmn:conditionExpression>
</bpmn:sequenceFlow>
```

Hoặc dùng Multi-Instance sequential + completionCondition.

---

# PROPERTIES CHUNG

## 27. ioMapping (Input/Output)

**Tác dụng**: Kiểm soát biến vào/ra của element — tránh "ô nhiễm" biến, tạo scope riêng.

**Properties:**

| Property | Tác dụng |
|---|---|
| `input.source` | FEEL expression lấy giá trị |
| `input.target` | Tên biến local được tạo |
| `output.source` | FEEL lấy giá trị từ kết quả element |
| `output.target` | Tên biến ở scope cha được set |

```xml
<zeebe:ioMapping>
  <!-- INPUT: tạo biến local, có thể transform -->
  <zeebe:input source="=order.customer.email" target="recipientEmail" />
  <zeebe:input source="=quantity * unitPrice" target="lineTotal" />
  <zeebe:input source='="ORDER-" + orderId' target="orderRef" />
  <zeebe:input source="=upper case(customerName)" target="displayName" />

  <!-- OUTPUT: lọc biến từ element trả về -->
  <zeebe:output source="=response.body.transactionId" target="txId" />
  <zeebe:output source="=result.status" target="paymentStatus" />
</zeebe:ioMapping>
```

**Hành vi mặc định vs có mapping:**

| | Không có ioMapping | Có input mapping | Có output mapping |
|---|---|---|---|
| Biến vào | Element thấy tất cả biến scope | Thêm biến local từ mapping | — |
| Biến ra | Tất cả biến từ element merge vào scope | — | **Chỉ** biến trong mapping merge |

**Ví dụ tác dụng bảo vệ:**
```
Không có output mapping:
  Worker trả { txId: "X", employeeId: "hacker" }
  → cả 2 biến merge → employeeId BỊ GHI ĐÈ ✗

Có output mapping <output source="=txId" target="txId" />:
  Worker trả { txId: "X", employeeId: "hacker" }
  → chỉ txId merge → employeeId an toàn ✓
```

---

## 28. Execution Listeners

**Tác dụng**: Chạy code **trước/sau** khi element execute — như AOP cho BPMN. Có từ Camunda 8.6.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `eventType` | ✅ | `start` (trước) hoặc `end` (sau) |
| `type` | ✅ | Job type (worker nào xử lý) |
| `retries` | Không | Số lần retry (default 3) |
| `headers` | Không | `<zeebe:taskHeaders>` riêng cho listener — truyền config tĩnh cho worker của listener |

Listener có headers riêng, độc lập với headers của task:
```xml
<zeebe:executionListeners>
  <zeebe:executionListener eventType="start" type="audit:log" retries="3">
    <zeebe:taskHeaders>
      <zeebe:header key="auditLevel" value="detailed" />
    </zeebe:taskHeaders>
  </zeebe:executionListener>
</zeebe:executionListeners>
```

```xml
<bpmn:serviceTask id="Task_Payment" name="Thanh toán">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="payment:charge" />

    <zeebe:executionListeners>
      <!-- Chạy TRƯỚC task: log audit, validate -->
      <zeebe:executionListener eventType="start" type="audit:logStart" retries="3" />
      <!-- Chạy SAU task: log kết quả, gửi metric -->
      <zeebe:executionListener eventType="end" type="audit:logEnd" retries="3" />
    </zeebe:executionListeners>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Worker cho listener:**
```java
@JobWorker(type = "audit:logStart", autoComplete = true)
public void logStart(ActivatedJob job) {
    log.info("audit_element_start elementId={} instanceKey={}",
             job.getElementId(), job.getProcessInstanceKey());
}
```

**Cảnh báo**: `type` **không được để rỗng** — đây là lỗi Camunda Modeler thường tự thêm listener rỗng gây deploy fail:
```
ERROR: Attribute 'type' must be present and not empty
```
→ Xóa block `<zeebe:executionListeners>` rỗng khỏi BPMN.

**Use case**: audit log, metrics, validation chung, notification — mà không muốn nhồi vào business logic.

---

## 29. Task Listeners

**Tác dụng**: Chạy code khi **user task lifecycle** thay đổi (assign, complete, update...). Camunda 8.7+.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `eventType` | ✅ | `assigning` / `completing` / `updating` / `canceling` |
| `type` | ✅ | Job type |
| `retries` | Không | Số lần retry |

```xml
<bpmn:userTask id="Task_Review" name="Duyệt">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:taskListeners>
      <zeebe:taskListener eventType="assigning" type="task:onAssign" />
      <zeebe:taskListener eventType="completing" type="task:validateBeforeComplete" />
    </zeebe:taskListeners>
  </bpmn:extensionElements>
</bpmn:userTask>
```

**Use case**: validate dữ liệu trước khi cho complete, gửi email khi task được assign, ghi log ai làm gì.

---

## 30. Sequence Flow

**Tác dụng**: Nối 2 element, xác định thứ tự thực thi.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `sourceRef` | ✅ | Element nguồn |
| `targetRef` | ✅ | Element đích |
| `name` | Không | Nhãn hiển thị trên diagram |
| `conditionExpression` | Không* | Điều kiện (bắt buộc khi ra từ Exclusive/Inclusive Gateway) |

```xml
<bpmn:sequenceFlow id="Flow_approved" name="Đồng ý"
                   sourceRef="Gw_Decision" targetRef="Task_Next">
  <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">
    = approved = true
  </bpmn:conditionExpression>
</bpmn:sequenceFlow>
```

**Condition được đánh giá khi nào:**
| Gateway | Condition |
|---|---|
| Exclusive (XOR) | ✅ Đánh giá, chọn nhánh đầu tiên true |
| Inclusive (OR) | ✅ Đánh giá, chọn tất cả nhánh true |
| Parallel (AND) | ❌ Bỏ qua, luôn chạy hết |
| Task/Event | ❌ Bỏ qua (chỉ có 1 outgoing) |

---

## 31. Task Headers

**Tác dụng**: Cặp key-value **tĩnh** gắn vào element, deploy cùng BPMN. Là cách truyền **cấu hình** cho worker/UI mà không nhồi vào biến process.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `header.key` | ✅ | Tên tham số |
| `header.value` | ✅ | Giá trị — **literal, không đánh giá FEEL** |
| `header.id` | Không | ID nội bộ do Modeler sinh, không dùng khi lập trình |

**Dùng được ở**: Service Task, User Task, Send Task, Business Rule Task, Script Task, Message Throw Event, Execution Listener, Receive Task.

```xml
<zeebe:taskHeaders>
  <zeebe:header key="emailTemplate" value="leave-approved" />
  <zeebe:header key="retryable" value="true" />
  <zeebe:header key="timeoutSec" value="30" />
</zeebe:taskHeaders>
```

```java
String template = job.getCustomHeaders().get("emailTemplate");
int timeout = Integer.parseInt(job.getCustomHeaders().getOrDefault("timeoutSec", "10"));
```

**Header vs Variable vs Extension Property** — chọn đúng chỗ:

| | Task Header | Variable (ioMapping) | Extension Property |
|---|---|---|---|
| Giá trị đổi theo instance | ❌ tĩnh | ✅ động | ❌ tĩnh |
| FEEL | ❌ | ✅ | ❌ |
| Engine truyền cho worker | ✅ | ✅ | ❌ |
| Dùng làm | Config kỹ thuật | Dữ liệu nghiệp vụ | Metadata tooling |

**Cảnh báo**: header không phải chỗ để giấu secret — nó nằm trong file BPMN, ai xem model cũng đọc được.

---

## 32. Extension Properties

**Tác dụng**: Metadata tự do gắn vào element, dạng name-value. **Zeebe engine KHÔNG đọc và KHÔNG truyền cho worker.** Đây là cơ chế cho element template, connector và tooling bên thứ ba lưu cấu hình riêng.

**Properties:**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `property.name` | ✅ | Tên |
| `property.value` | ✅ | Giá trị (literal) |

```xml
<bpmn:userTask id="Task_ManagerReview" name="Trưởng phòng">
  <bpmn:extensionElements>
    <zeebe:userTask />
    <zeebe:properties>
      <zeebe:property name="uiComponent" value="ManagerReviewPage" />
      <zeebe:property name="owner" value="team-hr" />
      <zeebe:property name="docLink" value="https://wiki/leave-sop" />
    </zeebe:properties>
  </bpmn:extensionElements>
</bpmn:userTask>
```

**Ai đọc được?** Không phải worker. Muốn dùng thì phải tự parse file BPMN, ví dụ đọc qua Zeebe:
```java
// lấy XML của process đã deploy rồi tự parse zeebe:property
String xml = camundaClient.newProcessDefinitionGetXmlRequest(processDefinitionKey)
        .send().join();
// -> parse XML, đọc <zeebe:property name="uiComponent" .../>
```

**Khi nào dùng**: ghi chú owner/team, gắn link tài liệu, đánh dấu element cho script CI kiểm tra convention, lưu cấu hình cho element template custom.

**Khi nào KHÔNG dùng**: truyền dữ liệu cho worker (→ dùng `taskHeaders`), truyền dữ liệu nghiệp vụ (→ dùng variable).

---

## 33. Example Data

**Tác dụng**: JSON mẫu khai báo trong nhóm **Data / Example data** của panel, mô tả biến mà element sẽ tạo ra. **Không tham gia thực thi.** Có 2 công dụng duy nhất:

1. Editor FEEL gợi ý tên biến + kiểu khi bạn viết expression
2. Chế độ **Play** dùng để prefill biến (start instance, complete job, publish message)

Modeler chỉ tự nhận ra biến từ những thứ khai báo trong diagram — input/output mapping, `resultVariable`, form field binding. Biến do **job worker sinh ra**, biến truyền lúc **start process**, hoặc set qua **API** thì Modeler không biết. Example data là cách khai báo thủ công để bù phần đó.

Ví dụ: worker `demo-leave:saveRecord` trả về object phức tạp. Khai báo example data trên service task đó:
```json
{
  "leaveRecord": {
    "id": 1024,
    "status": "APPROVED",
    "approvedBy": "manager01",
    "remainingQuota": 8.5
  }
}
```
→ Sau đó gõ `=leaveRecord.` trong bất kỳ FEEL editor phía dưới, Modeler gợi ý `id`, `status`, `approvedBy`, `remainingQuota`.

**Lưu ý về scope**: data khai báo nằm ở scope của element đó. Muốn dùng ở nhánh khác phải có output mapping đẩy lên scope cha — giống hệt biến thật.

> Đừng nhầm example data với dữ liệu test. Nó không được deploy vào engine, không ảnh hưởng instance thật. Bỏ trống thì process vẫn chạy y nguyên, chỉ mất gợi ý khi soạn model.

---

## 34. Job Priority

**Tác dụng**: Độ ưu tiên của **job** (task do worker xử lý) — khác với `priorityDefinition` là độ ưu tiên của **user task**.

**Properties (`zeebe:jobPriorityDefinition`):**

| Property | Kiểu | Tác dụng |
|---|---|---|
| `priority` | Integer / FEEL | Job có priority cao được worker activate trước |

```xml
<bpmn:serviceTask id="Task_Charge" name="Thu phí">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="payment:charge" />
    <zeebe:jobPriorityDefinition priority="= if amount > 100000000 then 90 else 40" />
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Phân biệt 2 loại priority:**

| Extension | Áp dụng cho | Ai dùng giá trị này |
|---|---|---|
| `zeebe:priorityDefinition` | User Task | Tasklist sắp xếp task cho người dùng |
| `zeebe:jobPriorityDefinition` | Job (Service Task…) | Zeebe chọn job nào trả cho worker trước |

---

## 35. Linked Resources

**Tác dụng**: Liên kết element tới **tài nguyên ngoài BPMN/DMN/Form** — ví dụ script RPA. Có từ 8.6, dùng chính cho Camunda RPA.

**Properties (`zeebe:linkedResource`):**

| Property | Bắt buộc | Tác dụng |
|---|---|---|
| `resourceId` | ✅ | ID tài nguyên được liên kết |
| `resourceType` | ✅ | Loại tài nguyên, vd `RPA` |
| `linkName` | ✅ | Tên link — worker dùng để phân biệt khi có nhiều resource |
| `bindingType` / `versionTag` | Không | Chọn version giống form/process/decision |

```xml
<bpmn:serviceTask id="Task_RpaLogin" name="Đăng nhập hệ thống cũ (RPA)">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="camunda::RPA" />
    <zeebe:linkedResources>
      <zeebe:linkedResource resourceId="legacy-login-script"
                            resourceType="RPA"
                            linkName="RPAScript"
                            bindingType="latest" />
    </zeebe:linkedResources>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

---

## 36. Version Tag

**Tác dụng**: Gắn nhãn version cho **process definition** (đặt ở element `bpmn:process`), để nơi khác bind theo tag thay vì theo số version tự tăng.

**Properties (`zeebe:versionTag`):**

| Property | Tác dụng |
|---|---|
| `value` | Tag, vd `v1.0`, `2026-Q3` |

```xml
<bpmn:process id="validate-leave-process" isExecutable="true">
  <bpmn:extensionElements>
    <zeebe:versionTag value="v1.0" />
  </bpmn:extensionElements>
  ...
</bpmn:process>
```

Bên process cha bind theo tag đó — deploy version mới không ảnh hưởng:
```xml
<zeebe:calledElement processId="validate-leave-process"
                     bindingType="versionTag" versionTag="v1.0" />
```

**3 bindingType — dùng khi nào:**

| bindingType | Hành vi | Dùng khi |
|---|---|---|
| `latest` (default) | Lấy version mới nhất lúc element activate | Dev, thay đổi nhanh |
| `deployment` | Lấy version deploy cùng lúc với process cha | Muốn cha-con luôn khớp nhau |
| `versionTag` | Lấy version có tag chỉ định | Production, cần cố định rõ ràng |

---

## 37. General & Documentation

Nhóm **General** trong panel — property BPMN chuẩn, không phải extension Zeebe.

| Property | Ở đâu trong XML | Tác dụng |
|---|---|---|
| `id` | attribute `id` | **Định danh kỹ thuật.** Code, API, worker, incident đều tham chiếu cái này. Đổi id = phá code |
| `name` | attribute `name` | Nhãn hiển thị trên diagram, Operate, Tasklist. Đổi tự do |
| `<bpmn:documentation>` | child element | Mô tả cho người đọc model. Engine bỏ qua |
| `isExecutable` | attribute trên `bpmn:process` | `false` → deploy được nhưng **không start được instance** |
| `modeler:executionPlatform` | attribute trên `bpmn:definitions` | `Camunda Cloud` — Modeler dùng để validate đúng bộ element |
| `modeler:executionPlatformVersion` | attribute trên `bpmn:definitions` | vd `8.7.0` — quyết định element/property nào Modeler cho phép |

```xml
<bpmn:definitions xmlns:zeebe="http://camunda.org/schema/zeebe/1.0"
                  xmlns:modeler="http://camunda.org/schema/modeler/1.0"
                  modeler:executionPlatform="Camunda Cloud"
                  modeler:executionPlatformVersion="8.7.0">
  <bpmn:process id="demo-leave-request-process-thanhbc"
                name="Demo Leave Request Process thanhbc"
                isExecutable="true">
    <bpmn:documentation>
      Quy trình nghỉ phép 2 cấp: Trưởng phòng duyệt, HR xác nhận.
      Trước khi tới Trưởng phòng có Call Activity kiểm tra tự động.
    </bpmn:documentation>
```

> **Kinh nghiệm từ project này**: `name` của process phải khớp filter ở frontend (`tasklistApi.ts` lọc `processName: 'Demo Leave Request Process thanhbc'`). Đổi `name` trong Modeler mà quên sửa frontend → danh sách task trống mà không có lỗi nào. Ngược lại `id` thì worker và `newCreateInstanceCommand` phụ thuộc. Kết luận: **đổi cái nào cũng phải grep code trước.**

---

## 38. Element Template Metadata

**Tác dụng**: Attribute do Modeler ghi khi element được áp **element template** (connector từ Marketplace hoặc template tự viết). Engine không đọc; Modeler dùng để biết render panel nào.

| Attribute | Tác dụng |
|---|---|
| `zeebe:modelerTemplate` | ID của template đã áp |
| `zeebe:modelerTemplateVersion` | Version template |
| `zeebe:modelerTemplateIcon` | Icon (data URI) hiển thị trên element |
| `zeebe:modelerConfigurationTemplate` | Template cấu hình (dùng cho ad-hoc / agent config) |
| `zeebe:modelerConfigurationName` | Tên cấu hình đang chọn |

```xml
<bpmn:serviceTask id="Task_Slack"
                  zeebe:modelerTemplate="io.camunda.connectors.Slack.v1"
                  zeebe:modelerTemplateVersion="9">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="io.camunda:slack:1" />
    <zeebe:ioMapping>
      <zeebe:input source="=secrets.SLACK_TOKEN" target="token" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:serviceTask>
```

**Hệ quả cần biết**: khi element đã áp template, Modeler **chỉ cho sửa các field template khai báo**. Muốn sửa property khác phải bỏ template (Unlink). Xóa tay `zeebe:modelerTemplate` trong XML cũng được nhưng dễ để lại cấu hình rác.

---

# BẢNG TỔNG HỢP PROPERTIES

## Zeebe Extension Elements — danh sách đầy đủ

Bảng dưới liệt kê **toàn bộ** extension element/attribute của namespace `zeebe` theo schema chính thức `zeebe-bpmn-moddle` (bản 1.17.0 — cùng schema mà Camunda Modeler dùng để validate). Cột cuối cho biết Zeebe engine có thực sự đọc property đó khi chạy hay không.

| Extension | Attribute / child | Dùng ở element nào | Engine đọc? |
|---|---|---|---|
| `zeebe:taskDefinition` | `type`, `retries` | Service / Send / BusinessRule / Script Task, Message Throw | ✅ |
| `zeebe:taskHeaders` → `zeebe:header` | `key`, `value`, `id` | Các task có job, User Task, Execution Listener | ✅ |
| `zeebe:ioMapping` → `zeebe:input` / `zeebe:output` | `source`, `target` | Hầu hết activity, event | ✅ |
| `zeebe:userTask` | *(không có attribute)* | User Task | ✅ bật native mode |
| `zeebe:assignmentDefinition` | `assignee`, `candidateUsers`, `candidateGroups` | User Task | ✅ |
| `zeebe:taskSchedule` | `dueDate`, `followUpDate` | User Task | ✅ |
| `zeebe:priorityDefinition` | `priority` | User Task | ✅ |
| `zeebe:jobPriorityDefinition` | `priority` | Element sinh job | ✅ |
| `zeebe:formDefinition` | `formId`, `formKey`, `externalReference`, `bindingType`, `versionTag` | User Task, Start Event | ✅ |
| `zeebe:userTaskForm` | `id`, body (JSON) | `bpmn:process` (job worker mode) | ✅ |
| `zeebe:calledElement` | `processId`, `processIdExpression`, `propagateAllParentVariables`, `propagateAllChildVariables`, `businessId`, `bindingType`, `versionTag` | Call Activity | ✅ |
| `zeebe:calledDecision` | `decisionId`, `resultVariable`, `bindingType`, `versionTag` | Business Rule Task | ✅ |
| `zeebe:script` | `expression`, `resultVariable` | Script Task (FEEL mode) | ✅ |
| `zeebe:loopCharacteristics` | `inputCollection`, `inputElement`, `outputCollection`, `outputElement` | Multi-instance activity | ✅ |
| `zeebe:subscription` | `correlationKey` | Message event / Receive Task | ✅ |
| `zeebe:executionListeners` → `zeebe:executionListener` | `eventType`, `type`, `retries`, `headers` | Hầu hết element | ✅ (8.6+) |
| `zeebe:taskListeners` → `zeebe:taskListener` | `eventType`, `type`, `retries` | User Task | ✅ (8.7+) |
| `zeebe:adHoc` | `activeElementsCollection`, `outputCollection`, `outputElement` | Ad-Hoc Sub-Process | ✅ (8.7+) |
| `zeebe:conditionalFilter` | `variableNames`, `variableEvents` | Conditional event | ✅ |
| `zeebe:versionTag` | `value` | `bpmn:process`, DMN decision, Form | ✅ |
| `zeebe:linkedResources` → `zeebe:linkedResource` | `resourceId`, `resourceType`, `linkName` | Service Task (RPA…) | ✅ (8.6+) |
| `zeebe:properties` → `zeebe:property` | `name`, `value` | Mọi element | ❌ tooling only |
| `zeebe:modelerTemplate` *(attr)* | + `modelerTemplateVersion`, `modelerTemplateIcon` | Element áp template | ❌ Modeler only |
| `zeebe:modelerConfigurationTemplate` *(attr)* | + `modelerConfigurationName` | Element có config template | ❌ Modeler only |
| `retryCounter` *(attr)* | — | Service Task | ⚙️ runtime nội bộ, không tự set |

Ngoài namespace `zeebe` còn 2 attribute namespace `modeler` trên `bpmn:definitions`:

| Attribute | Tác dụng |
|---|---|
| `modeler:executionPlatform` | `Camunda Cloud` — phân biệt C8 với C7 |
| `modeler:executionPlatformVersion` | vd `8.7.0` — quyết định Modeler cho dùng element/property nào |

**Property nào engine KHÔNG đọc** — nhớ để khỏi mất thời gian debug: `zeebe:properties`, `zeebe:modelerTemplate*`, `zeebe:modelerConfiguration*`, `bpmn:documentation`, `name`, Example data. Đặt logic vào mấy chỗ này thì process chạy bình thường nhưng **không có tác dụng gì**.

## FEEL được dùng ở đâu

| Vị trí | Ví dụ |
|---|---|
| Gateway condition | `= approved = true` |
| Timer duration | `= if urgent then "PT1H" else "PT24H"` |
| Message correlationKey | `= orderId` |
| Task type | `= "payment-" + method` |
| Assignee | `= managerId` |
| ioMapping source | `= totalDays * 8` |
| Multi-instance collection | `= orderItems` |
| Completion condition | `= numberOfCompletedInstances >= 2` |
| Error code (throw) | `= "ERR_" + errorType` |

---

# CHEAT SHEET — Element chọn cái nào?

| Cần làm gì | Dùng element |
|---|---|
| Gọi API / xử lý logic bằng code | **Service Task** |
| Người duyệt / nhập liệu | **User Task** |
| Chờ tín hiệu từ hệ thống khác | **Receive Task** hoặc **Message Catch Event** |
| Gửi tín hiệu ra ngoài | **Send Task** hoặc **Message Throw Event** |
| Áp dụng business rules (bảng quyết định) | **Business Rule Task** + DMN |
| Tính toán đơn giản | **Script Task** |
| Rẽ nhánh theo điều kiện (chọn 1) | **Exclusive Gateway** |
| Chạy song song, chờ hết | **Parallel Gateway** |
| Chạy nhiều nhánh theo điều kiện | **Inclusive Gateway** |
| Chờ event nào đến trước | **Event-based Gateway** |
| Timeout / nhắc nhở | **Timer Boundary Event** |
| Xử lý lỗi nghiệp vụ | **Error Boundary Event** + `throwErrorCommand` |
| Hủy đơn giữa quy trình | **Message Boundary Event** |
| Thông báo toàn hệ thống | **Signal Event** |
| Rollback (undo) | **Compensation Event** |
| Lặp qua danh sách | **Multi-Instance** |
| Gom nhóm node + 1 boundary | **Embedded Subprocess** |
| Quy trình tái sử dụng | **Call Activity** |
| Xử lý event, cần biến local | **Event Subprocess** |
| Hủy toàn bộ ngay | **Terminate End Event** |
| Audit log mọi element | **Execution Listeners** |
| Validate trước khi cho complete user task | **Task Listeners** (`completing`) |
| Runtime tự chọn chạy activity nào | **Ad-Hoc Sub-Process** |
| Truyền config tĩnh cho worker | **Task Headers** |
| Ghi chú owner / link tài liệu lên element | **Extension Properties** |
| Cố định version process con ở production | **Version Tag** + `bindingType="versionTag"` |
| Ưu tiên job quan trọng cho worker | **Job Priority** |
| Gọi script RPA | **Linked Resources** |

---

## Nguồn tham khảo

- [Service Tasks](https://docs.camunda.io/docs/components/modeler/bpmn/service-tasks/) — taskDefinition, taskHeaders
- [User Tasks](https://docs.camunda.io/docs/components/modeler/bpmn/user-tasks/) — assignment, schedule, priority, form
- [Call Activities](https://docs.camunda.io/docs/components/modeler/bpmn/call-activities/) — propagate variables, bindingType
- [Multi-Instance](https://docs.camunda.io/docs/components/modeler/bpmn/multi-instance/) — loopCharacteristics, completionCondition
- [Message Events](https://docs.camunda.io/docs/components/modeler/bpmn/message-events/) — correlationKey, subscription
- [Timer Events](https://docs.camunda.io/docs/components/modeler/bpmn/timer-events/) — timeDate/Duration/Cycle
- [Error Events](https://docs.camunda.io/docs/components/modeler/bpmn/error-events/) — errorCode, propagation
- [Event Subprocess](https://docs.camunda.io/docs/components/modeler/bpmn/event-subprocesses/) — scope, variables
- [Compensation Events](https://docs.camunda.io/docs/components/modeler/bpmn/compensation-events/) — Saga pattern
- [BPMN Coverage](https://docs.camunda.io/docs/components/modeler/bpmn/bpmn-coverage/) — element nào được hỗ trợ
- [Data handling in Modeler](https://docs.camunda.io/docs/components/modeler/data-handling/) — example data, Variables panel, cách Modeler suy ra biến
- [Using element templates](https://docs.camunda.io/docs/components/modeler/web-modeler/element-templates/using-templates-in-web-modeler/) — `zeebe:modelerTemplate`
- [Choosing the resource binding type](https://docs.camunda.io/docs/components/best-practices/modeling/choosing-the-resource-binding-type/) — latest / deployment / versionTag
- [`zeebe-bpmn-moddle` schema](https://www.npmjs.com/package/zeebe-bpmn-moddle) — schema gốc định nghĩa toàn bộ extension element (dùng để lập bảng tổng hợp)

*Nội dung được tổng hợp và diễn giải lại từ tài liệu chính thức Camunda 8, kèm ví dụ từ project demoCamunda8.*

---

*Tài liệu tra cứu — thanhbc, PVcomBank*
