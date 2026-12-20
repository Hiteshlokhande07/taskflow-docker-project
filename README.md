# TaskFlow — Dockerized Task Management System

A portfolio-ready, three-tier task manager with a responsive dashboard.

## Architecture

Browser → Nginx frontend (8080) → Flask API (5000) → PostgreSQL (5432)

All services communicate over a manually created Docker bridge network. PostgreSQL data is stored in a named Docker volume.

## Features
- Create, complete, and delete tasks
- Priority and status labels
- Search tasks
- Dashboard statistics
- PostgreSQL persistence
- Health endpoints
- Separate frontend and backend Docker images

## Requirements
- Linux / Ubuntu with Docker Engine
- Git (optional)

## Manual deployment (recommended learning path)

Run these commands from the project root.

### 1. Build images
```bash
sudo docker build -t taskflow-backend:v1 ./backend
sudo docker build -t taskflow-frontend:v1 ./frontend
```

### 2. Create network and volume
```bash
sudo docker network create taskflow-net
sudo docker volume create taskflow-db-data
```

### 3. Start PostgreSQL
```bash
sudo docker run -d \
  --name taskflow-db \
  --network taskflow-net \
  -e POSTGRES_DB=taskflow \
  -e POSTGRES_USER=taskflow_user \
  -e POSTGRES_PASSWORD=change_this_password \
  -v taskflow-db-data:/var/lib/postgresql/data \
  --health-cmd="pg_isready -U taskflow_user -d taskflow" \
  --health-interval=10s \
  --health-timeout=5s \
  --health-retries=5 \
  --restart unless-stopped \
  postgres:16-alpine
```

Wait until the database is healthy:
```bash
sudo docker ps
```

### 4. Start Flask API
```bash
sudo docker run -d \
  --name taskflow-api \
  --network taskflow-net \
  -e DB_HOST=taskflow-db \
  -e DB_NAME=taskflow \
  -e DB_USER=taskflow_user \
  -e DB_PASSWORD=change_this_password \
  -p 5000:5000 \
  --restart unless-stopped \
  taskflow-backend:v1
```

### 5. Start frontend
```bash
sudo docker run -d \
  --name taskflow-web \
  --network taskflow-net \
  -p 8080:80 \
  --restart unless-stopped \
  taskflow-frontend:v1
```

Open `http://YOUR_EC2_PUBLIC_IP:8080`. Allow inbound TCP 8080 in the EC2 security group. For a real deployment, do not expose PostgreSQL publicly; this setup does not publish port 5432.

### 6. Verify
```bash
sudo docker ps
sudo docker network inspect taskflow-net
sudo docker volume inspect taskflow-db-data
sudo docker logs taskflow-api
curl http://localhost:5000/health
```

### 7. Test persistence
1. Add a task in the UI.
2. Remove the database container (not its volume):
   ```bash
   sudo docker rm -f taskflow-db
   ```
3. Recreate the database using the same `docker run` command above.
4. Restart the API:
   ```bash
   sudo docker restart taskflow-api
   ```
5. Refresh the UI. The task should still exist because the named volume persists.

### 8. Cleanup
```bash
sudo docker rm -f taskflow-web taskflow-api taskflow-db
sudo docker network rm taskflow-net
```
Keep the volume if you want to preserve data. To permanently remove its data:
```bash
sudo docker volume rm taskflow-db-data
```

## Docker Compose (after understanding manual deployment)
```bash
sudo docker compose up -d --build
sudo docker compose ps
sudo docker compose logs -f
sudo docker compose down
```
`docker compose down -v` also removes the named database volume and its data.

## GitHub checklist
- Replace the example database password before sharing deployment instructions.
- Add screenshots of the dashboard.
- Add your own architecture diagram.
- Explain image, container, network, volume, port mapping and persistence in your own words.
- Never commit real passwords, cloud keys, or `.env` files.
