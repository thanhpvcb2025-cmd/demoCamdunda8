import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, BorderStyle,
  AlignmentType, ShadingType, PageBreak
} from 'docx';
import fs from 'fs';

function heading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({ heading: level, children: [new TextRun({ text, bold: true })] });
}

function para(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, size: 24, ...opts })]
  });
}

function boldPara(text) {
  return para(text, { bold: true });
}

function bulletPara(text, level = 0) {
  return new Paragraph({
    bullet: { level },
    spacing: { after: 80 },
    children: [new TextRun({ text, size: 24 })]
  });
}

function codeBlock(text) {
  return new Paragraph({
    spacing: { before: 80, after: 80 },
    children: [new TextRun({ text, font: 'Consolas', size: 20 })]
  });
}

function tableRow(cells, isHeader = false) {
  return new TableRow({
    children: cells.map(text => new TableCell({
      width: { size: 3000, type: WidthType.DXA },
      shading: isHeader ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F59E0B' } : undefined,
      children: [new Paragraph({
        children: [new TextRun({ text, bold: isHeader, size: 22, color: isHeader ? 'FFFFFF' : '000000' })]
      })]
    }))
  });
}

function simpleTable(headers, rows) {
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    rows: [
      tableRow(headers, true),
      ...rows.map(row => tableRow(row))
    ]
  });
}

