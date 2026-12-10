# Campus Club Directory

**Introduction to Cloud Computing (AWS), Fall 2026, Term Project**
Individual project by **Kathir Rajesh**

Campus Club Directory is a web app where students can browse, search, filter and add campus clubs in one place. It runs on **Amazon EC2** and keeps its data in **Amazon DynamoDB**, so clubs you add are saved permanently. That was the main limitation of the Task 2 prototype, where new clubs disappeared after a refresh.

---

## Features

- **View clubs:** every club in the DynamoDB table appears as a card
- **Search:** filters by name, description or category as you type
- **Filter by category:** Academic, Arts, Cultural, Professional, Service, Social, Sports, Technology
- **Add a club:** a form checked in the browser *and* on the server, then saved to DynamoDB
- **Club details:** click a card to see meeting info and contact email
- **Live AWS status:** the footer shows whether the app can reach the DynamoDB table (`/api/health`)

## Architecture

```
 Student's browser
        |  HTTP :80
        v
 +----------------- Amazon EC2 (Ubuntu 24.04, t3.micro, us-east-2) -----------------+
 |   Nginx (reverse proxy :80)  --->  Node.js + Express app (:3000, systemd)        |
 |                                         |  AWS SDK v3, credentials from IAM role |
 +-----------------------------------------|----------------------------------------+
                                           v
                          Amazon DynamoDB table "CampusClubs"
                          (partition key: clubId, on-demand)
```

## AWS services used

| Service | Role in the project |
|---|---|
| **Amazon EC2** | Hosts the web server (Nginx) and the Node.js app; a security group allows HTTP (80) and SSH (22) |
| **Amazon DynamoDB** | Stores every club record; the app reads with Scan/GetItem and writes with PutItem |
| **AWS IAM** | An IAM role attached to the EC2 instance lets the app reach the table **without storing access keys**, and its permissions are limited to that one table |
| *AWS CloudFormation (optional)* | `deploy/dynamodb-table.yaml` can create the table as an infrastructure stack |

## Project structure

```
campus-club-directory/
├── server.js                 Express server: static files + REST API
├── src/
│   ├── config.js             Port, region, table name, categories
│   ├── db.js                 DynamoDB data-access layer (AWS SDK v3)
│   ├── validate.js           Server-side validation for new clubs
│   └── routes/clubs.js       /api/clubs routes
├── public/
│   ├── index.html            Page layout and dialogs
│   ├── style.css             Styling (responsive)
│   └── app.js                Frontend logic: fetch, search, filter, add
├── data/sample-clubs.json    Sample clubs
├── scripts/seed.js           Loads sample clubs into DynamoDB
└── deploy/
    ├── setup.sh              One-command setup on EC2
    ├── campus-club-directory.service   systemd service
    ├── nginx-campus-club-directory.conf  Nginx reverse proxy
    ├── iam-policy.json       Least-privilege IAM policy
    └── dynamodb-table.yaml   Optional CloudFormation template
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/clubs` | List all clubs |
| GET | `/api/clubs/:id` | Get one club |
| POST | `/api/clubs` | Add a club (JSON: `name`, `category`, `description`, optional `meetingInfo`, `contactEmail`) |
| GET | `/api/categories` | Allowed categories |
| GET | `/api/health` | Confirms the app can reach the DynamoDB table |

---

## Deployment (reproduce this project)

**Requirements:** an AWS account, region **us-east-2 (Ohio)**, and Node.js 20 or newer (the setup script installs it).

### 1. Create the DynamoDB table
DynamoDB console → **Create table**
- Table name: `CampusClubs`
- Partition key: `clubId` (String)
- Table settings: default (on-demand capacity)

*(Or use CloudFormation: `aws cloudformation deploy --template-file deploy/dynamodb-table.yaml --stack-name campus-club-directory-db --region us-east-2`)*

### 2. Create an IAM role for EC2
IAM console → **Roles → Create role**
1. Trusted entity: **AWS service → EC2**
2. Skip the managed policies and create the role, named `CampusClubDirectoryEC2Role`
3. Open the role → **Add permissions → Create inline policy → JSON** → paste `deploy/iam-policy.json` → name it `CampusClubsTableAccess`

### 3. Launch or prepare the EC2 instance
- AMI: Ubuntu Server 24.04 LTS, type `t3.micro`
- Security group inbound rules: **SSH 22** and **HTTP 80**
- **Attach the role:** EC2 → select instance → **Actions → Security → Modify IAM role** → `CampusClubDirectoryEC2Role`

### 4. Install the app on the instance
Connect (EC2 console → **Connect → EC2 Instance Connect**), then run:

```bash
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/<your-username>/campus-club-directory.git
cd campus-club-directory
bash deploy/setup.sh      # installs Node.js 22, Nginx, dependencies, the service and the proxy
npm run seed              # loads the sample clubs into DynamoDB
```

### 5. Open the site
Go to `http://<EC2-public-IPv4>` in a browser. The footer should say **Connected to DynamoDB table "CampusClubs" (us-east-2)**.

### Updating after a code change
```bash
cd ~/campus-club-directory && git pull && npm install --omit=dev
sudo systemctl restart campus-club-directory
```

### Troubleshooting
| Symptom | Fix |
|---|---|
| Footer says "Database connection problem" | Check that the IAM role is attached and the table name/region match. Run `curl localhost/api/health` |
| `CredentialsProviderError` in logs | No IAM role on the instance (step 3) |
| `AccessDeniedException` | Inline policy missing or wrong table name (step 2) |
| `ResourceNotFoundException` | Table not created, or not in us-east-2 (step 1) |
| 502 Bad Gateway | App not running: `sudo systemctl status campus-club-directory` |
| View app logs | `sudo journalctl -u campus-club-directory -n 50` |

### Local development (optional)
```bash
npm install
AWS_PROFILE=<your-profile> npm start    # uses your local AWS credentials
```
`DYNAMODB_ENDPOINT=http://localhost:8000` points the app at DynamoDB Local instead.

## Cleanup (avoid charges)
After grading:
1. EC2 → terminate the instance
2. DynamoDB → delete the `CampusClubs` table (or delete the CloudFormation stack)
3. IAM → delete `CampusClubDirectoryEC2Role`

## Security notes
- No AWS access keys are in the code or on the server; credentials come from the instance's IAM role
- The IAM policy allows only four actions on one table
- All user input is validated on the server and escaped before display (XSS protection)
- Deployed over HTTP for this class project; production would add HTTPS (e.g. a load balancer with an ACM certificate)
