# Smart Port Operations & Container Logistics Management Platform
**Digital Harbor Operations Command Center**

A unified, scalable enterprise platform that digitizes and orchestrates end-to-end maritime port and container logistics operations.

---

## 🎨 Enterprise UI Theme: Ocean Blue & Arctic White
- **Main Workspace**: `#FFFFFF` (White)
- **Secondary Surfaces**: `#F4F8FA` (Cloud Grey)
- **Page Shading & Background**: `#EAF4FA` (Ice Blue)
- **Borders & Dividers**: `#D5E4EC` (Steel Mist)
- **Primary Actions & Accents**: `#5289AD` (Sky Blue)
- **Maritime Headings**: `#1B365D` (Maritime Navy)

---

## 🛠️ Technology Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Axios
- **Backend**: Python 3.11+, FastAPI (Async REST API & OpenAPI Docs), Pydantic v2
- **Database**: PostgreSQL 16+ with connection pooling and relational integrity
- **Containerization**: Docker & Docker Compose

---

## 🚀 Quick Start with Docker

To build and run all services simultaneously in Docker:

```bash
docker compose up --build
```

### Services Access:
- **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)
- **FastAPI Backend**: [http://localhost:8000](http://localhost:8000)
- **Interactive OpenAPI Docs (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **PostgreSQL Database**: `localhost:5432` (Database: `smart_port_db`, User: `postgres`)

---

## 🧭 Project Structure

```
smart-port/
├── docker-compose.yml           # Multi-container orchestration
├── .env                         # Environment variables
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py              # FastAPI app & health-check
│       ├── core/                # Configuration & PostgreSQL engine
│       ├── models/              # SQLAlchemy ORM models (Users, Vessels, Containers, Yard, Gate)
│       ├── schemas/             # Pydantic request/response schemas
│       ├── api/                 # Modular API routers
│       └── services/            # Pure business rule validations
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── tailwind.config.js       # Ocean Blue & Arctic White theme definition
    └── src/
        ├── App.jsx              # Command Center Skeleton & Health Ping UI
        └── api/client.js        # Axios instance configured with backend proxy
```