const doc = new Document({
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 } } },
    children: [
      // TITLE
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
        children: [
          new TextRun({ text: 'TÀI LIỆU TỔNG QUAN', size: 36, bold: true }),
        ]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: 'CAMUNDA 8 + BPMN + SPRING BOOT', size: 32, bold: true, color: 'F59E0B' })]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 600 },
        children: [new TextRun({ text: 'Phiên bản: 1.0 | Ngày: 28/07/2025 | Tác giả: thanhbc', size: 22 })]
      }),

      // ========== CHAPTER 1 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('1. TỔNG QUAN VỀ CAMUNDA 8'),
      para('Camunda 8 là nền tảng Process Orchestration giúp thiết kế, thực thi và giám sát quy trình nghiệp vụ (Business Process) thông qua chuẩn BPMN 2.0.'),
      heading('1.1. Kiến trúc Camunda 8', HeadingLevel.HEADING_2),
      bulletPara('Zeebe: Process Engine chính, xử lý BPMN workflows'),
      bulletPara('Operate: Giao diện giám sát process instances'),
      bulletPara('Tasklist: Giao diện quản lý User Tasks'),
      bulletPara('Optimize: Phân tích và tối ưu quy trình'),
      bulletPara('Identity: Quản lý xác thực/phân quyền'),
      bulletPara('Connectors: Tích hợp hệ thống bên ngoài'),

      heading('1.2. Đặc điểm Camunda 8', HeadingLevel.HEADING_2),
      bulletPara('Cloud-native, horizontal scaling'),
      bulletPara('Event-driven architecture'),
      bulletPara('gRPC protocol cho hiệu suất cao'),
      bulletPara('FEEL (Friendly Enough Expression Language) cho business logic'),
      bulletPara('Hỗ trợ Self-Managed và SaaS deployment'),

      // ========== CHAPTER 2 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('2. BPMN 2.0 - BUSINESS PROCESS MODEL AND NOTATION'),
      para('BPMN 2.0 là chuẩn quốc tế (ISO/IEC 19510) cho việc mô hình hóa quy trình nghiệp vụ bằng đồ họa. Camunda 8 thực thi trực tiếp file BPMN XML.'),

      heading('2.1. Các nhóm Element chính', HeadingLevel.HEADING_2),
      simpleTable(
        ['Nhóm', 'Mô tả', 'Ví dụ'],
        [
          ['Events', 'Sự kiện xảy ra trong process', 'Start, End, Timer, Message'],
          ['Tasks', 'Công việc cần thực hiện', 'User Task, Service Task'],
          ['Gateways', 'Điểm quyết định/phân nhánh', 'Exclusive, Parallel, Inclusive'],
          ['Flows', 'Kết nối các elements', 'Sequence Flow, Conditional Flow'],
          ['Subprocesses', 'Nhóm các tasks', 'Embedded, Event, Call Activity'],
        ]
      ),

      // ========== CHAPTER 3 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('3. EVENTS (SỰ KIỆN)'),

      heading('3.1. Start Events', HeadingLevel.HEADING_2),
      simpleTable(
        ['Element', 'Ký hiệu', 'Chức năng'],
        [
          ['None Start', 'Vòng tròn mỏng', 'Bắt đầu process bằng API call'],
          ['Message Start', 'Vòng tròn + thư', 'Bắt đầu khi nhận message'],
          ['Timer Start', 'Vòng tròn + đồng hồ', 'Bắt đầu theo lịch (cron)'],
          ['Signal Start', 'Vòng tròn + tam giác', 'Bắt đầu khi nhận signal broadcast'],
        ]
      ),
      para(''),
      boldPara('Spring Boot - Khởi tạo process instance:'),
      codeBlock('zeebeClient.newCreateInstanceCommand()'),
      codeBlock('    .bpmnProcessId("leave-request-process")'),
      codeBlock('    .latestVersion()'),
      codeBlock('    .variables(Map.of("employeeName", "Thanh"))'),
      codeBlock('    .send().join();'),

      heading('3.2. Intermediate Events', HeadingLevel.HEADING_2),
      simpleTable(
        ['Element', 'Loại', 'Chức năng'],
        [
          ['Message Catch', 'Catching', 'Đợi message từ bên ngoài (correlationKey)'],
          ['Timer Catch', 'Catching', 'Đợi 1 khoảng thời gian (PT24H = 24 giờ)'],
          ['Signal Catch', 'Catching', 'Đợi signal broadcast'],
          ['Message Throw', 'Throwing', 'Gửi message ra ngoài'],
          ['Link Throw/Catch', 'Both', 'Nhảy đến vị trí khác trong process'],
        ]
      ),
      para(''),
      boldPara('Spring Boot - Publish message (cho Message Catch Event):'),
      codeBlock('zeebeClient.newPublishMessageCommand()'),
      codeBlock('    .messageName("customer-confirm")'),
      codeBlock('    .correlationKey(orderId)'),
      codeBlock('    .variables(Map.of("confirmed", true))'),
      codeBlock('    .send().join();'),

      heading('3.3. Boundary Events', HeadingLevel.HEADING_2),
      para('Boundary Events gắn trên Task, trigger khi đang thực thi task đó.'),
      simpleTable(
        ['Element', 'Interrupting?', 'Chức năng'],
        [
          ['Timer (nét đứt)', 'Non-interrupting', 'Nhắc nhở, task vẫn sống'],
          ['Timer (nét liền)', 'Interrupting', 'Deadline, HỦY task chuyển nhánh khác'],
          ['Message (nét đứt)', 'Non-interrupting', 'Nhận update, task vẫn sống'],
          ['Message (nét liền)', 'Interrupting', 'Cancel/Abort task'],
          ['Error (nét liền)', 'Interrupting', 'Xử lý lỗi từ Service Task'],
        ]
      ),
      para(''),
      boldPara('BPMN XML - Timer Boundary 24h:'),
      codeBlock('<bpmn:boundaryEvent cancelActivity="false" attachedToRef="Task_Review">'),
      codeBlock('  <bpmn:timerEventDefinition>'),
      codeBlock('    <bpmn:timeDuration>PT24H</bpmn:timeDuration>'),
      codeBlock('  </bpmn:timerEventDefinition>'),
      codeBlock('</bpmn:boundaryEvent>'),

      heading('3.4. End Events', HeadingLevel.HEADING_2),
      simpleTable(
        ['Element', 'Chức năng'],
        [
          ['None End', 'Kết thúc bình thường'],
          ['Error End', 'Throw error cho parent process catch'],
          ['Terminate End', 'Kill tất cả parallel branches'],
          ['Message End', 'Gửi message khi kết thúc'],
          ['Signal End', 'Broadcast signal khi kết thúc'],
        ]
      ),

      // ========== CHAPTER 4 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('4. TASKS (CÔNG VIỆC)'),

      heading('4.1. User Task', HeadingLevel.HEADING_2),
      para('Công việc cần CON NGƯỜI thao tác. Zeebe tạo task → hiện trên Tasklist → người dùng hoàn thành.'),
      boldPara('BPMN XML:'),
      codeBlock('<bpmn:userTask id="Task_Review" name="Manager Review">'),
      codeBlock('  <bpmn:extensionElements>'),
      codeBlock('    <zeebe:userTask />'),
      codeBlock('    <zeebe:ioMapping>'),
      codeBlock('      <zeebe:output source="=approved" target="approved" />'),
      codeBlock('    </zeebe:ioMapping>'),
      codeBlock('  </bpmn:extensionElements>'),
      codeBlock('</bpmn:userTask>'),
      para(''),
      boldPara('Spring Boot - Complete User Task qua Zeebe REST API:'),
      codeBlock('POST {zeebe-rest}/v2/user-tasks/{taskKey}/completion'),
      codeBlock('Body: {"variables": {"approved": true, "comment": "OK"}}'),

      heading('4.2. Service Task', HeadingLevel.HEADING_2),
      para('Công việc HỆ THỐNG tự động xử lý. Zeebe tạo job → Job Worker trong Spring Boot nhận và xử lý.'),
      boldPara('BPMN XML:'),
      codeBlock('<bpmn:serviceTask id="Task_Save" name="Save Record">'),
      codeBlock('  <bpmn:extensionElements>'),
      codeBlock('    <zeebe:taskDefinition type="demo-leave:saveRecord" retries="3" />'),
      codeBlock('    <zeebe:taskHeaders>'),
      codeBlock('      <zeebe:header key="status" value="APPROVED" />'),
      codeBlock('    </zeebe:taskHeaders>'),
      codeBlock('  </bpmn:extensionElements>'),
      codeBlock('</bpmn:serviceTask>'),
      para(''),
      boldPara('Spring Boot - Job Worker:'),
      codeBlock('@Component'),
      codeBlock('public class SaveRecordWorker {'),
      codeBlock('    @JobWorker(type = "demo-leave:saveRecord", autoComplete = false)'),
      codeBlock('    public void handle(JobClient client, ActivatedJob job) {'),
      codeBlock('        Map<String, Object> vars = job.getVariablesAsMap();'),
      codeBlock('        String status = job.getCustomHeaders().get("status");'),
      codeBlock('        // ... business logic ...'),
      codeBlock('        client.newCompleteCommand(job.getKey())'),
      codeBlock('            .variables(Map.of("savedAt", now()))'),
      codeBlock('            .send().join();'),
      codeBlock('    }'),
      codeBlock('}'),

      heading('4.3. Các loại Task khác', HeadingLevel.HEADING_2),
      simpleTable(
        ['Task', 'Chức năng', 'Spring Boot'],
        [
          ['Script Task', 'Chạy FEEL expression inline', 'Không cần code'],
          ['Business Rule Task', 'Evaluate DMN decision table', 'Không cần code - Zeebe tự chạy'],
          ['Send Task', 'Gửi message (semantic)', 'Giống Service Task'],
          ['Receive Task', 'Đợi message', 'Giống Message Catch Event'],
          ['Call Activity', 'Gọi sub-process khác', 'Zeebe tự gọi, truyền variables'],
          ['Manual Task', 'Offline work (documentation)', 'Zeebe pass qua, không tạo job'],
        ]
      ),

      // ========== CHAPTER 5 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('5. GATEWAYS (ĐIỂM QUYẾT ĐỊNH)'),

      heading('5.1. Exclusive Gateway (XOR)', HeadingLevel.HEADING_2),
      para('Chọn ĐÚNG 1 nhánh dựa trên condition. Giống if-else trong code.'),
      codeBlock('Condition FEEL: = managerApproved = true'),
      codeBlock('                = totalDays > 5'),
      codeBlock('                = status = "approved"'),

      heading('5.2. Parallel Gateway (AND)', HeadingLevel.HEADING_2),
      para('TẤT CẢ nhánh chạy đồng thời. Join gateway đợi tất cả nhánh hoàn thành.'),
      bulletPara('Fork: Chia ra nhiều nhánh chạy song song'),
      bulletPara('Join: Đợi tất cả nhánh xong mới đi tiếp'),

      heading('5.3. Inclusive Gateway (OR)', HeadingLevel.HEADING_2),
      para('1 HOẶC NHIỀU nhánh được chọn (tùy condition từng nhánh). Linh hoạt hơn XOR.'),

      heading('5.4. Event-based Gateway', HeadingLevel.HEADING_2),
      para('Đợi EVENT đầu tiên xảy ra. Dùng cho race condition giữa Timer vs Message.'),
      bulletPara('Ví dụ: Đợi khách trả lời HOẶC hết 48h → cái nào đến trước thắng'),

      // ========== CHAPTER 6 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('6. IO MAPPING & VARIABLES'),

      para('Camunda 8 dùng biến (variables) để truyền dữ liệu giữa các elements trong process.'),

      heading('6.1. Input/Output Mapping', HeadingLevel.HEADING_2),
      codeBlock('<zeebe:ioMapping>'),
      codeBlock('  <zeebe:input source="=employeeName" target="name" />'),
      codeBlock('  <zeebe:output source="=result" target="approvalResult" />'),
      codeBlock('</zeebe:ioMapping>'),
      bulletPara('Input: Copy biến từ process scope → task scope'),
      bulletPara('Output: Copy biến từ task scope → process scope'),

      heading('6.2. FEEL Expressions', HeadingLevel.HEADING_2),
      simpleTable(
        ['Expression', 'Kết quả', 'Giải thích'],
        [
          ['= totalDays > 5', 'boolean', 'So sánh số'],
          ['= approved = true', 'boolean', 'So sánh boolean'],
          ['= "Hello " + name', 'string', 'Nối chuỗi'],
          ['= if amount > 1000 then "high" else "low"', 'string', 'Conditional'],
          ['= list contains(["A","B"], x)', 'boolean', 'Check list'],
          ['= now() + duration("PT24H")', 'datetime', 'Tính thời gian'],
        ]
      ),

      // ========== CHAPTER 7 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('7. TÍCH HỢP SPRING BOOT'),

      heading('7.1. Dependencies (pom.xml)', HeadingLevel.HEADING_2),
      codeBlock('<dependency>'),
      codeBlock('  <groupId>io.camunda</groupId>'),
      codeBlock('  <artifactId>spring-boot-starter-camunda-sdk</artifactId>'),
      codeBlock('  <version>8.7.0</version>'),
      codeBlock('</dependency>'),

      heading('7.2. Configuration (application.yml)', HeadingLevel.HEADING_2),
      codeBlock('camunda:'),
      codeBlock('  client:'),
      codeBlock('    mode: self-managed'),
      codeBlock('    zeebe:'),
      codeBlock('      grpc-address: http://localhost:26500'),
      codeBlock('      rest-address: http://localhost:8080'),

      heading('7.3. Deploy BPMN', HeadingLevel.HEADING_2),
      codeBlock('@SpringBootApplication'),
      codeBlock('@Deployment(resources = "classpath:processes/leave-request.bpmn")'),
      codeBlock('public class Application { ... }'),

      heading('7.4. Các pattern tích hợp', HeadingLevel.HEADING_2),
      simpleTable(
        ['Pattern', 'Code'],
        [
          ['Start process', 'zeebeClient.newCreateInstanceCommand().bpmnProcessId("...").send()'],
          ['Job Worker', '@JobWorker(type="...", autoComplete=false)'],
          ['Publish message', 'zeebeClient.newPublishMessageCommand().messageName("...").send()'],
          ['Broadcast signal', 'zeebeClient.newBroadcastSignalCommand().signalName("...").send()'],
          ['Throw error', 'client.newThrowErrorCommand(job.getKey()).errorCode("...").send()'],
          ['Complete user task', 'POST /v2/user-tasks/{key}/completion (Zeebe REST API)'],
        ]
      ),

      // ========== CHAPTER 8 ==========
      new Paragraph({ children: [new PageBreak()] }),
      heading('8. SỰ LIÊN KẾT GIỮA CÁC ELEMENTS'),

      para('Mỗi element trong BPMN đều liên kết với Spring Boot theo một pattern cụ thể:'),

      heading('8.1. Flow tổng quát', HeadingLevel.HEADING_2),
      codeBlock('Frontend (React) → REST API (Spring Boot) → ZeebeClient → Zeebe Engine'),
      codeBlock('Zeebe Engine → Job → @JobWorker (Spring Boot) → Business Logic → Complete'),
      codeBlock('Zeebe Engine → User Task → Tasklist API → Frontend → Complete'),

      heading('8.2. Liên kết chi tiết', HeadingLevel.HEADING_2),
      simpleTable(
        ['BPMN Element', 'Zeebe hành vi', 'Spring Boot xử lý'],
        [
          ['Start Event', 'Tạo process instance', 'Controller gọi createInstance()'],
          ['User Task', 'Tạo task trên Tasklist', 'Frontend lấy/complete qua REST API'],
          ['Service Task', 'Tạo Job (type)', '@JobWorker subscribe type đó'],
          ['Exclusive Gateway', 'Evaluate FEEL condition', 'Variables từ Worker/User Task quyết định'],
          ['Parallel Gateway', 'Fork/Join token', 'Tự động, không cần code'],
          ['Timer Event', 'Zeebe schedule', 'Tự động trigger, không cần code'],
          ['Message Event', 'Đợi correlationKey', 'publishMessageCommand() khi event xảy ra'],
          ['End Event', 'Hoàn tất instance', 'Có thể listen qua Operate/webhook'],
        ]
      ),

      heading('8.3. Ví dụ thực tế - Luồng giải trình nghỉ phép', HeadingLevel.HEADING_2),
      codeBlock('1. Employee submit đơn → Spring Boot gọi createInstance()'),
      codeBlock('2. Zeebe tạo User Task "Trưởng phòng" → hiện trên Tasklist'),
      codeBlock('3. Trưởng phòng approve → Frontend complete task (variables: approved=true)'),
      codeBlock('4. Zeebe evaluate Gateway → approved=true → tạo User Task "Giám đốc"'),
      codeBlock('5. Giám đốc approve → complete task'),
      codeBlock('6. Zeebe tạo Job "demo-leave:saveRecord" → SaveLeaveRecordWorker xử lý'),
      codeBlock('7. Worker save DB → complete job'),
      codeBlock('8. Zeebe tạo Job "demo-leave:sendEmail" → SendEmailWorker xử lý'),
      codeBlock('9. Worker gửi email → complete job → Process End'),
    ]
  }]
});

const buffer = await Packer.toBuffer(doc);
fs.writeFileSync('D:/Camunda8/demoCamunda8/docs/Camunda8-BPMN-SpringBoot.docx', buffer);
console.log('Document created: docs/Camunda8-BPMN-SpringBoot.docx');
