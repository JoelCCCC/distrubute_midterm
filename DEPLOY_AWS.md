# Deploying to AWS Amplify (Demo-Day Hosting Guide)

This app compiles into a 100% static website (`dist/`) with **zero backend servers to crash during your presentation**. AWS Amplify gives you a free-tier-friendly HTTPS URL in under 2 minutes.

---

## Option A: Fastest Deploy — Drag & Drop Zip (2 Minutes, No Git Needed)

1. Build the production static bundle locally:
   ```bash
   npm run build
   ```
2. Zip the contents of the `dist/` folder:
   ```bash
   cd dist && zip -r ../cassandra-demo.zip . && cd ..
   ```
3. Open the **AWS Management Console** → search for **AWS Amplify**.
4. Click **Create new app** → choose **Deploy without Git**.
5. Enter an App name (e.g., `cassandra-visual-demo`) and Environment name (`demo`).
6. Drag and drop `cassandra-demo.zip` into the upload box and click **Save and deploy**.
7. Within ~30 seconds, Amplify gives you a live HTTPS URL like:
   `https://demo.xxxxxxxxxxxx.amplifyapp.com`

---

## Option B: GitHub Auto-Deploy (Recommended if You Keep Editing)

This repository already includes [`amplify.yml`](./amplify.yml), which tells AWS Amplify how to install and build automatically.

1. Push this folder to a GitHub repository.
2. Open **AWS Amplify** in the AWS Console → **Create new app** → select **GitHub**.
3. Authorize GitHub, select your repository and branch (`main`).
4. Amplify automatically detects `amplify.yml` (build command `npm run build`, output folder `dist`).
5. Click **Save and deploy**. Every future `git push` automatically updates your live demo website!

---

## Option C: Run & Deploy via Docker (Local, AWS EC2, or AWS App Runner)

This project includes a multi-stage [`Dockerfile`](./Dockerfile) (`node:22-alpine` → `nginx:1.27-alpine`, ~45 MB final image) and [`docker-compose.yml`](./docker-compose.yml).

### 1. Run Locally (One Command)
```bash
docker compose up -d --build
```
Open **http://localhost:8080** (change the port with `PORT=3000 docker compose up -d`).
To stop:
```bash
docker compose down
```

### 2. Deploy on AWS EC2
SSH into an EC2 instance (with Docker installed and port `80` or `8080` open in its Security Group), copy/clone this repo, and run:
```bash
PORT=80 docker compose up -d --build
```
Your demo will be live at `http://<EC2-PUBLIC-IP>` with a built-in `/health` endpoint.

### 3. Deploy on AWS App Runner / ECS (via Amazon ECR)
1. Build and push the image to Amazon ECR:
   ```bash
   docker build -t cassandra-visual-demo .
   # Tag & push to your ECR repository URI
   ```
2. Create an **AWS App Runner** service pointing to your ECR image on port `80` with health check path `/health` for an automatic HTTPS URL.

---

## Demo-Day Checklist

- Open your AWS Amplify URL in Chrome/Edge and press the **Fullscreen** icon (top right) or `F11`.
- Use **`←` / `→`** arrow keys (or keys **`1`–`9`**) to navigate chapters smoothly.
- Press **`N`** before class (or discreetly if needed) to view your **Presenter Notes** with plain-English analogies, click-by-click cues, and professor Q&A answers.
- Because the app uses hash URLs (`#scene-1` through `#scene-9`), refreshing on any slide works cleanly with zero 404 errors.
