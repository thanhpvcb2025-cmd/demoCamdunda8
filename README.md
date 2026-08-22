# Leave Request Demo — Camunda 8 + Spring Boot + React

Quy trình xin nghỉ phép với 2 cấp duyệt tích hợp Camunda 8.

## Architecture

```
[React :5173]
    │  POST /api/leaves          GET /api/leaves
    ▼
[Spring Boot :8090]
    │  start process instance     job workers
    ▼
[Zeebe :26500/:8080]
    │  export events
    ▼
[Elasticsearch :9200]
    │
    ├──▶ [Operate :8081]    — monitor process instances
    └──▶ [Tasklist :8082]   — user task REST API (React polls here)
```

## Workflow

```
[Start] ──▶ [Manager Review] ──Yes──▶ [HR Confirm] ──Yes──▶ [Save Approved] ──▶ [Send Approval Email] ──▶ [End: Approved]
                │                           │
               No                          No
                └──────────────────────────┴──▶ [Save Rejected] ──▶ [Send Rejection Email] ──▶ [End: Rejected]
```

## Quick Start

### 1. Start Camunda 8 (Docker)

```bash
docker-compose up -d
```

Chờ ~60s để Elasticsearch và Zeebe sẵn sàng.

| Service       | URL                      | Dùng để              |
|---------------|--------------------------|----------------------|
| Zeebe gRPC    | localhost:26500          | Spring Boot connect  |
| Zeebe REST    | localhost:8080           | REST API             |
| Operate       | http://localhost:8081    | Monitor processes    |
| Tasklist      | http://localhost:8082    | Task management UI   |
| Elasticsearch | http://localhost:9200    | Search / export      |

### 2. Start Backend (Spring Boot)

```bash
cd backend
./mvnw spring-boot:run
```

- API: http://localhost:8090/api/leaves
- H2 Console: http://localhost:8090/h2-console (JDBC URL: `jdbc:h2:mem:leavedb`)

### 3. Start Frontend (React)

```bash
cd frontend
npm install
npm run dev
```

- App: http://localhost:5173

## Usage

### Tab: Employee
- Điền form và submit leave request
- Spring Boot lưu vào DB (status: PENDING), start Camunda process
- Xem danh sách tất cả leave records + trạng thái

### Tab: Manager
- Hiển thị các task đang chờ duyệt cấp 1 (group: `managers`)
- Click "Review" → xem thông tin → Approve hoặc Reject + comment

### Tab: HR
- Hiển thị các task đang chờ xác nhận cấp 2 (group: `hr`)
- Chỉ hiển thị sau khi Manager đã Approve
- Click "Review" → Approve hoặc Reject + comment

## API Endpoints

```
POST   /api/leaves                    Submit leave request (start process)
GET    /api/leaves                    Get all leave records
GET    /api/leaves/{id}               Get by ID
GET    /api/leaves/employee/{empId}   Get by employee
```

## Job Workers (Spring Boot)

| Worker Type            | Trigger                          | Header          |
|------------------------|----------------------------------|-----------------|
| `leave:saveRecord`     | After HR approve/reject          | status=APPROVED / REJECTED |
| `notification:sendEmail` | After saving record            | template=leave-approved / leave-rejected |

## Project Structure

```
demoCamunda8/
├── docker-compose.yml          # Camunda 8 local stack
├── leave-request.bpmn          # BPMN source (also in backend/resources)
├── backend/
│   ├── pom.xml                 # Java 21, Spring Boot 3.3.5, Camunda 8.7
│   └── src/main/java/com/demo/camunda/
│       ├── config/             # ProcessDeploymentConfig, GlobalExceptionHandler
│       ├── controller/         # LeaveController
│       ├── dto/                # LeaveRequestDTO, LeaveResponseDTO
│       ├── entity/             # LeaveRecord (JPA)
│       ├── repository/         # LeaveRecordRepository
│       ├── service/            # LeaveService
│       └── worker/             # SaveLeaveRecordWorker, SendEmailWorker
└── frontend/
    ├── package.json            # React 18, Vite, TypeScript
    └── src/
        ├── api/                # leaveApi.ts, tasklistApi.ts
        ├── components/         # LeaveSubmitForm, LeaveList, TaskList
        ├── hooks/              # useLeaves, useTasks
        ├── pages/              # EmployeePage, ManagerPage, HRPage
        └── types/              # leave.ts
```
