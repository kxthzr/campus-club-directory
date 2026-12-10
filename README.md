# Campus Club Directory

Final project for Intro to Cloud Computing (AWS), Fall 2026, by Kathir Rajesh.

A website where students can browse, search, filter and add campus clubs. Clubs are saved in a database, so they stay after you refresh the page.

## AWS services

- **EC2**: runs the website (Node.js app + Nginx)
- **DynamoDB**: stores the clubs in a table called `CampusClubs`
- **IAM**: a role that lets the EC2 server use the DynamoDB table

## How to deploy

1. **DynamoDB:** create a table called `CampusClubs` with partition key `clubId` (String).
2. **IAM:** create a role for EC2 called `CampusClubDirectoryEC2Role` and add the policy from `deploy/iam-policy.json`.
3. **EC2:** launch an Ubuntu t3.micro instance, open ports 22 and 80, and attach the IAM role.
4. **Connect** to the instance with EC2 Instance Connect and run:

```
git clone https://github.com/kxthzr/campus-club-directory.git
cd campus-club-directory
bash deploy/setup.sh
npm run seed
```

5. Open `http://<your EC2 public IP>` in a browser.
